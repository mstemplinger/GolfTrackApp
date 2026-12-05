package app.golftrack.feature.minigolf

import app.golftrack.data.Prefs
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.Calendar

/**
 * Anonyme Rundenstatistik einer Minigolfrunde – wie `RoundStatsService` auf
 * iOS und `roundStatsPayload` in der Browser-Zählkarte.
 *
 * Gesendet wird nur mit Einwilligung für **genau diese Runde** (Frage vor der
 * ersten Bahn oder Knopf im Ergebnis): Spieltag, Tagesabschnitt, Dauer in
 * 15-Minuten-Stufen, Gruppengröße und Schläge je Bahn. Keine Namen, keine
 * Uhrzeit, kein Standort, keine Geräte- oder Rundenkennung.
 *
 * Klappt das Senden nicht (kein Netz), bleibt die Runde liegen und geht beim
 * nächsten Öffnen einer Zählkarte raus – dann ohne Dankeschön, der Code gilt
 * ohnehin nur am Spieltag.
 */
/**
 * Nur in Debug-Builds: Regeln und Meldeadresse zum Ausprobieren, ohne das Portal
 * anzufassen oder echte Runden zu melden – wie `GOLFTRACK_RULES` und
 * `GOLFTRACK_ROUNDSTATS_BASE` auf iOS:
 * `adb shell am start -n app.golftrack/.MainActivity -d https://golftrack.app/minigolf/demo
 *   --es debugRules '{"closedLanes":[2]}' --es debugRoundStatsBase http://10.0.2.2:8787/api/v1/courses`
 */
internal object MinigolfDebug {
    var rules: app.golftrack.data.catalog.MinigolfGameRules? = null
    var roundStatsBase: String? = null
    /** Platzverzeichnis von der lokalen Website, z. B. `http://10.0.2.2:3000/api/v1/courses`. */
    var feedUrl: String? = null

    fun apply(intent: android.content.Intent?) {
        intent ?: return
        intent.getStringExtra("debugRules")?.let { raw ->
            rules = runCatching {
                Json { ignoreUnknownKeys = true }.decodeFromString(app.golftrack.data.catalog.MinigolfGameRules.serializer(), raw)
            }.getOrNull()
        }
        intent.getStringExtra("debugRoundStatsBase")?.let { roundStatsBase = it }
        intent.getStringExtra("debugFeedUrl")?.let { feedUrl = it }
    }
}

internal object MinigolfRoundStats {
    private const val ENDPOINT = "https://golftrack.app/api/v1/courses"
    private const val PENDING_KEY = "roundStats.pending.minigolf"
    private const val PENDING_LIFETIME_MS = 14L * 24 * 3600 * 1000

    private val json = Json { ignoreUnknownKeys = true; explicitNulls = true; encodeDefaults = true }
    private val flushLock = Mutex()

    @Serializable
    data class Payload(
        val version: Int = 1,
        val kind: String = "minigolf",
        val day: String,
        val slot: String,
        val weekday: Int,
        val holesPlayed: Int,
        val durationMinutes: Int?,
        val teeColor: String? = null,
        val strokes: List<List<Int>>,
        val putts: List<List<Int>>? = null,
        val source: String = "app",
    )

    @Serializable
    private data class Pending(val slug: String, val payload: Payload, val createdAt: Long)

    @Serializable
    private data class Answer(val reward: MinigolfPrize? = null)

    sealed interface Outcome {
        /** Angenommen – mit Dankeschön, wenn die Anlage eines anbietet. */
        data class Accepted(val prize: MinigolfPrize?) : Outcome
        /** Endgültig abgelehnt (4xx außer 429) – ein zweiter Versuch hilft nicht. */
        data object Rejected : Outcome
        /** Kein Netz oder Server überlastet – liegt jetzt in der Warteschlange. */
        data object RetryLater : Outcome
    }

