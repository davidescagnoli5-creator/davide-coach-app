package expo.modules.calx

import android.accounts.Account
import android.content.ContentResolver
import android.content.ContentUris
import android.os.Bundle
import android.content.ContentValues
import android.provider.CalendarContract
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Legge e scrive il calendario di Android con i dati che expo-calendar non espone:
// colore del singolo evento (DISPLAY_COLOR), account dei calendari, palette colori di Google (Colors).
class CalxModule : Module() {
  private fun hex(c: Int) = String.format("#%06X", 0xFFFFFF and c)
  private val cr get() = appContext.reactContext!!.contentResolver

  override fun definition() = ModuleDefinition {
    Name("Calx")

    AsyncFunction("instances") { from: Double, to: Double ->
      val b = CalendarContract.Instances.CONTENT_URI.buildUpon()
      ContentUris.appendId(b, from.toLong())
      ContentUris.appendId(b, to.toLong())
      val proj = arrayOf(
        CalendarContract.Instances.EVENT_ID, CalendarContract.Instances.BEGIN, CalendarContract.Instances.END,
        CalendarContract.Instances.TITLE, CalendarContract.Instances.EVENT_LOCATION, CalendarContract.Instances.ALL_DAY,
        CalendarContract.Instances.DISPLAY_COLOR, CalendarContract.Instances.CALENDAR_ID, CalendarContract.Instances.CALENDAR_DISPLAY_NAME,
        CalendarContract.Instances.AVAILABILITY, CalendarContract.Instances.RRULE, CalendarContract.Instances.DESCRIPTION,
        CalendarContract.Instances.STATUS, CalendarContract.Instances.EVENT_COLOR_KEY, CalendarContract.Instances.VISIBLE
      )
      val out = ArrayList<Map<String, Any?>>()
      cr.query(b.build(), proj, null, null, CalendarContract.Instances.BEGIN + " ASC")?.use { c ->
        while (c.moveToNext() && out.size < 4000) {
          if (!c.isNull(14) && c.getInt(14) == 0) continue
          out.add(mapOf(
            "id" to c.getLong(0).toString(), "s" to c.getLong(1).toDouble(), "e" to c.getLong(2).toDouble(),
            "t" to (c.getString(3) ?: ""), "loc" to (c.getString(4) ?: ""), "allDay" to (c.getInt(5) == 1),
            "color" to hex(c.getInt(6)), "calId" to c.getLong(7).toString(), "cal" to (c.getString(8) ?: ""),
            "free" to (c.getInt(9) == CalendarContract.Events.AVAILABILITY_FREE), "rec" to !c.isNull(10),
            "notes" to (c.getString(11) ?: ""), "canceled" to (!c.isNull(12) && c.getInt(12) == CalendarContract.Events.STATUS_CANCELED),
            "colorKey" to (c.getString(13) ?: "")
          ))
        }
      }
      out
    }

    AsyncFunction("calendars") {
      val proj = arrayOf(
        CalendarContract.Calendars._ID, CalendarContract.Calendars.CALENDAR_DISPLAY_NAME, CalendarContract.Calendars.CALENDAR_COLOR,
        CalendarContract.Calendars.ACCOUNT_NAME, CalendarContract.Calendars.ACCOUNT_TYPE, CalendarContract.Calendars.OWNER_ACCOUNT,
        CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL, CalendarContract.Calendars.VISIBLE, CalendarContract.Calendars.IS_PRIMARY
      )
      val out = ArrayList<Map<String, Any?>>()
      cr.query(CalendarContract.Calendars.CONTENT_URI, proj, null, null, null)?.use { c ->
        while (c.moveToNext()) {
          out.add(mapOf(
            "id" to c.getLong(0).toString(), "title" to (c.getString(1) ?: ""), "color" to hex(c.getInt(2)),
            "acc" to (c.getString(3) ?: ""), "accType" to (c.getString(4) ?: ""), "owner" to (c.getString(5) ?: ""),
            "level" to c.getInt(6), "visible" to (c.getInt(7) == 1), "primary" to (!c.isNull(8) && c.getInt(8) == 1)
          ))
        }
      }
      out
    }

    AsyncFunction("colors") { accountName: String, accountType: String ->
      val proj = arrayOf(CalendarContract.Colors.COLOR_KEY, CalendarContract.Colors.COLOR)
      val out = ArrayList<Map<String, Any?>>()
      cr.query(
        CalendarContract.Colors.CONTENT_URI, proj,
        "${CalendarContract.Colors.ACCOUNT_NAME}=? AND ${CalendarContract.Colors.ACCOUNT_TYPE}=? AND ${CalendarContract.Colors.COLOR_TYPE}=?",
        arrayOf(accountName, accountType, CalendarContract.Colors.TYPE_EVENT.toString()), null
      )?.use { c -> while (c.moveToNext()) out.add(mapOf("key" to (c.getString(0) ?: ""), "color" to hex(c.getInt(1)))) }
      out
    }

    // chiede ad Android di sincronizzare subito i calendari Google (invio delle modifiche e ricezione di quelle fatte su Google)
    AsyncFunction("sync") {
      val accs = HashSet<Pair<String, String>>()
      cr.query(CalendarContract.Calendars.CONTENT_URI, arrayOf(CalendarContract.Calendars.ACCOUNT_NAME, CalendarContract.Calendars.ACCOUNT_TYPE), null, null, null)?.use { c ->
        while (c.moveToNext()) { val n = c.getString(0); val t = c.getString(1); if (n != null && t != null && t != CalendarContract.ACCOUNT_TYPE_LOCAL) accs.add(Pair(n, t)) }
      }
      var n = 0
      for ((name, type) in accs) {
        try {
          val b = Bundle()
          b.putBoolean(ContentResolver.SYNC_EXTRAS_MANUAL, true)
          b.putBoolean(ContentResolver.SYNC_EXTRAS_EXPEDITED, true)
          ContentResolver.requestSync(Account(name, type), CalendarContract.AUTHORITY, b)
          n++
        } catch (e: Exception) {}
      }
      n
    }

    // colore del singolo evento: chiave della palette Google (si sincronizza) oppure "" per tornare al colore del calendario
    AsyncFunction("setColor") { eventId: String, key: String, color: Double ->
      val v = ContentValues()
      if (key.isEmpty()) { v.putNull(CalendarContract.Events.EVENT_COLOR_KEY); v.putNull(CalendarContract.Events.EVENT_COLOR) }
      else { v.put(CalendarContract.Events.EVENT_COLOR_KEY, key); v.put(CalendarContract.Events.EVENT_COLOR, color.toLong().toInt()) }
      cr.update(ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, eventId.toLong()), v, null, null)
    }
  }
}
