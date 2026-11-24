package app.golftrack.feature.minigolf

import app.golftrack.data.Prefs
import app.golftrack.data.catalog.CourseHint
import app.golftrack.data.catalog.MinigolfGameRules
import app.golftrack.data.catalog.MinigolfCourseEntry
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.Json
import java.util.UUID

/** Zustand einer Minigolfrunde und ihre Ablage – wie GolfTrackShared/MinigolfModels.swift. */

// MARK: - Config

data class MinigolfConfig(
    val playerNames: List<String>,
    val numberOfHoles: Int,
    val initialScores: List<List<Int>>? = null,
    val initialHole: Int = 0,
    /** Anlage, an der gespielt wird (per QR-Code gestartet) – sonst `null`. */
    val courseName: String? = null,
    /** Kennung derselben Anlage. */
    val courseID: String? = null,
    /** Aktive Nebenwertungen (Serie, Asse, …) */
    val challenges: List<MinigolfChallenge> = emptyList(),
    /** Hinweise der Anlage – laufen während der Runde mit. */
    val hints: List<CourseHint> = emptyList(),
    /** Hausregel der Anlage: höchstens so viele Schläge je Bahn (`null` = keine). */
    val maxStrokes: Int? = null,
    /** Par je Bahn – leer ohne vollständige Werte. */
    val pars: List<Int> = emptyList(),
    /** Spielregeln der Anlage. Freie Runden haben keine. */
    val rules: MinigolfGameRules = MinigolfGameRules.NONE,
    /** Gewählte Startbahn (0-basiert), wenn die Anlage freien Start erlaubt. */
    val startLane: Int = 0,
    /**
     * Stand einer fortgesetzten Runde (Einwilligung, gemeldet, Dankeschön).
     * `null` = frisch gestartet – dann kommt vor der ersten Bahn die Frage.
     */
    val resumedState: MinigolfRoundState? = null,
)

/**
 * Was eine Runde über die anonyme Meldung weiß – wie `SavedMinigolfGame.RoundState`
 * auf iOS. Fehlt die Antwort, stammt die Runde von vor der Frage: dann gibt es
 * am Ende den Knopf, statt mitten im Spiel zu fragen.
 */
@Serializable
data class MinigolfRoundState(
    /** `true`/`false` = beantwortet, `null` = nie gefragt. */
    val consent: Boolean? = null,
    val reported: Boolean = false,
    val prize: MinigolfPrize? = null,
    /** Beginn der Runde (Sekunden seit 2001) – für die Restspielzeit. */
    val startedAt: Double? = null,
)

/** Dankeschön nach dem Teilen: was es gibt und der Tagescode für die Kasse. */
@Serializable
data class MinigolfPrize(val text: String, val code: String)

// MARK: - Persistence

/**
 * Datumswerte werden wie der Standard-`JSONEncoder` von iOS als Sekunden seit
 * dem 1.1.2001 abgelegt – so bleibt das Format auf beiden Plattformen gleich.
 */
private const val REFERENCE_DATE_OFFSET = 978_307_200.0

fun nowReferenceSeconds(): Double = System.currentTimeMillis() / 1000.0 - REFERENCE_DATE_OFFSET
fun referenceSecondsToMillis(s: Double): Long = ((s + REFERENCE_DATE_OFFSET) * 1000).toLong()

@Serializable
data class SavedMinigolfGame(
    val playerNames: List<String>,
    val numberOfHoles: Int,
    val scores: List<List<Int>>,
    val currentHole: Int,
    val savedAt: Double? = null,
    val courseName: String? = null,
    val courseID: String? = null,
    /** Optional, damit ältere gespeicherte Spiele weiter geladen werden können. */
    val challenges: List<String>? = null,
    /** Regeln der Anlage beim Start – eine fortgesetzte Runde zählt weiter wie begonnen. */
    val maxStrokes: Int? = null,
    val pars: List<Int>? = null,
    val rules: MinigolfGameRules? = null,
    val startLane: Int? = null,
    val roundState: MinigolfRoundState? = null,
) {
    val challengeList: List<MinigolfChallenge> get() = challenges.orEmpty().mapNotNull { MinigolfChallenge.fromRaw(it) }
}

@Serializable
data class MinigolfHistoryEntry(
    val id: String = UUID.randomUUID().toString().uppercase(),
    val date: Double,
    val playerNames: List<String>,
    val numberOfHoles: Int,
    val scores: List<List<Int>>,
    val courseName: String? = null,
    val challenges: List<String>? = null,
) {
    val challengeList: List<MinigolfChallenge> get() = challenges.orEmpty().mapNotNull { MinigolfChallenge.fromRaw(it) }
    val dateMillis: Long get() = referenceSecondsToMillis(date)
}

