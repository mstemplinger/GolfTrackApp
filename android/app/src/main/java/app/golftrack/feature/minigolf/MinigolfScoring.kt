package app.golftrack.feature.minigolf

import app.golftrack.feature.ads.AdPlacement
import app.golftrack.feature.ads.AdSlot

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.AddCircle
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.RemoveCircle
import androidx.compose.material.icons.outlined.EmojiEvents
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.stringResource
import androidx.compose.material.icons.filled.CardGiftcard
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.Timer
import androidx.compose.material.icons.automirrored.filled.List
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.wrapContentSize
import app.golftrack.R
import app.golftrack.data.catalog.MinigolfGameRules
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.navigation.NavController
import app.golftrack.ui.common.AppScaffold
import app.golftrack.ui.common.Haptics
import app.golftrack.ui.common.RoundShareButton
import app.golftrack.ui.common.RoundShareSummary
import app.golftrack.ui.theme.AppTheme

private val scoresSaver = Saver<List<List<Int>>, String>(
    save = { s -> s.joinToString(";") { it.joinToString(",") } },
    restore = { str -> if (str.isEmpty()) emptyList() else str.split(";").map { r -> if (r.isEmpty()) emptyList() else r.split(",").map(String::toInt) } },
)

private val challengesSaver = Saver<List<MinigolfChallenge>, String>(
    save = { l -> l.joinToString(",") { it.raw } },
    restore = { s -> s.split(",").mapNotNull { MinigolfChallenge.fromRaw(it) } },
)

