package expo.modules.notifx

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.RemoteInput
import java.util.UUID
import kotlin.concurrent.thread

// Tasti e campo di testo della notifica. Prova subito a inviare; se manca la rete ci pensa NotifxWorker appena torna, anche ad app chiusa.
class NotifxReceiver : BroadcastReceiver() {
  override fun onReceive(c: Context, i: Intent) {
    val n = Nota(i.getBundleExtra("n") ?: return); val app = c.applicationContext
    val letto = i.action == NotifxUi.LETTO
    val scritto = i.action == NotifxUi.RISPONDI
    val testo = (if (scritto) RemoteInput.getResultsFromIntent(i)?.getCharSequence(NotifxUi.RISPOSTA)?.toString() else i.getStringExtra("testo")).orEmpty().trim()
    if (!letto && testo.isEmpty()) { NotifxUi.show(app, n, "ko"); return }
    // un'emoji o una frase pronta parte una volta sola per notifica anche con due tocchi; quello che scrivi ha sempre la sua chiave
    val chiave = if (scritto) UUID.randomUUID() else UUID.nameUUIDFromBytes((n["tok"] + "|" + testo).toByteArray())
    val m = n.con("mio" to testo, "chiave" to chiave.toString(), "letto" to if (letto) "1" else "")
    if (letto) NotifxUi.via(app, n) else NotifxUi.show(app, m, "invio")
    val fine = goAsync()
    thread { try { val e = NotifxInvio.manda(m); if (e == NotifxInvio.RETE) NotifxWorker.accoda(app, m) else NotifxInvio.esito(app, m, e) } finally { fine.finish() } }
  }
}
