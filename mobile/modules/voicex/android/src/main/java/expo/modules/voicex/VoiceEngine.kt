package expo.modules.voicex

import android.content.Context
import android.content.Intent
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.NoiseSuppressor
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale
import kotlin.math.max
import kotlin.math.sqrt

// Motore della chat vocale: ascolto continuo col riconoscimento vocale del telefono (riparte da solo dopo ogni frase
// o silenzio), voce italiana del telefono per le risposte e, mentre l'assistente parla, un microfono con cancellazione
// dell'eco che lo zittisce appena l'utente parla (interruzione). Tutto sul thread principale tranne la misura del volume.
object VoiceEngine {
  @Volatile var listener: ((Map<String, Any?>) -> Unit)? = null
  @Volatile var onState: ((String) -> Unit)? = null
  @Volatile var active = false
  @Volatile var name = "Assistente"

  private val h = Handler(Looper.getMainLooper())
  private var ctx: Context? = null
  private var sr: SpeechRecognizer? = null
  private var listening = false
  private var lastPartial = ""
  private var errRun = 0
  private var tts: TextToSpeech? = null
  private var ttsReady = false
  private val ttsQueue = ArrayList<String>()
  @Volatile private var speaking = false
  private var pending = 0
  private var seq = 0
  @Volatile private var monOn = false
  private var muted = IntArray(0)
  private var lastState = ""

  private fun emit(vararg p: Pair<String, Any?>) { val m = mapOf(*p); h.post { listener?.invoke(m) } }
  private fun state(s: String) { if (s == lastState) return; lastState = s; h.post { onState?.invoke(s) } }
  fun status(s: String) = h.post { if (active) state(s) }
  fun fail(msg: String) { emit("ev" to "error", "message" to msg) }

  fun start(c: Context, n: String) = h.post {
    ctx = c.applicationContext; name = n
    if (active) { emit("ev" to "started"); return@post }
    active = true; errRun = 0; lastState = ""
    initTts()
    emit("ev" to "started"); state("Ti ascolto")
    listen()
  }

  fun stop(user: Boolean) = h.post {
    if (!active) return@post
    active = false; monOn = false
    h.removeCallbacks(listenR); h.removeCallbacks(unmuteR)
    try { sr?.cancel() } catch (_: Exception) {}
    try { sr?.destroy() } catch (_: Exception) {}
    sr = null; listening = false
    try { tts?.stop() } catch (_: Exception) {}
    speaking = false; ttsQueue.clear(); unmute()
    emit("ev" to "stopped", "user" to user)
    ctx?.let { c -> try { c.stopService(Intent(c, VoiceService::class.java)) } catch (_: Exception) {} }
  }

  /* ---------------- ascolto ---------------- */
  private val listenR = Runnable { listen() }
  private val unmuteR = Runnable { unmute() }
  private fun later(ms: Long) { h.removeCallbacks(listenR); h.postDelayed(listenR, ms) }