/** Die Zählkarte – wie `MinigolfScoringView` (ohne Watch-Abgleich und Werbefläche). */
@Composable
internal fun MinigolfScoringScreen(nav: NavController, config: MinigolfConfig) {
    val playerCount = config.playerNames.size
    val holeCount = config.numberOfHoles

    var scores by rememberSaveable(stateSaver = scoresSaver) {
        mutableStateOf(
            config.initialScores?.takeIf { it.size == playerCount && it.all { r -> r.size == holeCount } }
                ?: List(playerCount) { List(holeCount) { 0 } },
        )
    }
    var currentHole by rememberSaveable { mutableStateOf(config.initialHole.coerceIn(0, maxOf(0, holeCount - 1))) }
    var challenges by rememberSaveable(stateSaver = challengesSaver) { mutableStateOf(config.challenges) }
    var showResults by rememberSaveable { mutableStateOf(false) }
    var showChallenges by rememberSaveable { mutableStateOf(false) }
    var finished by remember { mutableStateOf(false) }

    val rules = config.rules
    val fresh = config.initialScores == null
    /** Bahnen in Spielreihenfolge (0-basiert) – Startbahn und gesperrte Bahnen eingerechnet. */
    val order = remember(rules, holeCount, config.startLane) { rules.laneOrder(holeCount, config.startLane) }
    // Eine frische Runde beginnt an der ersten Bahn der Reihenfolge.
    LaunchedEffect(Unit) { if (fresh && currentHole == 0 && order.isNotEmpty() && order[0] != 0) currentHole = order[0] }
    val position = order.indexOf(currentHole).coerceAtLeast(0)
    val isLastLane = position == order.size - 1
    /** Höchster Wert des Zählers – mit Hausregel Höchstschläge + 1. */
    val counterMax = MinigolfGameRules.counterMax(config.maxStrokes)

    // Anonyme Meldung: Antwort vor der ersten Bahn, für jede Runde neu. Fortgesetzte
    // Runden ohne Antwort gelten als „Nein" – am Ende steht dann der Knopf.
    val resumed = config.resumedState
    var consent by rememberSaveable { mutableStateOf(if (fresh) null else (resumed?.consent ?: false)) }
    var report by rememberSaveable { mutableStateOf(if (resumed?.reported == true) ReportState.DONE else ReportState.IDLE) }
    var prizeCode by rememberSaveable { mutableStateOf(resumed?.prize?.code) }
    var prizeText by rememberSaveable { mutableStateOf(resumed?.prize?.text) }
    val prize = prizeCode?.let { MinigolfPrize(prizeText.orEmpty(), it) }
    /** Beginn dieser Sitzung – nur bei frischer Runde belastbar für die Dauer. */
    val sessionStart = rememberSaveable { if (fresh) System.currentTimeMillis() else -1L }
    /** Beginn der Runde auch über das Fortsetzen hinweg – für die Restspielzeit. */
    val roundStart = rememberSaveable {
        if (fresh) System.currentTimeMillis() else resumed?.startedAt?.let { referenceSecondsToMillis(it) } ?: -1L
    }
    val asksConsent = config.courseID != null && consent == null
    val scope = rememberCoroutineScope()

    fun total(p: Int) = scores[p].sum()
    /** Platz eines Spielers, 0 = vorn. Gleich viele Schläge, gleicher Platz – außer die Anlage wertet Asse. */
    val places = MinigolfGameRules.places(scores, rules.acesBreakTies)
    fun place(p: Int): Int = places.getOrElse(p) { 0 }

    /** Anonyme Zusammenfassung an die Anlage – nur mit „Ja" vor Bahn 1 oder per Knopf im Ergebnis. */
    fun sendReport() {
        val slug = config.courseID ?: return
        if (report == ReportState.SENDING || report == ReportState.DONE) return
        val payload = MinigolfRoundStats.payload(scores, sessionStart.takeIf { it > 0 }) ?: return
        report = ReportState.SENDING
        scope.launch {
            when (val outcome = MinigolfRoundStats.submit(slug, payload)) {
                is MinigolfRoundStats.Outcome.Accepted -> {
                    report = ReportState.DONE
                    outcome.prize?.let { prizeCode = it.code; prizeText = it.text; Haptics.celebrate() }
                }
                MinigolfRoundStats.Outcome.Rejected -> report = ReportState.DONE
                MinigolfRoundStats.Outcome.RetryLater -> report = ReportState.FAILED
            }
        }
    }

    fun setScore(p: Int, v: Int) {
        scores = scores.mapIndexed { i, row -> if (i == p) row.mapIndexed { h, s -> if (h == currentHole) v else s } else row }
    }

    // Stand bei jeder Änderung sichern – wie onChange(of:) auf iOS.
    LaunchedEffect(scores, currentHole, challenges, consent, report, prizeCode) {
        if (finished) return@LaunchedEffect
        MinigolfGameStore.save(
            SavedMinigolfGame(
                playerNames = config.playerNames, numberOfHoles = holeCount, scores = scores,
                currentHole = currentHole, savedAt = nowReferenceSeconds(),
                courseName = config.courseName, courseID = config.courseID,
                challenges = challenges.map { it.raw },
                maxStrokes = config.maxStrokes, pars = config.pars, rules = config.rules,
                startLane = config.startLane,
                roundState = MinigolfRoundState(
                    consent = consent, reported = report == ReportState.DONE, prize = prize,
                    startedAt = roundStart.takeIf { it > 0 }?.let { it / 1000.0 - 978_307_200.0 },
                ),
            ),
        )
    }
    LaunchedEffect(challenges) { MinigolfGameStore.saveChallenges(challenges) }

    fun finishGame() {
        finished = true
        MinigolfGameStore.appendToHistory(
            MinigolfHistoryEntry(
                date = nowReferenceSeconds(), playerNames = config.playerNames, numberOfHoles = holeCount,
                scores = scores, courseName = config.courseName, challenges = challenges.map { it.raw },
            ),
        )
        MinigolfGameStore.clear()
        MinigolfSession.pending = null
        showResults = false
        nav.popBackStack()
    }

    // Vollbild-Frage vor der ersten Bahn – ohne Leiste und Zurück-Pfeil.
    if (asksConsent) {
        RoundStatsConsentAsk(rules.rewardText) { consent = it }
        return
    }

    AppScaffold(
        title = "Loch ${currentHole + 1} / $holeCount",
        onBack = { nav.popBackStack() },
        actions = {
            MgText("Ergebnis", MgFont.body, AppTheme.gold, FontWeight.SemiBold,
                Modifier.clickable { Haptics.tap(); showResults = true }.padding(8.dp))
            IconButton(onClick = { Haptics.tap(); showChallenges = true }) {
                Icon(if (challenges.isEmpty()) Icons.Outlined.EmojiEvents else Icons.Filled.EmojiEvents, "Wettkämpfe", tint = AppTheme.gold)
            }
        },
    ) { m ->
        Column(m) {
            val progress by animateFloatAsState((position + 1f) / order.size.coerceAtLeast(1), label = "progress")
            Box(Modifier.fillMaxWidth().height(3.dp).background(AppTheme.textSec.copy(alpha = 0.15f))) {
                Box(Modifier.fillMaxWidth(progress).fillMaxHeight().background(AppTheme.gold))
            }
            Column(
                Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                LaneInfo(
                    par = config.pars.getOrNull(currentHole)?.takeIf { config.pars.size == holeCount },
                    maxStrokes = config.maxStrokes,
                    playMinutes = rules.playMinutes,
                    roundStart = roundStart.takeIf { it > 0 },
                )
                for (i in 0 until playerCount) {
                    PlayerScoreCard(
                        name = config.playerNames[i], total = total(i), rank = place(i),
                        strokes = scores[i][currentHole], max = counterMax,
                        onMinus = {
                            if (scores[i][currentHole] > 0) { Haptics.light(); setScore(i, scores[i][currentHole] - 1) }
                        },
                        onPlus = {
                            if (scores[i][currentHole] < counterMax) { Haptics.stroke(); setScore(i, scores[i][currentHole] + 1) }
                        },
                    )
                }
                if (challenges.isEmpty()) AddChallengesButton { showChallenges = true }
                else ChallengeLiveCard(config.playerNames, scores, challenges) { showChallenges = true }

                // Hinweise der Anlage stehen immer – sie sind keine Werbung.
                CourseHintRotatingCard(config.hints, currentHole)
                if (rules.houseRulesText.isNotEmpty()) HouseRulesCard(rules.houseRulesText)
                AdSlot(AdPlacement.MINIGOLF_SCORING, courseId = config.courseID, rotation = currentHole, nav = nav)
                PuttTrainingCard(nav, compact = true)
            }
            BottomNav(
                canBack = position > 0, last = isLastLane,
                onBack = { Haptics.selection(); currentHole = order[(position - 1).coerceAtLeast(0)] },
                onNext = {
                    // Ein Ass auf dieser Bahn wird gefeiert, sonst reicht ein Klopfer.
                    if (scores.any { it[currentHole] == 1 }) Haptics.celebrate() else Haptics.holeFinished()
                    currentHole = order[position + 1]
                },
                onResult = {
                    Haptics.celebrate(); showResults = true
                    // Mit „Ja" geht die Runde jetzt raus – aber nur an der letzten Bahn der
                    // Reihenfolge, nicht beim Zwischenblick aufs Ergebnis.
                    if (consent == true && isLastLane) sendReport()
                },
            )
        }
    }

    if (showResults) {
        MinigolfResultsSheet(
            playerNames = config.playerNames, numberOfHoles = holeCount, scores = scores,
            challenges = challenges, onFinish = ::finishGame, onDismiss = { showResults = false },
            courseName = config.courseName, dateMillis = System.currentTimeMillis(),
            acesBreakTies = rules.acesBreakTies, pars = config.pars,
            report = if (config.courseID == null) null else RoundReport(report, consent, prize, rules.rewardText, ::sendReport),
        )
    }
    if (showChallenges) {
        ChallengeSheet(challenges, { challenges = it }, onDismiss = { showChallenges = false })
    }
}

