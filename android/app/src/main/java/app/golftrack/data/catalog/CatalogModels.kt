package app.golftrack.data.catalog

import app.golftrack.data.Course
import app.golftrack.data.CourseTee
import app.golftrack.data.LatLon
import kotlinx.serialization.Serializable

/** Wie `CourseHintKind` in GolfTrackShared/CourseHints.swift. */
@Serializable
enum class CourseHintKind { toilet, shelter, drinks, food, rental, parking, water, firstAid, info }

/**
 * Hinweis der Anlage. `lat`/`lon` (WGS84) sind der Standort – z. B. wo die
 * Toilette steht; beide oder keiner. Dann zeigt `CourseHintsMapDialog` ihn auf
 * der Karte und startet die Navigation.
 */
@Serializable
data class CourseHint(
    val kind: CourseHintKind = CourseHintKind.info,
    val text: String,
    val lat: Double? = null,
    val lon: Double? = null,
) {
    val hasLocation: Boolean get() = lat != null && lon != null
}

/** Golfplatz aus dem Verzeichnis (eingebaut oder von golftrack.app) – wie `BundledCourseEntry`. */
data class GolfCourseEntry(
    val name: String,
    val slug: String = "",
    val location: String,
    val holes: Int,
    val lat: Double,
    val lon: Double,
    val parValues: List<Int> = emptyList(),
    val hcpValues: List<Int> = emptyList(),
    val holeLengths: List<Int> = emptyList(),
    val courseRating: Double = 72.0,
    val slopeRating: Int = 113,
    val facilityNotes: String = "",
    val hints: List<CourseHint> = emptyList(),
    val teeLatitudes: List<Double> = emptyList(),
    val teeLongitudes: List<Double> = emptyList(),
    val flagLatitudes: List<Double> = emptyList(),
    val flagLongitudes: List<Double> = emptyList(),
    val firstTeeLat: Double? = null,
    val firstTeeLon: Double? = null,
    /** Abschläge je Farbe – kommen über die API, eingebaute Plätze haben keine. */
    val tees: List<CourseTee> = emptyList(),
) {
    val id: String get() = name

    val startCoordinate: LatLon?
        get() = if (firstTeeLat != null && firstTeeLon != null) LatLon(firstTeeLat, firstTeeLon)
        else if (lat != 0.0 || lon != 0.0) LatLon(lat, lon) else null

    fun distance(from: LatLon): Double = LatLon(lat, lon).distanceTo(from)

    /** Als eigener `Course`-Eintrag für die Datenbank (noch nicht gespeichert). */
    fun toCourse(): Course = Course(
        name = name, location = location, numberOfHoles = holes,
        parValues = parValues.ifEmpty { Course.defaultPars(holes) },
        courseRating = courseRating, slopeRating = slopeRating,
        hcpValues = hcpValues, holeLengths = holeLengths, facilityNotes = facilityNotes,
        latitude = lat, longitude = lon,
        teeLatitudes = teeLatitudes, teeLongitudes = teeLongitudes,
        flagLatitudes = flagLatitudes, flagLongitudes = flagLongitudes,
        slug = slug,
        tees = tees,
    )
}

/** Minigolfanlage – wie `MinigolfCourseEntry` in GolfTrackShared/MinigolfCourses.swift. */
data class MinigolfCourseEntry(
    /** Stabile Kennung aus dem QR-Code. */
    val id: String,
    val name: String,
    val location: String,
    val holes: Int,
    val lat: Double,
    val lon: Double,
    val welcome: String,
    val notes: String = "",
    val hints: List<CourseHint> = emptyList(),
    val firstTeeLat: Double? = null,
    val firstTeeLon: Double? = null,
    /** Hausregel: höchstens so viele Schläge je Bahn, danach zählt es einen mehr (6 → 7). */
    val maxStrokes: Int? = null,
    /** Par je Bahn – leer, wenn der Betreiber es nicht für alle Bahnen pflegt. */
    val pars: List<Int> = emptyList(),
    /** Spielregeln aus dem Betreiber-Portal. */
    val rules: MinigolfGameRules = MinigolfGameRules.NONE,
) {
    val startCoordinate: LatLon?
        get() = if (firstTeeLat != null && firstTeeLon != null) LatLon(firstTeeLat, firstTeeLon)
        else if (lat != 0.0 || lon != 0.0) LatLon(lat, lon) else null

    fun distance(from: LatLon): Double = LatLon(lat, lon).distanceTo(from)

    /** Nur eine vollständige Par-Reihe taugt – eine halbe wäre schlimmer als keine. */
    val validPars: List<Int> get() = pars.takeIf { it.size == holes && it.all { p -> p > 0 } } ?: emptyList()
    val validMaxStrokes: Int? get() = maxStrokes?.takeIf { it > 0 }
}

/** Entfernung als Text wie `formattedDistance` auf iOS. */
fun formatKm(meters: Double): String {
    val km = meters / 1000
    return when {
        km < 1 -> "< 1 km"
        km < 10 -> String.format(java.util.Locale.GERMANY, "%.1f km", km)
        else -> String.format(java.util.Locale.GERMANY, "%.0f km", km)
    }
}
