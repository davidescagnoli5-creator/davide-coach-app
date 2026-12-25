package expo.modules.notifx

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.Data
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

/** Chiamata a push_reply (step 75). Il codice della notifica vale solo per quella persona e quell'elemento: nessuna sessione sul telefono. */
object NotifxInvio {
  const val OK = ""
  const val RETE = "rete"
  private const val KEY = "sb_publishable_0pdp00xo26apVJZH92b2pQ_-T1AlWdQ" // chiave pubblica, la stessa della pagina web

  fun manda(n: Nota): String {
    try {
      val h = URL(BuildConfig.API + "/rest/v1/rpc/push_reply").openConnection() as HttpURLConnection
      h.requestMethod = "POST"; h.connectTimeout = 4000; h.readTimeout = 4500; h.doOutput = true
      h.setRequestProperty("apikey", KEY); h.setRequestProperty("content-type", "application/json")
      val q = JSONObject().put("p_tok", n["tok"]).put("p_read", n["letto"] == "1")
      if (n["letto"] != "1") q.put("p_text", n["mio"]).put("p_key", n["chiave"])
      h.outputStream.use { it.write(q.toString().toByteArray()) }
      val s = h.responseCode; if (s >= 500 || s == 429 || s == 408) return RETE
      val j = try { JSONObject((if (s < 400) h.inputStream else h.errorStream).bufferedReader().readText()) } catch (e: Exception) { JSONObject() }
      return if (j.optBoolean("ok")) OK else j.optString("err").ifEmpty { "errore" }
    } catch (e: Exception) { return RETE }
  }

  fun esito(c: Context, n: Nota, e: String) {
    if (n["letto"] == "1") return
    if (e == OK) { NotifxUi.show(c, n, "ok"); return }
    val perche = when (e) {
      RETE -> "Manca la connessione. Tocca Riprova."
      "scaduto" -> "Notifica di più di 7 giorni fa: tocca per rispondere dall'app."
      "scollegato" -> "Non siete più collegati in Meridian."
      "eliminato" -> "L'elemento non c'è più."
      else -> "Tocca per rispondere dall'app."
    }
    NotifxUi.show(c, n.con("err" to perche), "ko")
  }
}

class NotifxWorker(c: Context, p: WorkerParameters) : Worker(c, p) {
  override fun doWork(): Result {
    val n = Nota(inputData.keyValueMap.mapValues { it.value.toString() })
    val e = NotifxInvio.manda(n)
    if (e == NotifxInvio.RETE && runAttemptCount < 7) return Result.retry()
    NotifxInvio.esito(applicationContext, n, e)
    return Result.success()
  }

  companion object {
    fun accoda(c: Context, n: Nota) {
      val d = Data.Builder(); listOf("tok", "mio", "chiave", "letto", "title", "message", "body", "url", "tag", "kind", "who", "badge", "emo", "fra", "mid", "ava").forEach { k -> d.putString(k, n[k]) }
      WorkManager.getInstance(c).enqueueUniqueWork("notifx-" + n["chiave"], ExistingWorkPolicy.KEEP, OneTimeWorkRequestBuilder<NotifxWorker>().setInputData(d.build())
        .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 15, TimeUnit.SECONDS).build())
    }
  }
}