@Composable
private fun PlayerScoreCard(name: String, total: Int, rank: Int, strokes: Int, max: Int, onMinus: () -> Unit, onPlus: () -> Unit) {
    Row(Modifier.mgCard(14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.size(26.dp).background(rankColor(rank), CircleShape), contentAlignment = Alignment.Center) {
            MgText("${rank + 1}", MgFont.caption, Color.White, FontWeight.Bold)
        }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            MgText(name, MgFont.headline, weight = FontWeight.SemiBold, maxLines = 1)
            MgText("Gesamt: $total", MgFont.caption, AppTheme.textSec)
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            Icon(
                Icons.Filled.RemoveCircle, "Minus",
                tint = if (strokes > 0) AppTheme.gold else AppTheme.textSec.copy(alpha = 0.35f),
                modifier = Modifier.size(34.dp).clickable(onClick = onMinus),
            )
            MgText("$strokes", MgFont.title, weight = FontWeight.Bold, textAlign = TextAlign.Center, modifier = Modifier.width(40.dp))
            // Am Höchstwert (mit Hausregel Höchstschläge + 1) ist Schluss.
            Icon(
                Icons.Filled.AddCircle, "Plus",
                tint = if (strokes < max) AppTheme.gold else AppTheme.textSec.copy(alpha = 0.35f),
                modifier = Modifier.size(34.dp).clickable(enabled = strokes < max, onClick = onPlus),
            )
        }
    }
}

