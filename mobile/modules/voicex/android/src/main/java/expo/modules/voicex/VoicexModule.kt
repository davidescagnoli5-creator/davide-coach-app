package expo.modules.voicex

import android.content.Intent
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Ponte verso la pagina: avvia/ferma il servizio vocale, fa parlare l'assistente, inoltra gli eventi (testo sentito, interruzioni).
class VoicexModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("Voicex")
    Events("onVoice")

    OnCreate { VoiceEngine.listener = { m -> try { sendEvent("onVoice", m) } catch (_: Exception) {} } }
    OnDestroy { VoiceEngine.listener = null }

    AsyncFunction("start") { name: String ->
      val ctx = appContext.reactContext?.applicationContext ?: return@AsyncFunction false
      val i = Intent(ctx, VoiceService::class.java).putExtra("name", name)
      if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i) else ctx.startService(i)
      true
    }
    Function("say") { text: String -> appContext.reactContext?.let { VoiceEngine.say(it, text) }; Unit }
    Function("hush") { VoiceEngine.hush(); Unit }
    Function("stop") { VoiceEngine.stop(false); Unit }
    Function("status") { text: String -> VoiceEngine.status(text); Unit }
    Function("running") { VoiceEngine.active }
  }
}
