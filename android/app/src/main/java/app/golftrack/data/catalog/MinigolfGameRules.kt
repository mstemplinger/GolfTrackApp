package app.golftrack.data.catalog

import kotlinx.serialization.Serializable

/**
 * Spielregeln einer Minigolfanlage, vom Betreiber im Portal
 * (operator.golftrack.app → „Spielregeln") gepflegt – Feld `gameRules` im
 * Platz-Feed, wie `web/src/lib/gameRules.ts` und `MinigolfGameRules` auf iOS.
 *
 * Höchstschläge (`maxStrokes`) und Par (`parValues`) kommen im Feed als
 * eigene Felder und stehen deshalb direkt am [MinigolfCourseEntry].
 *
 * Alles mit Vorgabe: Fehlt ein Feld (älterer Server), gilt die Vorgabe. Der
 * Gleichstand steht als Text, damit ein künftiger Wert den Feed nicht bricht.
 */
@Serializable
data class MinigolfGameRules(
    /** Gesperrte Bahnen (1-basiert) – die Zählkarte überspringt sie. */
    val closedLanes: List<Int> = emptyList(),
    /** Höchstens so viele Spieler pro Gruppe. `null` = wie bisher (8). */
    val maxPlayers: Int? = null,
    /** Gruppen dürfen an einer beliebigen Bahn beginnen und laufen im Kreis. */
    val startAnyLane: Boolean = false,
    /** "shared" = Platz teilen, "aces" = mehr Asse (Einer) liegt vorn. */
    val tieBreak: String = "shared",
    /** Hausregeln als kurzer Text – vor dem Start und während der Runde. */
    val houseRules: String = "",
    /** Spielzeit in Minuten (Zeitfenster). `null` = keine. */
    val playMinutes: Int? = null,
    val reward: Reward = Reward(),
) {
    /** Dankeschön fürs anonyme Teilen der Runde – an der Kasse gegen den Tagescode. */
    @Serializable
    data class Reward(val enabled: Boolean = false, val text: String = "")

    val acesBreakTies: Boolean get() = tieBreak == "aces"

    /** Höchstens so viele Namen in der Aufstellung – Regel der Anlage, sonst 8. */
    val playerLimit: Int get() = (maxPlayers ?: 8).coerceIn(1, 8)

    /** Das angekündigte Dankeschön – nur, wenn eingeschaltet und mit Text. */
    val rewardText: String? get() = reward.text.trim().takeIf { reward.enabled && it.isNotEmpty() }

    val houseRulesText: String get() = houseRules.trim()

    /** Offene Bahnen (0-basiert) – für die Wahl der Startbahn. */
    fun openLanes(holes: Int): List<Int> {
        val all = (0 until holes.coerceAtLeast(0)).toList()
        val closed = closedLanes.toSet()
        return all.filter { (it + 1) !in closed }.ifEmpty { all }
    }

    /**
     * Reihenfolge der Bahnen (0-basiert) für eine Runde: ab der Startbahn im
     * Kreis, gesperrte übersprungen. Ist alles gesperrt, bleibt die volle Runde.
     */
    fun laneOrder(holes: Int, startLane: Int = 0): List<Int> {
        if (holes <= 0) return emptyList()
        val start = if (startAnyLane) startLane.coerceIn(0, holes - 1) else 0
        val closed = closedLanes.map { it - 1 }.toSet()
        val all = (0 until holes).map { (start + it) % holes }
        return all.filter { it !in closed }.ifEmpty { all }
    }

    companion object {
        val NONE = MinigolfGameRules()

        /**
         * Platz je Spieler (0 = vorn). Weniger Schläge zuerst; bei Gleichstand
         * teilen sich beide den Platz – außer die Anlage wertet Asse.
         */
        fun places(scores: List<List<Int>>, acesBreakTies: Boolean): List<Int> {
            val totals = scores.map { it.sum() }
            val aces = scores.map { row -> row.count { it == 1 } }
            return totals.indices.map { p ->
                totals.indices.count { o ->
                    totals[o] < totals[p] || (acesBreakTies && totals[o] == totals[p] && aces[o] > aces[p])
                }
            }
        }

        /** Höchster Wert des Zählers – mit Hausregel Höchstschläge + 1, sonst 20. */
        fun counterMax(maxStrokes: Int?): Int =
            if (maxStrokes != null && maxStrokes > 0) minOf(maxStrokes + 1, 20) else 20
    }
}