private fun rankColor(rank: Int): Color = when (rank) {
    0 -> MgMedalGold
    1 -> Color.Gray
    2 -> MgBronze
    else -> AppTheme.textSec
}

/** Hinweis, solange keine Nebenwertung läuft. */
@Composable
private fun AddChallengesButton(onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().background(AppTheme.card, RoundedCornerShape(14.dp))
            .clickable { Haptics.tap(); onClick() }.padding(12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Icon(Icons.Filled.EmojiEvents, null, tint = AppTheme.gold)
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            MgText("Wettkampf dazunehmen", MgFont.subheadline, weight = FontWeight.Bold)
            MgText("Serie, Asse, Bahnenduell – zählt rückwirkend ab Bahn 1.", MgFont.caption, AppTheme.textSec)
        }
        Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = AppTheme.textSec)
    }
}

@Composable
private fun BottomNav(canBack: Boolean, last: Boolean, onBack: () -> Unit, onNext: () -> Unit, onResult: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().background(AppTheme.bg).navigationBarsPadding().padding(16.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(
            Modifier.weight(1f).alpha(if (canBack) 1f else 0.3f)
                .background(AppTheme.card, RoundedCornerShape(12.dp))
                .clickable(enabled = canBack, onClick = onBack)
                .padding(vertical = 14.dp),
            horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, null, tint = AppTheme.gold, modifier = Modifier.size(20.dp))
            MgText("Zurück", MgFont.subheadline, weight = FontWeight.Bold)
        }
        Row(
            Modifier.weight(1f).background(AppTheme.gold, RoundedCornerShape(12.dp))
                .clickable(onClick = if (last) onResult else onNext)
                .padding(vertical = 14.dp),
            horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically,
        ) {
            MgText(if (last) "Ergebnis" else "Weiter", MgFont.subheadline, Color.White, FontWeight.Bold)
            if (!last) Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = Color.White, modifier = Modifier.size(20.dp))
        }
    }
}