object MinigolfGameStore {
    private const val GAME_KEY = "minigolf.savedGame"
    private const val NAMES_KEY = "minigolf.savedPlayerNames"
    private const val HISTORY_KEY = "minigolf.history"
    private const val CHALLENGES_KEY = "minigolf.challenges"

    private val json = Json { ignoreUnknownKeys = true; explicitNulls = false }
    private val stringList = ListSerializer(String.serializer())

    fun load(): SavedMinigolfGame? {
        val raw = Prefs.string(GAME_KEY).ifEmpty { return null }
        return runCatching { json.decodeFromString(SavedMinigolfGame.serializer(), raw) }.getOrNull()
    }

    fun save(game: SavedMinigolfGame) = Prefs.set(GAME_KEY, json.encodeToString(SavedMinigolfGame.serializer(), game))

    fun clear() = Prefs.remove(GAME_KEY)

    fun loadNames(): List<String>? {
        val raw = Prefs.string(NAMES_KEY).ifEmpty { return null }
        return runCatching { json.decodeFromString(stringList, raw) }.getOrNull()
    }

    fun saveNames(names: List<String>) = Prefs.set(NAMES_KEY, json.encodeToString(stringList, names))

    /**
     * Vorbelegung der Namensfelder: zuletzt gespielte Namen, Spieler 1
     * aber immer mit dem Profilnamen – sofern der vom Standard „Golfer“
     * abweicht. Schlüssel `playerName` wie `@AppStorage` auf iOS.
     */
    fun initialNames(fallback: List<String>): List<String> {
        val names = (loadNames()?.takeIf { it.isNotEmpty() } ?: fallback).toMutableList()
        val profile = Prefs.playerName.trim()
        if (profile.isNotEmpty() && profile != "Golfer") {
            if (names.isEmpty()) names += profile else names[0] = profile
        }
        return names
    }

    /** Zuletzt gewählte Wettkämpfe – Vorschlag für die nächste Runde. */
    fun loadChallenges(): List<MinigolfChallenge> {
        val raw = Prefs.string(CHALLENGES_KEY).ifEmpty { return emptyList() }
        return runCatching { json.decodeFromString(stringList, raw) }.getOrDefault(emptyList())
            .mapNotNull { MinigolfChallenge.fromRaw(it) }
    }

    fun saveChallenges(challenges: List<MinigolfChallenge>) =
        Prefs.set(CHALLENGES_KEY, json.encodeToString(stringList, challenges.map { it.raw }))

    fun loadHistory(): List<MinigolfHistoryEntry> {
        val raw = Prefs.string(HISTORY_KEY).ifEmpty { return emptyList() }
        return runCatching { json.decodeFromString(ListSerializer(MinigolfHistoryEntry.serializer()), raw) }
            .getOrDefault(emptyList())
    }

    fun saveHistory(entries: List<MinigolfHistoryEntry>) =
        Prefs.set(HISTORY_KEY, json.encodeToString(ListSerializer(MinigolfHistoryEntry.serializer()), entries))

    fun appendToHistory(entry: MinigolfHistoryEntry) {
        saveHistory((listOf(entry) + loadHistory()).take(50))
    }
}

/**
 * Übergabe der Runde an die Zählkarte. Die Navigation transportiert nur
 * Strings; die Konfiguration liegt deshalb hier. Fehlt sie (Prozess wurde
 * beendet), nimmt die Zählkarte das gespeicherte Spiel.
 */
internal object MinigolfSession {
    var pending: MinigolfConfig? = null

    fun configFromSaved(game: SavedMinigolfGame) = MinigolfConfig(
        playerNames = game.playerNames,
        numberOfHoles = game.numberOfHoles,
        initialScores = game.scores,
        initialHole = game.currentHole,
        courseName = game.courseName,
        courseID = game.courseID,
        challenges = game.challengeList,
        maxStrokes = game.maxStrokes,
        pars = game.pars.orEmpty(),
        rules = game.rules ?: MinigolfGameRules.NONE,
        startLane = game.startLane ?: 0,
        resumedState = game.roundState ?: MinigolfRoundState(),
    )
}

// MARK: - Anlagen

/** Reihenfolge für die Anlagenliste: mit Standort nach Entfernung, sonst alphabetisch. Nichts wird weggefiltert. */
fun sortedMinigolfCourses(courses: List<MinigolfCourseEntry>, near: app.golftrack.data.LatLon?): List<MinigolfCourseEntry> {
    val byName = compareBy<MinigolfCourseEntry, String>(String.CASE_INSENSITIVE_ORDER) { it.name }
    if (near == null) return courses.sortedWith(byName)
    return courses.sortedWith(compareBy<MinigolfCourseEntry> { it.distance(near) }.then(byName))
}

/** Spielernamen auffüllen: leer → „Spieler n". */
internal fun resolvedNames(raw: List<String>): List<String> =
    raw.mapIndexed { i, n -> if (n.isBlank()) "Spieler ${i + 1}" else n }
