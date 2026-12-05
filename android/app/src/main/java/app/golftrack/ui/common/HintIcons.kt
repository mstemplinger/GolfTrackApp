package app.golftrack.ui.common

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.addPathNodes
import androidx.compose.ui.unit.dp
import app.golftrack.data.catalog.CourseHintKind

/**
 * Eigene Strich-Icons für die Hinweisarten – dieselben wie auf der Website
 * (`HintIcon.tsx`) und in der iOS-App (`CourseHintIcon.swift`), bewusst keine
 * Material-Icons und keine Emojis: die Hinweise sollen überall gleich aussehen.
 *
 * 24er-Raster, 1,75 Strichstärke, runde Enden. Gezeichnet wird schwarz, die
 * Farbe setzt `Icon(tint = …)`.
 */
object HintIcons {
    private val cache = mutableMapOf<CourseHintKind, ImageVector>()

    fun forKind(kind: CourseHintKind): ImageVector = cache.getOrPut(kind) {
        ImageVector.Builder(
            name = "hint.${kind.name}",
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).apply {
            pathData(kind).forEach { data ->
                addPath(
                    pathData = addPathNodes(data),
                    fill = null,
                    stroke = SolidColor(Color.Black),
                    strokeLineWidth = 1.75f,
                    strokeLineCap = StrokeCap.Round,
                    strokeLineJoin = StrokeJoin.Round,
                )
            }
        }.build()
    }

    /** Stecknadel (Karte) und Navi-Pfeil (Route) – wie in `HintRoute.tsx` und `CourseHintIcon.swift`. */
    val pin: ImageVector by lazy { build("hint.pin", listOf(
        "M12 21.5c0 0-6.8-6.2-6.8-11.3a6.8 6.8 0 0 1 13.6 0c0 5.1-6.8 11.3-6.8 11.3z",
        "M9.6 10.2a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0-4.8 0",
    )) }
    val route: ImageVector by lazy { build("hint.route", listOf("M3.5 11.2 20.5 3.5l-7.7 17-2-7.3z")) }

    private fun build(name: String, paths: List<String>): ImageVector = ImageVector.Builder(
        name = name,
        defaultWidth = 24.dp,
        defaultHeight = 24.dp,
        viewportWidth = 24f,
        viewportHeight = 24f,
    ).apply {
        paths.forEach { data ->
            addPath(
                pathData = addPathNodes(data),
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 1.75f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            )
        }
    }.build()

    /** SVG-Pfaddaten je Art – Änderungen auch in `HintIcon.tsx` und `CourseHintIcon.swift`. */
    internal fun pathData(kind: CourseHintKind): List<String> = when (kind) {
        // WC von der Seite: Spülkasten, Brille mit Schüssel, Fuß
        CourseHintKind.toilet -> listOf(
            "M6 3.5h4.5v7.5H6z",
            "M4 11h16c0 3.6-2.9 6.5-6.5 6.5h-3A5.5 5.5 0 0 1 5.2 14",
            "M10 17.5 9.5 21h5l-.5-3.5",
        )
        // offener Pavillon mit Bank
        CourseHintKind.shelter -> listOf(
            "M2.5 10.5 12 4l9.5 6.5z",
            "M5.5 10.5v10M18.5 10.5v10",
            "M9 16.5h6M10 16.5v4M14 16.5v4",
        )
        // Becher mit Deckel und Strohhalm
        CourseHintKind.drinks -> listOf(
            "M6 8.5h12",
            "m7 8.5 1.3 11.6a1 1 0 0 0 1 .9h5.4a1 1 0 0 0 1-.9L17 8.5",
            "M8 8.5a4 4 0 0 1 8 0",
            "m13 6 1.6-3.5H17",
        )
        // Gabel und Messer
        CourseHintKind.food -> listOf(
            "M6.5 3v4.5a2.5 2.5 0 0 0 5 0V3M9 3v18",
            "M17.5 21V3c-2.2 1.6-3 5-3 10h3",
        )
        // Eisen mit Ball – Schlägerverleih
        CourseHintKind.rental -> listOf(
            "M5.5 2.8 13 15.4",
            "M12.2 15.6 18.2 14a1.6 1.6 0 0 1 2 1.3l.3 2a1.6 1.6 0 0 1-1.4 1.8l-5.3.7a1.6 1.6 0 0 1-1.8-1.3z",
            "M3.7 19.2a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0-3.8 0",
        )
        // Parkschild
        CourseHintKind.parking -> listOf(
            "M7.5 3h9a3.5 3.5 0 0 1 3.5 3.5v11a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 17.5v-11A3.5 3.5 0 0 1 7.5 3z",
            "M10 17V7.5h3a2.75 2.75 0 0 1 0 5.5h-3",
        )
        // Tropfen mit Glanzlicht – Trinkwasser
        CourseHintKind.water -> listOf(
            "M12 3.2c3.2 4 6 7.4 6 10.8a6 6 0 0 1-12 0c0-3.4 2.8-6.8 6-10.8z",
            "M9.4 14.6a2.7 2.7 0 0 0 2.2 2.6",
        )
        // Verbandskasten
        CourseHintKind.firstAid -> listOf(
            "M5.5 7h13A2.5 2.5 0 0 1 21 9.5v8.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18v-8.5A2.5 2.5 0 0 1 5.5 7z",
            "M9 7V5.3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7",
            "M12 10.5v6.5M8.75 13.75h6.5",
        )
        // Kreis mit i (der Punkt ist ein winziger Kreis, den der Strich füllt)
        CourseHintKind.info -> listOf(
            "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0",
            "M12 11v5.5",
            "M11.4 7.8a.6 .6 0 1 0 1.2 0a.6 .6 0 1 0-1.2 0",
        )
    }
}
