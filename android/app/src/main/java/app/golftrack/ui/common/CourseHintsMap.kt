package app.golftrack.ui.common

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.drawable.BitmapDrawable
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.graphics.PathParser
import app.golftrack.data.LatLon
import app.golftrack.data.catalog.CourseHint
import app.golftrack.ui.theme.AppTheme
import org.osmdroid.config.Configuration
import org.osmdroid.tileprovider.tilesource.OnlineTileSourceBase
import org.osmdroid.tileprovider.tilesource.TileSourceFactory
import org.osmdroid.util.BoundingBox
import org.osmdroid.util.GeoPoint
import org.osmdroid.util.MapTileIndex
import org.osmdroid.views.MapView
import org.osmdroid.views.overlay.Marker
import kotlin.math.roundToInt

/**
 * Die Hinweise der Anlage mit Standort auf einer Karte – wie
 * `CourseHintsMapView` (iOS) und `HintMap.tsx` (Website). Ein Tipp auf eine
 * Nadel zeigt den Hinweis und die Entfernung; „Navigation starten" übergibt
 * das Ziel der Karten-App des Handys (meist Google Maps, zu Fuß).
 */
@Composable
fun CourseHintsMapDialog(hints: List<CourseHint>, focus: CourseHint?, onDismiss: () -> Unit) {
    val located = remember(hints) { hints.filter { it.hasLocation } }
    if (located.isEmpty()) return
    val ctx = LocalContext.current
    var selected by remember { mutableStateOf(focus?.takeIf { it.hasLocation } ?: located.singleOrNull()) }
    var satellite by remember { mutableStateOf(true) }
    var fitted by remember { mutableStateOf(false) }
    // Nur zeigen, was schon erlaubt ist – nicht beim Öffnen nach dem Standort fragen.
    val here = rememberLocation(highAccuracy = true, askPermission = false)

    Dialog(onDismissRequest = onDismiss, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Box(Modifier.fillMaxSize().background(AppTheme.bg)) {
            AndroidView(
                factory = { c ->
                    Configuration.getInstance().apply {
                        load(c, c.getSharedPreferences("osmdroid", Context.MODE_PRIVATE))
                        userAgentValue = "app.golftrack"
                    }
                    MapView(c).apply {
                        setMultiTouchControls(true)
                        zoomController.setVisibility(org.osmdroid.views.CustomZoomButtonsController.Visibility.NEVER)
                        maxZoomLevel = 20.0
                    }
                },
                update = { map ->
                    map.setTileSource(if (satellite) esriImagery else TileSourceFactory.MAPNIK)
                    map.overlays.clear()
                    val density = ctx.resources.displayMetrics.density
                    located.forEach { hint ->
                        map.overlays.add(Marker(map).apply {
                            position = GeoPoint(hint.lat!!, hint.lon!!)
                            icon = hintMarker(ctx, hint, active = hint == selected)
                            setAnchor(Marker.ANCHOR_CENTER, Marker.ANCHOR_CENTER)
                            setInfoWindow(null)
                            title = hint.text
                            setOnMarkerClickListener { _, _ ->
                                Haptics.selection()
                                selected = hint
                                true
                            }
                        })
                    }
                    here?.let { me ->
                        map.overlays.add(Marker(map).apply {
                            position = GeoPoint(me.lat, me.lon)
                            icon = BitmapDrawable(ctx.resources, dotBitmap((16 * density).toInt(), (3 * density)))
                            setAnchor(Marker.ANCHOR_CENTER, Marker.ANCHOR_CENTER)
                            setInfoWindow(null)
                        })
                    }
                    if (!fitted) {
                        fitted = true
                        val start = selected
                        if (start != null) {
                            map.controller.setZoom(18.5)
                            map.controller.setCenter(GeoPoint(start.lat!!, start.lon!!))
                        } else {
                            val box = BoundingBox.fromGeoPoints(located.map { GeoPoint(it.lat!!, it.lon!!) })
                            map.post { map.zoomToBoundingBox(box.increaseByScale(1.6f), false, (48 * density).toInt(), 18.5, null) }
                        }
                    }
                    map.invalidate()
                },
                onRelease = { it.onDetach() },
                modifier = Modifier.fillMaxSize(),
            )

            // Kopfzeile
            Row(
                Modifier.fillMaxWidth().statusBarsPadding().padding(12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                MapChip(if (satellite) "Karte" else "Luftbild") { satellite = !satellite }
                Spacer(Modifier.weight(1f))
                MapChip("Fertig", onClick = onDismiss)
            }

            // Ausgewählter Hinweis
            selected?.let { hint ->
                Column(
                    Modifier.align(Alignment.BottomCenter).fillMaxWidth().navigationBarsPadding().padding(12.dp)
                        .background(AppTheme.card.copy(alpha = 0.96f), RoundedCornerShape(18.dp))
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Icon(HintIcons.forKind(hint.kind), null, tint = AppTheme.gold, modifier = Modifier.size(22.dp))
                        Column(Modifier.weight(1f)) {
                            Text(hint.text, color = AppTheme.text, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                            here?.let { me ->
                                val metres = me.distanceTo(LatLon(hint.lat!!, hint.lon!!))
                                Text("${formatMetres(metres)} entfernt", color = AppTheme.textSec, fontSize = 12.sp)
                            }
                        }
                    }
                    Row(
                        Modifier.fillMaxWidth().heightIn(min = 48.dp)
                            .background(AppTheme.gold, RoundedCornerShape(50))
                            .clickable { Haptics.tap(); openHintNavigation(ctx, hint) },
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(HintIcons.route, null, tint = AppTheme.bg, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.size(8.dp))
                        Text("Navigation starten", color = AppTheme.bg, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }
    }
}

@Composable
private fun MapChip(label: String, onClick: () -> Unit) {
    Box(
        Modifier.background(AppTheme.cardDark.copy(alpha = 0.88f), RoundedCornerShape(50))
            .border(1.dp, AppTheme.gold.copy(alpha = 0.4f), RoundedCornerShape(50))
            .clickable { Haptics.selection(); onClick() }
            .padding(horizontal = 16.dp, vertical = 10.dp),
    ) {
        Text(label, color = AppTheme.gold, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
    }
}

/** Runder Knopf mit Navi-Pfeil neben einem Hinweis mit Standort. */
@Composable
fun CourseHintMapButton(modifier: Modifier = Modifier, tint: Color = AppTheme.gold, onClick: () -> Unit) {
    Box(
        modifier.size(44.dp).clickable { Haptics.tap(); onClick() },
        contentAlignment = Alignment.Center,
    ) {
        Icon(HintIcons.route, "Auf der Karte zeigen", tint = tint, modifier = Modifier.size(18.dp))
    }
}

/**
 * Navigation zum Hinweis in der Karten-App: erst Google-Maps-Navigation zu
 * Fuß, sonst jede App, die `geo:` versteht, zuletzt Google Maps im Browser.
 */
fun openHintNavigation(ctx: Context, hint: CourseHint) {
    val lat = hint.lat ?: return
    val lon = hint.lon ?: return
    val attempts = listOf(
        "google.navigation:q=$lat,$lon&mode=w",
        "geo:$lat,$lon?q=$lat,$lon(${Uri.encode(hint.text)})",
        "https://www.google.com/maps/dir/?api=1&destination=$lat,$lon&travelmode=walking",
    )
    for (uri in attempts) {
        try {
            ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(uri)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            return
        } catch (_: ActivityNotFoundException) {
            // nächste Möglichkeit
        }
    }
}

private fun formatMetres(m: Double): String =
    if (m < 1000) "${m.roundToInt()} m" else String.format(java.util.Locale.GERMANY, "%.1f km", m / 1000)

private val esriImagery = object : OnlineTileSourceBase(
    "EsriWorldImagery", 0, 19, 256, ".jpg",
    arrayOf("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/"),
    "Esri, Maxar, Earthstar Geographics",
) {
    override fun getTileURLString(index: Long): String =
        baseUrl + MapTileIndex.getZoom(index) + "/" + MapTileIndex.getY(index) + "/" + MapTileIndex.getX(index)
}

/** Runde Nadel mit dem Hinweis-Icon – dieselben Pfade wie überall (`HintIcons`). */
private fun hintMarker(ctx: Context, hint: CourseHint, active: Boolean): BitmapDrawable {
    val density = ctx.resources.displayMetrics.density
    val size = ((if (active) 44 else 36) * density).toInt()
    val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val centre = size / 2f
    val ring = 2 * density
    canvas.drawCircle(centre, centre, centre - ring, Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = (if (active) AppTheme.gold else AppTheme.bg).toArgb()
    })
    canvas.drawCircle(centre, centre, centre - ring, Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = ring
        color = AppTheme.gold.toArgb()
    })
    val scale = size * 0.5f / 24f
    canvas.save()
    canvas.translate(centre - 12 * scale, centre - 12 * scale)
    canvas.scale(scale, scale)
    val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 1.75f
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
        color = (if (active) AppTheme.bg else AppTheme.gold).toArgb()
    }
    HintIcons.pathData(hint.kind).forEach { data ->
        runCatching { PathParser.createPathFromPathData(data) }.getOrNull()?.let { canvas.drawPath(it, stroke) }
    }
    canvas.restore()
    return BitmapDrawable(ctx.resources, bitmap)
}

/** Eigener Standort: blauer Punkt mit weißem Rand wie in den Karten-Apps. */
private fun dotBitmap(size: Int, ring: Float): Bitmap {
    val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val c = size / 2f
    canvas.drawCircle(c, c, c, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = android.graphics.Color.WHITE })
    canvas.drawCircle(c, c, c - ring, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = android.graphics.Color.rgb(47, 125, 225) })
    return bitmap
}
