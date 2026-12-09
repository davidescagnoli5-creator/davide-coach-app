package expo.modules.voicex

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.os.Build
import android.os.IBinder
import android.os.PowerManager

// Servizio in primo piano di tipo "microfono": tiene vivo l'ascolto quando l'app è in background o lo schermo è spento.
// Notifica fissa con lo stato e il tasto Stop; un tocco riapre l'app.
class VoiceService : Service() {
  private var wl: PowerManager.WakeLock? = null
  private val nid = 4711

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == "STOP") { VoiceEngine.stop(true); stopSelf(); return START_NOT_STICKY }
    val name = intent?.getStringExtra("name")?.takeIf { it.isNotBlank() } ?: VoiceEngine.name
    VoiceEngine.name = name
    val nm = getSystemService(NotificationManager::class.java)
    if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(NotificationChannel("voce", "Assistente vocale", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) })
    val n = notif("Ti ascolto")
    try {
      if (Build.VERSION.SDK_INT >= 29) startForeground(nid, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE) else startForeground(nid, n)
    } catch (e: Exception) {
      VoiceEngine.fail("Il telefono non permette l'ascolto in background: " + (e.message ?: e.javaClass.simpleName)); stopSelf(); return START_NOT_STICKY
    }
    if (wl == null) wl = (getSystemService(POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "davidecoach:voce").apply { setReferenceCounted(false); acquire(3 * 60 * 60 * 1000L) }
    VoiceEngine.onState = { s -> try { nm.notify(nid, notif(s)) } catch (_: Exception) {} }
    VoiceEngine.start(this, name)
    return START_NOT_STICKY
  }

  private fun notif(text: String): Notification {
    val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, "voce") else @Suppress("DEPRECATION") Notification.Builder(this)
    val ic = resources.getIdentifier("notification_icon", "drawable", packageName).takeIf { it != 0 } ?: applicationInfo.icon
    val open = packageManager.getLaunchIntentForPackage(packageName)?.apply { addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT) }
    if (open != null) b.setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
    val stop = PendingIntent.getService(this, 1, Intent(this, VoiceService::class.java).setAction("STOP"), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    b.addAction(Notification.Action.Builder(null as Icon?, "Stop", stop).build())
    return b.setSmallIcon(ic).setContentTitle(VoiceEngine.name + " · chat vocale").setContentText(text).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false).build()
  }

  override fun onDestroy() {
    VoiceEngine.onState = null
    try { wl?.release() } catch (_: Exception) {}
    wl = null
    VoiceEngine.stop(false)
    super.onDestroy()
  }
}