// MARK: - Sheets

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun ChallengeSheet(selection: List<MinigolfChallenge>, onChange: (List<MinigolfChallenge>) -> Unit, onDismiss: () -> Unit) {
    val state = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = state, containerColor = AppTheme.bg) {
        SheetHeader("Wettkämpfe", onTrailing = onDismiss)
        Column(
            Modifier.verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            MgText(
                "Wettkämpfe zählen immer über die ganze Runde – auch wenn du sie erst jetzt einschaltest.",
                MgFont.caption, AppTheme.textSec,
            )
            ChallengeSelectionList(selection, onChange)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun MinigolfResultsSheet(
    playerNames: List<String>,
    numberOfHoles: Int,
    scores: List<List<Int>>,
    challenges: List<MinigolfChallenge>,
    onFinish: (() -> Unit)?,
    onDismiss: () -> Unit,
    /** Für den Teil-Text; fehlt beides, bleibt es dort einfach weg. */
    courseName: String? = null,
    dateMillis: Long? = null,
    acesBreakTies: Boolean = false,
    pars: List<Int> = emptyList(),
    /** Meldung an die Anlage – nur bei einer laufenden Runde an einer Anlage aus dem Verzeichnis. */
    report: RoundReport? = null,
) {
    val state = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = state, containerColor = AppTheme.bg) {
        SheetHeader("Ergebnis", onTrailing = onDismiss)
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp),
        ) {
            // Das Dankeschön ganz oben – den Code hält man an der Kasse hin.
            if (onFinish != null) report?.prize?.let { PrizeCard(it) }
            MinigolfResultsContent(playerNames, numberOfHoles, scores, challenges, courseName, dateMillis,
                acesBreakTies = acesBreakTies, pars = pars)
            if (onFinish != null && report != null) RoundReportSection(report)
            if (onFinish != null) {
                MgPillButton(
                    "Spiel beenden & speichern", Icons.Filled.CheckCircle, AppTheme.gold, Color.White,
                    Modifier.fillMaxWidth(), radius = 14.dp, vertical = 16.dp, size = MgFont.headline,
                    haptic = { Haptics.celebrate() }, onClick = onFinish,
                )
            }
        }
    }
}

