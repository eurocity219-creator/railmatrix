package app.railmatrix

import android.content.Context
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.time.Duration
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

const val BASE = "https://railmatrix.vercel.app"

/** Dieselbe Karte, die /api/live liefert und die auch Web und iPhone zeigen (shared/live.ts) */
@Serializable
data class LiveCard(
    val id: String, val train: String, val title: String? = null, val phase: String,
    val from: String, val to: String, val tzFrom: String? = null, val tzTo: String? = null,
    val depPlan: String? = null, val dep: String? = null, val arrPlan: String? = null, val arr: String? = null,
    val track: String? = null, val trackPlan: String? = null, val trackTo: String? = null,
    val progress: Double, val km: Int, val kmDone: Int, val next: String? = null, val nextAt: String? = null, val live: Boolean,
) {
    val onBoard get() = phase == "ride" || phase == "halt"
    val over get() = phase == "done" || phase == "cancelled"
    val departure get() = (dep ?: depPlan)?.let(Instant::parse)
    val arrival get() = (arr ?: arrPlan)?.let(Instant::parse)
    val late: Long? get() {
        val (now, plan) = if (onBoard) arr to arrPlan else dep to depPlan
        return if (now != null && plan != null) Duration.between(Instant.parse(plan), Instant.parse(now)).toMinutes() else null
    }
}

@Serializable
data class Trip(val id: String, val ab: String, val an: String)

fun clock(at: Instant?, zone: String?): String =
    at?.atZone(zone?.let(ZoneId::of) ?: ZoneId.systemDefault())?.format(DateTimeFormatter.ofLocalizedTime(FormatStyle.SHORT)) ?: "–:–"
fun minutes(until: Instant?): Long = until?.let { maxOf(0, Duration.between(Instant.now(), it).toMinutes()) } ?: 0
fun span(min: Long) = if (min >= 60) "${min / 60} h %02d".format(min % 60) else "$min min"

object Trips {
    private val json = Json { ignoreUnknownKeys = true }
    private fun box(c: Context) = c.getSharedPreferences("trip", Context.MODE_PRIVATE)
    fun get(c: Context): Trip? = box(c).getString("trip", null)?.let { runCatching { json.decodeFromString<Trip>(it) }.getOrNull() }
    fun set(c: Context, trip: Trip?) = box(c).edit().apply { if (trip == null) remove("trip") else putString("trip", json.encodeToString(Trip.serializer(), trip)) }.apply()

    suspend fun load(trip: Trip): LiveCard? = withContext(Dispatchers.IO) {
        fun q(s: String) = URLEncoder.encode(s, "UTF-8")
        val url = URL("$BASE/api/live?id=${q(trip.id)}&ab=${q(trip.ab)}&an=${q(trip.an)}&lang=${Locale.getDefault().language}")
        runCatching {
            val c = url.openConnection() as HttpURLConnection
            c.connectTimeout = 8000; c.readTimeout = 8000
            try { if (c.responseCode == 200) json.decodeFromString<LiveCard>(c.inputStream.bufferedReader().readText()) else null } finally { c.disconnect() }
        }.getOrNull()
    }
}
