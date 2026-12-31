package app.dailyfour

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DailyPlanTest {
    private fun item(slot: String, number: Int) =
        JSONObject().put("id", "$slot$number").put("slot", slot).put("answer", "A")

    private val pending = JSONArray()
    private val plan = DailyPlan(
        JSONObject()
            .put(
                "days",
                JSONArray((1..3).map { day ->
                    JSONObject().put("date", "2026-12-0$day")
                        .put("items", JSONArray(listOf(item("L", day), item("R", day))))
                        .put("words", JSONArray(listOf(JSONObject().put("id", "W$day"))))
                }),
            )
            .put("studied", JSONArray(listOf("2026-11-30"))),
        pending,
    )

    private fun ids(date: String) = plan.items(date).map { it.getString("id") }

    @Test
    fun missedQuestionLeavesTheNextDaysAlone() {
        assertTrue(plan.record("2026-12-01", "L1", "B", 5))
        assertEquals(listOf("L1", "R1"), ids("2026-12-01"))
        assertEquals(listOf("L2", "R2"), ids("2026-12-02"))
        assertEquals(listOf("L3", "R3"), ids("2026-12-03"))
        assertEquals(DailyPlan.Answer("B", false), plan.answer("2026-12-01", "L1"))
    }

    @Test
    fun onlyTheFirstAnswerCounts() {
        assertTrue(plan.record("2026-12-01", "R1", "A", 5))
        assertFalse(plan.record("2026-12-01", "R1", "B", 5))
        assertFalse(plan.record("2026-12-01", "unknown", "A", 5))
        assertEquals(1, pending.length())
        assertEquals(listOf("L2", "R2"), ids("2026-12-02"))
    }

    @Test
    fun wordsAreRecordedAsKnownOrNot() {
        assertTrue(plan.record("2026-12-01", "W1", DailyPlan.KNOWN, 5))
        assertTrue(plan.record("2026-12-02", "W2", "forget", 5))
        assertFalse(plan.record("2026-12-01", "W2", DailyPlan.KNOWN, 5))
        assertEquals(true, plan.answer("2026-12-01", "W1")?.ok)
        assertEquals(false, plan.answer("2026-12-02", "W2")?.ok)
    }

    @Test
    fun widgetAnswersExtendTheStreak() {
        assertEquals(1, plan.streak("2026-12-01"))
        plan.record("2026-12-01", "L1", "A", 5)
        assertEquals(2, plan.streak("2026-12-01"))
        // One missed day is forgiven, two are not.
        assertEquals(2, plan.streak("2026-12-03"))
        assertEquals(0, plan.streak("2026-12-04"))
    }
}
