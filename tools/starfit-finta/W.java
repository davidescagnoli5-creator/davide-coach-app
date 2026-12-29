// Solo per l'emulatore: scrive in Health Connect una pesata con le stesse 6 misure (e lo stesso nome di pacchetto) di Starfit. Valori inventati.
package com.icomon.starfit.starfit;
import android.app.Activity; import android.health.connect.*; import android.health.connect.datatypes.*; import android.health.connect.datatypes.units.*;
import android.os.*; import android.util.Log; import java.time.Instant; import java.util.*;
public class W extends Activity {
  @Override protected void onCreate(Bundle b) { super.onCreate(b);
    String s = getIntent().getStringExtra("kg"); if (s == null) { finish(); return; }
    double kg = Double.parseDouble(s); final Instant t = Instant.now(); Metadata m = new Metadata.Builder().build(); List<android.health.connect.datatypes.Record> r = new ArrayList<>();
    r.add(new WeightRecord.Builder(m, t, Mass.fromGrams(kg * 1000)).build());
    r.add(new BodyFatRecord.Builder(m, t, Percentage.fromValue(18.2)).build());
    r.add(new BodyWaterMassRecord.Builder(m, t, Mass.fromGrams(kg * 570)).build());
    r.add(new LeanBodyMassRecord.Builder(m, t, Mass.fromGrams(kg * 818)).build());
    r.add(new BoneMassRecord.Builder(m, t, Mass.fromGrams(3200)).build());
    r.add(new BasalMetabolicRateRecord.Builder(m, t, Power.fromWatts(1700 * 4184.0 / 86400)).build());
    getSystemService(HealthConnectManager.class).insertRecords(r, getMainExecutor(), new OutcomeReceiver<InsertRecordsResponse, HealthConnectException>() {
      public void onResult(InsertRecordsResponse x) { Log.i("BILANCIA", "SCRITTO " + x.getRecords().size() + " " + t); finish(); }
      public void onError(HealthConnectException e) { Log.e("BILANCIA", "ERRORE " + e); finish(); } }); }
}
