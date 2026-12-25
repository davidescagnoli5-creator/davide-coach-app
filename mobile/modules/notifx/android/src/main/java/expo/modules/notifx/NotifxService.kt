package expo.modules.notifx

import android.util.Log
import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.service.ExpoFirebaseMessagingService

// Le notifiche a cui si può rispondere arrivano di soli dati con mq=1 (funzione push) e le disegna questo modulo.
// Tutte le altre, e queste se qualcosa va storto, passano a expo-notifications come prima.
class NotifxService : ExpoFirebaseMessagingService() {
  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    val d = remoteMessage.data
    if (d["mq"] == "1" && !d["tok"].isNullOrEmpty()) {
      try { NotifxUi.show(applicationContext, Nota(d + ("mid" to (remoteMessage.messageId ?: d["tok"]!!)))); return }
      catch (e: Throwable) { Log.w("Notifx", "notifica con i tasti non riuscita, uso quella normale", e) }
    }
    super.onMessageReceived(remoteMessage)
  }
}