  private fun listen() {
    if (!active || speaking || listening) return
    val c = ctx ?: return
    if (!SpeechRecognizer.isRecognitionAvailable(c)) { fail("Riconoscimento vocale non disponibile: installa o aggiorna l'app Google."); return }
    if (sr == null) { sr = SpeechRecognizer.createSpeechRecognizer(c).also { it.setRecognitionListener(rl) } }
    val i = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
      putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
      putExtra(RecognizerIntent.EXTRA_LANGUAGE, "it-IT")
      putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
      putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
      putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, c.packageName)
      putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1100L)
      putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1100L)
    }
    listening = true; lastPartial = ""
    mute(); h.removeCallbacks(unmuteR); h.postDelayed(unmuteR, 900) // niente "bip" a ogni ripartenza
    try { sr!!.startListening(i) } catch (e: Exception) { listening = false; unmute(); later(600) }
  }

  private val rl = object : RecognitionListener {
    override fun onReadyForSpeech(p: Bundle?) { h.removeCallbacks(unmuteR); h.postDelayed(unmuteR, 250); emit("ev" to "ready") }
    override fun onBeginningOfSpeech() {}
    override fun onRmsChanged(v: Float) {}
    override fun onBufferReceived(b: ByteArray?) {}
    override fun onEndOfSpeech() {}
    override fun onEvent(t: Int, p: Bundle?) {}
    override fun onPartialResults(b: Bundle?) {
      val t = b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.trim().orEmpty()
      if (t.isNotEmpty() && t != lastPartial) { lastPartial = t; emit("ev" to "partial", "text" to t) }
    }
    override fun onResults(b: Bundle?) {
      listening = false; errRun = 0
      val t = (b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.trim().orEmpty()).ifEmpty { lastPartial }
      lastPartial = ""
      if (t.isNotEmpty()) emit("ev" to "final", "text" to t)
      if (active && !speaking) later(80)
    }
    override fun onError(code: Int) {
      listening = false; unmute()
      if (!active || speaking) return
      when (code) {
        SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> { if (lastPartial.isNotEmpty()) { emit("ev" to "final", "text" to lastPartial); lastPartial = "" }; errRun = 0; later(80) }
        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> { fail("Permesso microfono negato: consentilo nelle impostazioni dell'app."); stop(false) }
        SpeechRecognizer.ERROR_RECOGNIZER_BUSY, SpeechRecognizer.ERROR_CLIENT -> { try { sr?.destroy() } catch (_: Exception) {}; sr = null; later(400) }
        else -> { errRun++; if (errRun == 6) fail("Il riconoscimento vocale non risponde (errore $code): controllo la connessione e riprovo."); later(if (errRun > 3) 3000 else 800) }
      }
    }
  }

  // Muto per un attimo i suoni di sistema mentre il riconoscimento riparte (molti telefoni fanno un "bip" ogni volta).
  // La musica di altre app non viene toccata.
  private fun mute() {
    if (muted.isNotEmpty()) return
    val am = ctx?.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
    val list = ArrayList<Int>(); val streams = arrayListOf(AudioManager.STREAM_NOTIFICATION, AudioManager.STREAM_SYSTEM)
    if (!am.isMusicActive) streams.add(AudioManager.STREAM_MUSIC)
    for (s in streams) try { if (!am.isStreamMute(s)) { am.adjustStreamVolume(s, AudioManager.ADJUST_MUTE, 0); list.add(s) } } catch (_: Exception) {}
    muted = list.toIntArray()
  }
  private fun unmute() {
    if (muted.isEmpty()) return
    val am = ctx?.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
    for (s in muted) try { am?.adjustStreamVolume(s, AudioManager.ADJUST_UNMUTE, 0) } catch (_: Exception) {}
    muted = IntArray(0)
  }

  /* ---------------- voce dell'assistente ---------------- */
  private fun initTts() {
    if (tts != null) return
    val c = ctx ?: return
    tts = TextToSpeech(c) { st ->
      h.post {
        if (st == TextToSpeech.SUCCESS) {
          val t = tts ?: return@post
          val r = t.setLanguage(Locale.ITALIAN)
          if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) t.setLanguage(Locale("it", "IT"))
          t.setSpeechRate(1.06f)
          t.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String?) {}
            override fun onDone(id: String?) { h.post { if (--pending <= 0 && speaking) doneSpeaking(false) } }
            @Deprecated("Deprecated in Java") override fun onError(id: String?) { h.post { if (--pending <= 0 && speaking) doneSpeaking(false) } }
          })
          ttsReady = true
          val q = ttsQueue.joinToString(" "); ttsQueue.clear(); if (q.isNotBlank()) speakNow(q)
        } else { ttsReady = false; if (speaking) { ttsQueue.clear(); doneSpeaking(false) } }
      }
    }
  }

  fun say(c: Context, text: String) = h.post {
    if (ctx == null) ctx = c.applicationContext
    val t = text.replace(Regex("[*#_`>•]"), "").replace(Regex("\\s+"), " ").trim()
    if (t.isEmpty()) { emit("ev" to "spoken"); return@post }
    h.removeCallbacks(listenR)
    if (listening) { listening = false; try { sr?.cancel() } catch (_: Exception) {} }
    unmute(); speaking = true; emit("ev" to "speaking"); state("Parla")
    initTts()
    if (!ttsReady) { ttsQueue.add(t); return@post }
    speakNow(t)
  }

  private fun speakNow(text: String) {
    val t = tts ?: return doneSpeaking(false)
    val parts = text.split(Regex("(?<=[.!?;:])\\s+")).map { it.trim() }.filter { it.isNotEmpty() }
    pending = parts.size
    parts.forEachIndexed { i, p -> t.speak(p, if (i == 0) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD, null, "u" + (++seq)) }
    if (active) startMonitor()
  }

  fun hush() = h.post { if (speaking) { try { tts?.stop() } catch (_: Exception) {}; doneSpeaking(true) } }

  private fun doneSpeaking(barge: Boolean) {
    if (!speaking) return
    speaking = false; pending = 0; monOn = false
    emit("ev" to if (barge) "bargein" else "spoken")
    if (active) { state("Ti ascolto"); later(if (barge) 180 else 250) }
  }

  /* ---------------- interruzione: chi parla sopra l'assistente lo zittisce ---------------- */
  // Microfono "da chiamata" con cancellazione dell'eco: la voce dell'assistente dal suo altoparlante resta bassa,
  // la voce di chi parla vicino al telefono supera la soglia per ~0,2 s e ferma la lettura.
  private fun startMonitor() {
    if (monOn) return
    monOn = true
    Thread {
      var rec: AudioRecord? = null; var aec: AcousticEchoCanceler? = null; var ns: NoiseSuppressor? = null
      try {
        val rate = 16000
        val min = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        rec = AudioRecord(MediaRecorder.AudioSource.VOICE_COMMUNICATION, rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, max(min, 6400))
        if (AcousticEchoCanceler.isAvailable()) aec = AcousticEchoCanceler.create(rec.audioSessionId)?.apply { enabled = true }
        if (NoiseSuppressor.isAvailable()) ns = NoiseSuppressor.create(rec.audioSessionId)?.apply { enabled = true }
        rec.startRecording()
        val buf = ShortArray(320) // 20 ms
        val t0 = SystemClock.elapsedRealtime(); var floor = 0.0; var hot = 0
        while (monOn && speaking) {
          val n = rec.read(buf, 0, buf.size); if (n <= 0) continue
          var s = 0.0; for (k in 0 until n) { val v = buf[k].toDouble(); s += v * v }
          val rms = sqrt(s / n)
          if (SystemClock.elapsedRealtime() - t0 < 500) { floor = max(floor, rms); continue } // eco residua della sua voce
          val thr = max(1200.0, floor * 2.0)
          if (rms > thr) hot++ else { hot = max(0, hot - 1); floor = max(floor * 0.998, rms * 0.9) }
          if (hot >= 8) { h.post { if (speaking && active) { try { tts?.stop() } catch (_: Exception) {}; doneSpeaking(true) } }; break } // ~160 ms sopra soglia: si ferma appena parli
        }
      } catch (_: Exception) {
      } finally {
        try { rec?.stop() } catch (_: Exception) {}
        try { rec?.release() } catch (_: Exception) {}
        try { aec?.release() } catch (_: Exception) {}
        try { ns?.release() } catch (_: Exception) {}
        monOn = false
      }
    }.apply { name = "voicex-barge"; isDaemon = true }.start()
  }
}