    /**
     * Zusammenfassung bauen. `startedAtMillis` nur, wenn der Beginn wirklich
     * bekannt ist – sonst bleibt die Dauer leer. `null`, wenn nichts gespielt wurde.
     */
    fun payload(scores: List<List<Int>>, startedAtMillis: Long?, nowMillis: Long = System.currentTimeMillis()): Payload? {
        val rows = scores.take(8).map { row -> row.map { it.coerceIn(0, 20) } }
        val first = rows.firstOrNull() ?: return null
        if (first.isEmpty() || rows.any { it.size != first.size }) return null
        val holesPlayed = first.indices.count { h -> rows.any { it[h] > 0 } }
        if (holesPlayed == 0) return null

        val ref = Calendar.getInstance().apply { timeInMillis = startedAtMillis ?: nowMillis }
        val day = String.format(java.util.Locale.ROOT, "%04d-%02d-%02d",
            ref.get(Calendar.YEAR), ref.get(Calendar.MONTH) + 1, ref.get(Calendar.DAY_OF_MONTH))
        val hour = ref.get(Calendar.HOUR_OF_DAY)
        val slot = when { hour < 11 -> "morning"; hour < 14 -> "midday"; hour < 18 -> "afternoon"; else -> "evening" }
        // Calendar: Sonntag = 1 … Samstag = 7 → 1 = Montag … 7 = Sonntag.
        val weekday = (ref.get(Calendar.DAY_OF_WEEK) + 5) % 7 + 1

        var duration: Int? = null
        if (startedAtMillis != null) {
            val minutes = (nowMillis - startedAtMillis) / 60_000.0
            val perHole = minutes / holesPlayed
            if (perHole in 0.5..10.0) {
                duration = (Math.round(minutes / 15).toInt() * 15).coerceIn(15, 600)
            }
        }
        return Payload(day = day, slot = slot, weekday = weekday, holesPlayed = holesPlayed,
            durationMinutes = duration, strokes = rows)
    }

    /** Sofort senden – der Spieler hat für diese Runde gerade eingewilligt. */
    suspend fun submit(slug: String, payload: Payload): Outcome {
        if (slug.isEmpty()) return Outcome.Rejected
        val outcome = send(slug, payload)
        if (outcome == Outcome.RetryLater) enqueue(Pending(slug, payload, System.currentTimeMillis()))
        return outcome
    }

    /** Liegengebliebene Runden nachschicken. */
    suspend fun flushPending() = flushLock.withLock {
        val now = System.currentTimeMillis()
        val pending = load().filter { now - it.createdAt < PENDING_LIFETIME_MS }
        if (pending.isEmpty()) { save(emptyList()); return@withLock }
        val remaining = pending.filter { send(it.slug, it.payload) == Outcome.RetryLater }
        save(remaining)
    }

    private fun enqueue(item: Pending) {
        // Dieselbe Runde nicht zweimal vormerken (erneuter Versuch per Knopf).
        save((load().filterNot { it.slug == item.slug && it.payload == item.payload } + item).takeLast(20))
    }

    private fun load(): List<Pending> {
        val raw = Prefs.string(PENDING_KEY).ifEmpty { return emptyList() }
        return runCatching { json.decodeFromString(ListSerializer(Pending.serializer()), raw) }.getOrDefault(emptyList())
    }

    private fun save(items: List<Pending>) {
        if (items.isEmpty()) Prefs.remove(PENDING_KEY)
        else Prefs.set(PENDING_KEY, json.encodeToString(ListSerializer(Pending.serializer()), items))
    }

    private suspend fun send(slug: String, payload: Payload): Outcome = withContext(Dispatchers.IO) {
        val url = URL("${MinigolfDebug.roundStatsBase ?: ENDPOINT}/${URLEncoder.encode(slug, "UTF-8").replace("+", "%20")}/round-stats")
        val c = url.openConnection() as HttpURLConnection
        try {
            c.requestMethod = "POST"
            c.connectTimeout = 15_000
            c.readTimeout = 20_000
            c.doOutput = true
            c.setRequestProperty("Content-Type", "application/json")
            c.setRequestProperty("Accept", "application/json")
            c.setRequestProperty("User-Agent", "app.golftrack (Android)")
            c.outputStream.use { it.write(json.encodeToString(Payload.serializer(), payload).toByteArray()) }
            val status = c.responseCode
            when {
                status == 429 || status >= 500 -> Outcome.RetryLater
                status !in 200..299 -> Outcome.Rejected
                else -> {
                    val body = runCatching { c.inputStream.bufferedReader().use { it.readText() } }.getOrDefault("")
                    val prize = runCatching { json.decodeFromString(Answer.serializer(), body).reward }.getOrNull()
                    Outcome.Accepted(prize?.takeIf { it.code.isNotEmpty() })
                }
            }
        } catch (e: Exception) {
            Outcome.RetryLater
        } finally {
            c.disconnect()
        }
    }
}
