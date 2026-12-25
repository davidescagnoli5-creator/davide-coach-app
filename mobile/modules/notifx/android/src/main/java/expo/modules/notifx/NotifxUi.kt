package expo.modules.notifx

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Shader
import android.graphics.Typeface
import android.os.Build
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.Person
import androidx.core.app.RemoteInput
import androidx.core.content.ContextCompat
import androidx.core.graphics.drawable.IconCompat
import org.json.JSONArray
import java.net.HttpURLConnection
import java.net.URL

/** I dati di una notifica: testi semplici, così viaggiano interi dentro i tasti e non serve salvarli da nessuna parte. */
class Nota(val d: Map<String, String>) {
  constructor(b: Bundle) : this(b.keySet().associateWith { b.getString(it) ?: "" })
  operator fun get(k: String): String = d[k] ?: ""
  fun con(vararg p: Pair<String, String>) = Nota(d + p)
  fun bundle() = Bundle().also { b -> d.forEach { (k, v) -> b.putString(k, v) } }
  fun lista(k: String): List<String> = try { JSONArray(this[k]).let { a -> (0 until a.length()).map { a.getString(it) } } } catch (e: Exception) { emptyList() }
  val tag: String get() = this["tag"].ifEmpty { this["tok"] }
  val who: String get() = this["who"].ifEmpty { this["title"] }
  /** Attività, allenamenti, diario, foto: fila di emoji e frasi pronte. Il resto è una conversazione. */
  val attivita: Boolean get() = this["kind"] == "att"
}

object NotifxUi {
  const val ID = 7001
  const val RISPOSTA = "testo"
  const val RISPONDI = "app.davidecoach.notifx.RISPONDI"
  const val PRONTA = "app.davidecoach.notifx.PRONTA"
  const val LETTO = "app.davidecoach.notifx.LETTO"
  private const val BLU = 0xFF1572E8.toInt()
  private val EMO = intArrayOf(R.id.nx_e1, R.id.nx_e2, R.id.nx_e3, R.id.nx_e4, R.id.nx_e5, R.id.nx_e6)
  private val FRA = intArrayOf(R.id.nx_f1, R.id.nx_f2, R.id.nx_f3)

  /** stato: "" appena arrivata, "invio" risposta in viaggio, "ok" arrivata, "ko" non inviata (n["mio"] = testo scritto, n["err"] = motivo) */
  @SuppressLint("MissingPermission")
  fun show(c: Context, n: Nota, stato: String = "") {
    if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
    canale(c)
    val icona = c.resources.getIdentifier("notification_icon", "drawable", c.packageName).takeIf { it != 0 } ?: c.applicationInfo.icon
    val foto = if (n.attivita) null else foto(c, n)
    val b = NotificationCompat.Builder(c, "default").setSmallIcon(icona).setColor(BLU).setContentTitle(n["title"]).setContentText(n["message"])
      .setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_HIGH).setContentIntent(apri(c, n))
      .setNumber(n["badge"].toIntOrNull() ?: 0)
    if (stato.isEmpty()) b.setDefaults(NotificationCompat.DEFAULT_ALL) else b.setOnlyAlertOnce(true).setSilent(true)
    b.setSubText(when (stato) { "invio" -> "Invio…"; "ok" -> "Inviato ✓"; "ko" -> "Non inviato"; else -> null })

    if (n.attivita) grande(c, n, b, stato) else chat(n, b, foto, stato)