@Composable
internal fun MinigolfResultsContent(
    playerNames: List<String>,
    numberOfHoles: Int,
    scores: List<List<Int>>,
    challenges: List<MinigolfChallenge>,
    courseName: String? = null,
    dateMillis: Long? = null,
    acesBreakTies: Boolean = false,
    pars: List<Int> = emptyList(),
) {
    // `place` zählt wie im Sport: Bei Gleichstand teilen sich alle den Platz –
    // wertet die Anlage Asse, entscheiden die Einer.
    data class Entry(val index: Int, val name: String, val total: Int, val place: Int)
    val totals = playerNames.indices.map { scores.getOrNull(it)?.sum() ?: 0 }
    val places = MinigolfGameRules.places(playerNames.indices.map { scores.getOrNull(it) ?: emptyList() }, acesBreakTies)
    val ranked = playerNames.indices.map { i -> Entry(i, playerNames[i], totals[i], places[i]) }
        .sortedWith(compareBy({ it.place }, { it.total }))
    // Par der Runde – nur über die gespielten Bahnen, damit gesperrte nicht mitzählen.
    val parTotal = if (pars.size == numberOfHoles && pars.isNotEmpty()) {
        (0 until numberOfHoles).filter { h -> scores.any { (it.getOrNull(h) ?: 0) > 0 } }
            .takeIf { it.isNotEmpty() }?.sumOf { pars[it] }
    } else null

    // Rangliste
    Column(Modifier.fillMaxWidth().background(AppTheme.card, RoundedCornerShape(14.dp))) {
        ranked.forEachIndexed { row, e ->
            val place = e.place
            Row(
                Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                MgText(
                    when (place) { 0 -> "🥇"; 1 -> "🥈"; 2 -> "🥉"; else -> "${place + 1}." },
                    if (place < 3) MgFont.title2 else MgFont.body,
                    textAlign = TextAlign.Center, modifier = Modifier.width(36.dp),
                )
                MgText(e.name, MgFont.headline, weight = FontWeight.SemiBold, maxLines = 1, modifier = Modifier.weight(1f))
                if (parTotal != null) MgText(toPar(e.total - parTotal), MgFont.caption, AppTheme.textSec)
                MgText("${e.total}", MgFont.headline, if (place == 0) MgMedalGold else AppTheme.text, FontWeight.Bold)
                MgText("Schl.", MgFont.caption, AppTheme.textSec)
            }
            if (row < ranked.size - 1) HorizontalDivider(Modifier.padding(start = 60.dp), color = AppTheme.text.copy(alpha = 0.12f))
        }
    }

    RoundShareButton(
        RoundShareSummary.minigolf(playerNames, scores, numberOfHoles, courseName, dateMillis),
    )

    if (challenges.isNotEmpty()) AwardsCard(playerNames, scores, challenges)

    // Scorecard
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        MgText("Scorecard", MgFont.headline, weight = FontWeight.SemiBold)
        Box(Modifier.fillMaxWidth().background(AppTheme.card, RoundedCornerShape(14.dp))) {
            Column(Modifier.horizontalScroll(rememberScrollState()).padding(12.dp)) {
                Row(Modifier.height(26.dp), verticalAlignment = Alignment.CenterVertically) {
                    MgText("Spieler", MgFont.caption, weight = FontWeight.Bold, modifier = Modifier.width(80.dp))
                    for (h in 0 until numberOfHoles) {
                        MgText("${h + 1}", MgFont.caption, AppTheme.textSec, textAlign = TextAlign.Center, modifier = Modifier.width(28.dp))
                    }
                    MgText("∑", MgFont.caption, weight = FontWeight.Bold, textAlign = TextAlign.End, modifier = Modifier.width(36.dp))
                }
                HorizontalDivider(Modifier.width((80 + 28 * numberOfHoles + 36).dp), color = AppTheme.text.copy(alpha = 0.12f))
                ranked.forEach { e ->
                    Row(Modifier.height(28.dp), verticalAlignment = Alignment.CenterVertically) {
                        MgText(e.name, MgFont.caption, maxLines = 1, modifier = Modifier.width(80.dp))
                        for (h in 0 until numberOfHoles) {
                            val s = scores.getOrNull(e.index)?.getOrNull(h) ?: 0
                            MgText(
                                if (s == 0) "–" else "$s", MgFont.caption,
                                when (s) { 1 -> AppTheme.gold; 0 -> AppTheme.textSec; else -> AppTheme.text },
                                textAlign = TextAlign.Center, modifier = Modifier.width(28.dp),
                            )
                        }
                        MgText("${e.total}", MgFont.caption, weight = FontWeight.Bold, textAlign = TextAlign.End, modifier = Modifier.width(36.dp))
                    }
                }
            }
        }
    }
    Spacer(Modifier.height(4.dp))
}

// MARK: - Spielregeln, Einwilligung, Dankeschön

/** Stand der anonymen Meldung einer Runde. */
internal enum class ReportState { IDLE, SENDING, DONE, FAILED }

/** Was das Ergebnis für die Meldung an die Anlage braucht. */
internal class RoundReport(
    val state: ReportState,
    /** Antwort vor der ersten Bahn; `null` bei Runden von vor der Frage. */
    val consent: Boolean?,
    val prize: MinigolfPrize?,
    /** Angekündigtes Dankeschön der Anlage, damit der Knopf es nennen kann. */
    val rewardText: String?,
    val onReport: () -> Unit,
)

/** Golfnotation: ±0 heißt „Par", sonst mit Vorzeichen. */
private fun toPar(delta: Int): String = when {
    delta == 0 -> "Par"
    delta > 0 -> "+$delta"
    else -> "$delta"
}

/**
 * Vollbild-Frage zwischen Aufstellung und erster Bahn – wie `ConsentAsk` im
 * Browser und `RoundStatsConsentAsk` auf iOS. Für jede Runde neu, nichts
 * vorausgewählt, „Ja" und „Nein" gleich groß (§ 25 TDDDG, EuGH Planet49). Ein
 * Dankeschön der Anlage steht offen dabei.
 */
