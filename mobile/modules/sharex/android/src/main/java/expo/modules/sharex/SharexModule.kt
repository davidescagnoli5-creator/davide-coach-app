package expo.modules.sharex

import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import java.io.ByteArrayOutputStream
import android.net.Uri
import android.os.Build
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Riceve le immagini condivise verso Meridian (ACTION_SEND / ACTION_SEND_MULTIPLE con image/*), per esempio
// il report di una pesata dall'app Starfit. Le immagini restano in coda finché la pagina non le legge con take().
class SharexModule : Module() {
  private val pending = ArrayList<Uri>()

  @Suppress("DEPRECATION")
  private fun grab(intent: Intent?): Boolean {
    if (intent == null) return false
    val type = intent.type ?: return false
    if (!type.startsWith("image/")) return false
    val got = ArrayList<Uri>()
    when (intent.action) {
      Intent.ACTION_SEND -> {
        val u: Uri? = if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java) else intent.getParcelableExtra(Intent.EXTRA_STREAM)
        if (u != null) got.add(u)
      }
      Intent.ACTION_SEND_MULTIPLE -> {
        val l: ArrayList<Uri>? = if (Build.VERSION.SDK_INT >= 33) intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java) else intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM)
        if (l != null) got.addAll(l.take(3))
      }
      else -> return false
    }
    if (got.isEmpty()) return false
    synchronized(pending) { pending.clear(); pending.addAll(got) }
    // l'intent non va riletto al prossimo avvio dell'attività
    intent.action = Intent.ACTION_MAIN
    intent.removeExtra(Intent.EXTRA_STREAM)
    return true
  }

  override fun definition() = ModuleDefinition {
    Name("Sharex")
    Events("onShare")

    OnCreate { grab(appContext.currentActivity?.intent) }
    OnNewIntent { intent -> if (grab(intent)) sendEvent("onShare", mapOf<String, Any>()) }

    AsyncFunction("take") {
      grab(appContext.currentActivity?.intent)
      val list = synchronized(pending) { val c = ArrayList(pending); pending.clear(); c }
      val cr = appContext.reactContext!!.contentResolver
      list.mapNotNull { u ->
        try {
          // ridotta a 1080 px di larghezza in JPEG: un report lungo resta leggibile e il passaggio alla pagina è leggero
          val bytes = cr.openInputStream(u)?.use { it.readBytes() } ?: return@mapNotNull null
          if (bytes.size > 40_000_000) return@mapNotNull null
          val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
          BitmapFactory.decodeByteArray(bytes, 0, bytes.size, o)
          var sample = 1
          while (o.outWidth / (sample * 2) >= 1080) sample *= 2
          val bm = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample }) ?: return@mapNotNull null
          val out = if (bm.width > 1080) Bitmap.createScaledBitmap(bm, 1080, (bm.height * 1080.0 / bm.width).toInt().coerceAtLeast(1), true) else bm
          val buf = ByteArrayOutputStream()
          out.compress(Bitmap.CompressFormat.JPEG, 88, buf)
          "data:image/jpeg;base64," + Base64.encodeToString(buf.toByteArray(), Base64.NO_WRAP)
        } catch (e: Exception) { null }
      }
    }
  }
}
