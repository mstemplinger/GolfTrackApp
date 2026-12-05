package app.golftrack.data.catalog

import android.net.Uri
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink

/**
 * Macht Links und Koordinaten in einem Hinweis antippbar – wie
 * `CourseHintLinks` in CourseHints.swift und `linkifyHint` auf der Website.
 * Koordinaten öffnen per `geo:` die Karten-App (meist Google Maps).
 */
object CourseHintLinks {
    private val pattern = Regex(
        """(?:https?://|www\.)\S+|(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})""",
        RegexOption.IGNORE_CASE,
    )
    private const val TRAILING = ".,;:!?)\"'»“"

    fun annotated(text: String, linkColor: Color): AnnotatedString = buildAnnotatedString {
        val style = TextLinkStyles(SpanStyle(color = linkColor, textDecoration = TextDecoration.Underline))
        var cursor = 0
        for (match in pattern.findAll(text)) {
            val start = match.range.first
            var raw = match.value
            val url: String
            val label: String
            val lat = match.groupValues[1]
            if (lat.isNotEmpty()) {
                val la = lat.toDouble()
                val lo = match.groupValues[2].toDouble()
                if (kotlin.math.abs(la) > 90 || kotlin.math.abs(lo) > 180) continue
                url = "geo:$la,$lo?q=$la,$lo"
                label = raw
            } else {
                raw = raw.trimEnd { it in TRAILING }
                url = if (raw.startsWith("www.", ignoreCase = true)) "https://$raw" else raw
                label = Uri.parse(url).host?.removePrefix("www.") ?: raw
            }
            if (start > cursor) append(text.substring(cursor, start))
            withLink(LinkAnnotation.Url(url, style)) { append(label) }
            cursor = start + raw.length
        }
        if (cursor < text.length) append(text.substring(cursor))
    }
}