@Composable
private fun RoundStatsConsentAsk(rewardText: String?, onAnswer: (Boolean) -> Unit) {
    val uri = LocalUriHandler.current
    val privacyUrl = stringResource(R.string.mg_privacy_url)
    Box(
        Modifier.fillMaxSize().background(AppTheme.bg).statusBarsPadding().navigationBarsPadding()
            .verticalScroll(rememberScrollState()),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            Modifier.widthIn(max = 460.dp).padding(horizontal = 24.dp, vertical = 48.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Icon(
                if (rewardText != null) Icons.Filled.CardGiftcard else Icons.Filled.EmojiEvents, null,
                tint = AppTheme.gold, modifier = Modifier.size(44.dp),
            )
            Spacer(Modifier.height(14.dp))
            MgText(stringResource(R.string.mg_consent_title), MgFont.title2, weight = FontWeight.Bold, textAlign = TextAlign.Center)
            Spacer(Modifier.height(10.dp))
            MgText(stringResource(R.string.mg_consent_text), MgFont.subheadline, AppTheme.textSec, textAlign = TextAlign.Center)
            if (rewardText != null) {
                Spacer(Modifier.height(14.dp))
                RewardOffer(rewardText, center = true)
            }
            Spacer(Modifier.height(30.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                MgPillButton(stringResource(R.string.mg_consent_no), null, AppTheme.cardAlt, AppTheme.text,
                    Modifier.weight(1f), radius = 14.dp, vertical = 15.dp, size = MgFont.headline) { onAnswer(false) }
                MgPillButton(stringResource(R.string.mg_consent_yes), null, AppTheme.gold, AppTheme.onGold,
                    Modifier.weight(1f), radius = 14.dp, vertical = 15.dp, size = MgFont.headline) { onAnswer(true) }
            }
            Spacer(Modifier.height(22.dp))
            MgText(
                stringResource(R.string.mg_consent_privacy), MgFont.caption, AppTheme.textSec,
                modifier = Modifier.clickable { runCatching { uri.openUri(privacyUrl) } }.padding(6.dp),
            )
        }
    }
}

/** „🎁 Als Dankeschön: …" – in der Frage und neben dem Knopf im Ergebnis. */
@Composable
private fun RewardOffer(text: String, center: Boolean = false) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Icon(Icons.Filled.CardGiftcard, null, tint = AppTheme.gold, modifier = Modifier.size(18.dp))
        MgText(stringResource(R.string.mg_reward_offer, text), MgFont.subheadline, AppTheme.gold, FontWeight.SemiBold,
            textAlign = if (center) TextAlign.Center else null)
    }
}

/** Par und Hausregel der laufenden Bahn, darunter die Restspielzeit – nur, wenn die Anlage etwas davon pflegt. */
@Composable
private fun LaneInfo(par: Int?, maxStrokes: Int?, playMinutes: Int?, roundStart: Long?) {
    val parts = listOfNotNull(
        par?.let { "Par $it" },
        maxStrokes?.let { stringResource(R.string.mg_max_strokes_rule, it, it + 1) },
    )
    if (parts.isEmpty() && (playMinutes == null || roundStart == null)) return
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        if (parts.isNotEmpty()) {
            MgText(parts.joinToString(" · "), MgFont.caption, AppTheme.textSec, FontWeight.SemiBold, textAlign = TextAlign.Center)
        }
        if (playMinutes != null && roundStart != null) {
            var now by remember { mutableStateOf(System.currentTimeMillis()) }
            LaunchedEffect(roundStart) { while (true) { delay(20_000); now = System.currentTimeMillis() } }
            val left = Math.ceil((roundStart + playMinutes * 60_000L - now) / 60_000.0).toInt().coerceAtLeast(0)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                val color = if (left > 0) AppTheme.gold else Color(0xFFF87171)
                Icon(Icons.Filled.Timer, null, tint = color, modifier = Modifier.size(16.dp))
                MgText(
                    if (left > 0) stringResource(R.string.mg_time_left, left) else stringResource(R.string.mg_time_up),
                    MgFont.caption, color, FontWeight.SemiBold,
                )
            }
        }
    }
}