    when (stato) {
      "" -> {
        b.addAction(rispondi(c, n))
        n.lista("emo").take(if (n.attivita) 2 else 1).forEach { b.addAction(pronta(c, n, it)) }
        // tre tasti al massimo: nelle attività, dove una reazione le segna già viste, il terzo è un'altra emoji
        if (!n.attivita) b.addAction(NotificationCompat.Action.Builder(0, "Segna letto", ricevi(c, n, LETTO, "")).setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_MARK_AS_READ).setShowsUserInterface(false).build())
      }
      "ko" -> { b.addAction(NotificationCompat.Action.Builder(0, "Riprova", ricevi(c, n, PRONTA, n["mio"])).setShowsUserInterface(false).build()); b.addAction(rispondi(c, n)) }
      "ok" -> b.setTimeoutAfter(5000) // l'esito si legge un attimo, poi la notifica se ne va da sola come su WhatsApp
    }
    NotificationManagerCompat.from(c).notify(n.tag, ID, b.build())
  }

  fun via(c: Context, n: Nota) = NotificationManagerCompat.from(c).cancel(n.tag, ID)

  private fun chat(n: Nota, b: NotificationCompat.Builder, foto: Bitmap?, stato: String) {
    val lui = Person.Builder().setName(n.who).setKey(n["tag"]).also { p -> foto?.let { p.setIcon(IconCompat.createWithBitmap(it)) } }.build()
    val st = NotificationCompat.MessagingStyle(Person.Builder().setName("Tu").build())
    val ora = System.currentTimeMillis(); var messi = 0
    try { val a = JSONArray(n["msgs"]); for (i in 0 until a.length()) { val o = a.getJSONObject(i); st.addMessage(o.getString("t"), quando(o.optString("at"), ora), lui); messi++ } } catch (e: Exception) { /* sotto c'è il testo intero */ }
    if (messi == 0) st.addMessage(n["message"], ora, lui)
    if (n["mio"].isNotEmpty()) st.addMessage(n["mio"], ora + 1, null as Person?)
    if (stato == "ko") st.addMessage("Non inviato. " + n["err"], ora + 2, Person.Builder().setName("Meridian").setKey("meridian").build())
    b.setStyle(st).setCategory(NotificationCompat.CATEGORY_MESSAGE)
    foto?.let { b.setLargeIcon(it) }
  }

  private fun grande(c: Context, n: Nota, b: NotificationCompat.Builder, stato: String) {
    val sotto = if (stato == "ko" && n["err"].isNotEmpty()) "\n" + n["err"] else ""
    val testo = if (n["mio"].isEmpty()) n["message"] else "Tu: " + n["mio"] + sotto
    b.setContentText(testo).setCategory(NotificationCompat.CATEGORY_SOCIAL) // niente foto grande: toglierebbe un terzo della larghezza a emoji e frasi
    if (stato.isNotEmpty()) { b.setStyle(NotificationCompat.BigTextStyle().bigText(testo)); return }
    fun vista(l: Int, frasi: Boolean) = RemoteViews(c.packageName, l).also { v ->
      v.setTextViewText(R.id.nx_title, n["title"]); v.setTextViewText(R.id.nx_text, n["message"])
      if (!frasi) return@also // finestrella che scende: alta solo per titolo e dati, le emoji sono nei tasti sotto
      val e = n.lista("emo"); if (e.isEmpty()) v.setViewVisibility(R.id.nx_emo, View.GONE)
      EMO.forEachIndexed { i, id -> e.getOrNull(i)?.let { tasto(c, n, v, id, it, "Reagisci con $it") } }
      val f = n.lista("fra"); FRA.forEachIndexed { i, id -> f.getOrNull(i)?.let { tasto(c, n, v, id, it, "Invia: $it") } }
    }
    b.setStyle(NotificationCompat.DecoratedCustomViewStyle()).setCustomBigContentView(vista(R.layout.notifx_grande, true)).setCustomHeadsUpContentView(vista(R.layout.notifx_avviso, false))
  }

  private fun tasto(c: Context, n: Nota, v: RemoteViews, id: Int, t: String, desc: String) {
    v.setTextViewText(id, t); v.setContentDescription(id, desc); v.setViewVisibility(id, View.VISIBLE); v.setOnClickPendingIntent(id, ricevi(c, n, PRONTA, t))
  }

  private fun rispondi(c: Context, n: Nota): NotificationCompat.Action {
    val scelte = (n.lista("fra") + n.lista("emo")).distinct().toTypedArray<CharSequence>()
    val campo = RemoteInput.Builder(RISPOSTA).setLabel(if (n["kind"] == "com") "Commenta" else "Scrivi a " + n.who.substringBefore(' ')).setChoices(scelte.takeIf { !n.attivita }).build() // per le attività le frasi sono già tasti: Android le ripeterebbe spingendo fuori «Rispondi»
    return NotificationCompat.Action.Builder(0, if (n["kind"] == "com") "Commenta" else "Rispondi", ricevi(c, n, RISPONDI, "")).addRemoteInput(campo)
      .setAllowGeneratedReplies(!n.attivita).setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY).setShowsUserInterface(false).build()
  }

  private fun pronta(c: Context, n: Nota, t: String) = NotificationCompat.Action.Builder(0, t, ricevi(c, n, PRONTA, t)).setShowsUserInterface(false).build()

  private fun ricevi(c: Context, n: Nota, azione: String, testo: String): PendingIntent {
    val i = Intent(c, NotifxReceiver::class.java).setAction(azione).putExtra("n", n.con("mio" to "", "err" to "").bundle()).putExtra("testo", testo)
    // il campo di testo ha bisogno di un intent modificabile: è quello in cui Android mette quanto scritto
    val f = PendingIntent.FLAG_UPDATE_CURRENT or (if (azione == RISPONDI && Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else if (azione == RISPONDI) 0 else PendingIntent.FLAG_IMMUTABLE)
    return PendingIntent.getBroadcast(c, (n["tok"] + azione + testo).hashCode(), i, f)
  }

  /** Il tocco normale apre l'elemento: stessi dati che mette Firebase, così li legge expo-notifications come sempre. */
  private fun apri(c: Context, n: Nota): PendingIntent? {
    val i = c.packageManager.getLaunchIntentForPackage(c.packageName) ?: return null
    i.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    i.putExtra("google.message_id", n["mid"].ifEmpty { n["tok"] }).putExtra("url", n["url"]).putExtra("title", n["title"]).putExtra("message", n["message"]).putExtra("body", n["body"])
    return PendingIntent.getActivity(c, n["tok"].hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun canale(c: Context) {
    val m = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (m.getNotificationChannel("default") == null) m.createNotificationChannel(NotificationChannel("default", "Avvisi", NotificationManager.IMPORTANCE_HIGH).apply { setShowBadge(true) })
  }

  private fun quando(s: String, ora: Long): Long = try { java.time.OffsetDateTime.parse(s).toInstant().toEpochMilli() } catch (e: Exception) { ora }

  private val foto = object : LinkedHashMap<String, Bitmap>() { override fun removeEldestEntry(e: MutableMap.MutableEntry<String, Bitmap>?) = size > 8 }

  /** Foto di chi scrive se è pubblica, altrimenti le iniziali. */
  private fun foto(c: Context, n: Nota): Bitmap? = synchronized(foto) {
    foto.getOrPut(n["ava"] + n.who) {
      val lato = (48 * c.resources.displayMetrics.density).toInt()
      (if (n["ava"].startsWith("https://")) scarica(n["ava"], lato) else null) ?: iniziali(n.who, lato)
    }
  }

  private fun scarica(u: String, lato: Int): Bitmap? = try {
    val h = (URL(u).openConnection() as HttpURLConnection).apply { connectTimeout = 2500; readTimeout = 2500 }
    val dati = h.inputStream.use { s -> val o = java.io.ByteArrayOutputStream(); val p = ByteArray(16384); while (o.size() < 3_000_000) { val k = s.read(p); if (k < 0) break; o.write(p, 0, k) }; o.toByteArray() }
    val m = BitmapFactory.Options().apply { inJustDecodeBounds = true }; BitmapFactory.decodeByteArray(dati, 0, dati.size, m)
    val b = BitmapFactory.decodeByteArray(dati, 0, dati.size, BitmapFactory.Options().apply { inSampleSize = maxOf(1, minOf(m.outWidth, m.outHeight) / lato) })
    b?.let { val l = minOf(it.width, it.height); tondo(Bitmap.createScaledBitmap(Bitmap.createBitmap(it, (it.width - l) / 2, (it.height - l) / 2, l, l), lato, lato, true), lato) }
  } catch (e: Throwable) { null }

  private fun tondo(b: Bitmap, lato: Int): Bitmap = Bitmap.createBitmap(lato, lato, Bitmap.Config.ARGB_8888).also {
    Canvas(it).drawCircle(lato / 2f, lato / 2f, lato / 2f, Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = BitmapShader(b, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP) })
  }

  private fun iniziali(nome: String, lato: Int): Bitmap = Bitmap.createBitmap(lato, lato, Bitmap.Config.ARGB_8888).also {
    val k = Canvas(it); k.drawCircle(lato / 2f, lato / 2f, lato / 2f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = BLU })
    val t = nome.trim().split(Regex("\\s+")).filter { p -> p.isNotEmpty() }.let { p -> if (p.isEmpty()) "M" else p.first().take(1) + (if (p.size > 1) p.last().take(1) else "") }.uppercase()
    val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = -1; textSize = lato * .4f; typeface = Typeface.DEFAULT_BOLD; textAlign = Paint.Align.CENTER }
    k.drawText(t, lato / 2f, lato / 2f - (p.ascent() + p.descent()) / 2, p)
  }
}
