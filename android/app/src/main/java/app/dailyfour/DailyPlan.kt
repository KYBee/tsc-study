package app.dailyfour

import java.time.LocalDate
import org.json.JSONArray
import org.json.JSONObject

/**
 * The question sets that the page prepared, plus the answers given in the widget since then.
 * The page owns the study record; this class only keeps the widget going until the page
 * is opened again.
 */
class DailyPlan(private val plan: JSONObject, private val pending: JSONArray) {
    data class Answer(val picked: String, val ok: Boolean)

    fun items(date: String): List<JSONObject> =
        day(date)?.getJSONArray("items")?.objects().orEmpty()

    fun words(date: String): List<JSONObject> = day(date)?.optJSONArray("words").objects()

    private fun ids(date: String) = (items(date) + words(date)).map { it.getString("id") }

    fun answer(date: String, id: String): Answer? {
        val entry = (plan.optJSONArray("answers").objects() + pending.objects())
            .firstOrNull { it.getString("date") == date && it.getString("id") == id } ?: return null
        val picked = entry.getString("picked")
        val right = items(date).firstOrNull { it.getString("id") == id }?.getString("answer") ?: KNOWN
        return Answer(picked, picked == right)
    }

    /** Records an answer once. The page moves a missed question to the mistake note. */
    fun record(date: String, id: String, picked: String, seconds: Int): Boolean {
        if (id !in ids(date)) return false
        if (answer(date, id) != null) return false
        pending.put(
            JSONObject().put("id", id).put("picked", picked).put("date", date).put("seconds", seconds),
        )
        return true
    }

    /** Same rule as the page: one missed day is forgiven after six study days. */
    fun streak(today: String): Int {
        val studied = (0 until (plan.optJSONArray("studied")?.length() ?: 0))
            .map { plan.getJSONArray("studied").getString(it) }
            .toSet() + pending.objects().map { it.getString("date") }
        fun on(date: LocalDate) = date.toString() in studied
        var date = LocalDate.parse(today)
        if (!on(date)) date = date.minusDays(1)
        var count = 0
        var sinceRest = Int.MAX_VALUE
        while (true) {
            if (on(date)) {
                count += 1
                if (sinceRest < Int.MAX_VALUE) sinceRest += 1
            } else if (sinceRest >= 6 && on(date.minusDays(1))) {
                sinceRest = 0
            } else {
                return count
            }
            date = date.minusDays(1)
        }
    }

    private fun day(date: String) =
        plan.optJSONArray("days").objects().firstOrNull { it.getString("date") == date }

    companion object {
        /** The answer for a word that the learner knew. */
        const val KNOWN = "know"
    }
}

fun JSONArray?.objects(): List<JSONObject> =
    if (this == null) emptyList() else (0 until length()).map(::getJSONObject)

fun JSONArray?.strings(): List<String> =
    if (this == null) emptyList() else (0 until length()).map(::getString)