/** Hausregeln der Anlage – jederzeit nachzulesen, ohne Platz zu kosten. */
@Composable
private fun HouseRulesCard(text: String) {
    var open by rememberSaveable { mutableStateOf(false) }
    Column(Modifier.mgCard(14.dp, padding = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(
            Modifier.fillMaxWidth().clickable { Haptics.tap(); open = !open },
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Icon(Icons.AutoMirrored.Filled.List, null, tint = AppTheme.gold, modifier = Modifier.size(20.dp))
            MgText(stringResource(R.string.mg_house_rules), MgFont.subheadline, weight = FontWeight.Bold, modifier = Modifier.weight(1f))
            Icon(if (open) Icons.Filled.KeyboardArrowUp else Icons.Filled.KeyboardArrowDown, null, tint = AppTheme.gold)
        }
        if (open) MgText(text, MgFont.subheadline, AppTheme.textSec)
    }
}

/** Das Dankeschön: Tagescode groß, damit man das Handy an der Kasse einfach hinhält. */
@Composable
private fun PrizeCard(prize: MinigolfPrize) {
    Column(
        Modifier.fillMaxWidth().background(AppTheme.gold, RoundedCornerShape(18.dp)).padding(vertical = 20.dp, horizontal = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        MgText(stringResource(R.string.mg_reward_title).uppercase(), MgFont.caption, AppTheme.onGold, FontWeight.SemiBold)
        androidx.compose.material3.Text(
            prize.code, color = AppTheme.onGold, fontSize = 52.sp, fontWeight = FontWeight.Bold,
            fontFamily = FontFamily.Monospace, letterSpacing = 10.sp, maxLines = 1,
        )
        MgText(prize.text, MgFont.subheadline, AppTheme.onGold, FontWeight.SemiBold, textAlign = TextAlign.Center)
        MgText(stringResource(R.string.mg_reward_show), MgFont.caption, AppTheme.onGold)
    }
}

/** Stand bzw. Knopf der anonymen Meldung im Ergebnis – wer „Nein" gesagt hat, kann es hier noch tun. */
@Composable
private fun RoundReportSection(r: RoundReport) {
    Column(Modifier.mgCard(14.dp, padding = 14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        if (r.rewardText != null && r.state != ReportState.DONE && r.consent != true) RewardOffer(r.rewardText)
        if (r.state == ReportState.DONE || (r.consent == true && r.state == ReportState.SENDING)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(Icons.Filled.CheckCircle, null, tint = AppTheme.gold, modifier = Modifier.size(18.dp))
                MgText(stringResource(R.string.mg_report_done), MgFont.subheadline, AppTheme.gold, FontWeight.SemiBold)
            }
        } else if (r.state == ReportState.SENDING) {
            Box(Modifier.fillMaxWidth().background(AppTheme.gold, RoundedCornerShape(12.dp)).padding(vertical = 11.dp),
                contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = AppTheme.onGold, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
            }
        } else {
            MgPillButton(
                stringResource(if (r.state == ReportState.FAILED) R.string.mg_report_failed else R.string.mg_report_round),
                null, AppTheme.gold, AppTheme.onGold, Modifier.fillMaxWidth(), radius = 12.dp, vertical = 13.dp,
                onClick = r.onReport,
            )
        }
        // Wer schon zugestimmt hat, braucht die Erklärung nicht noch einmal.
        if (!(r.consent == true && r.state != ReportState.FAILED)) {
            MgText(stringResource(R.string.mg_report_info), MgFont.caption, AppTheme.textSec)
        }
    }
}
