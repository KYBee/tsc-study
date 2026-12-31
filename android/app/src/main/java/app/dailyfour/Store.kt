package app.dailyfour

import android.content.Context
import android.util.AtomicFile
import java.io.File
import java.io.FileNotFoundException
import java.io.IOException
import java.time.LocalDate
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

enum class Deck { QUESTIONS, WORDS }

fun DailyPlan.deck(deck: Deck, date: String) = if (deck == Deck.WORDS) words(date) else items(date)

/** Files shared by the page and the widget, which run in one process. */
class Store(private val context: Context) {
    private val planFile = AtomicFile(File(context.filesDir, "plan.json"))
    private val pendingFile = AtomicFile(File(context.filesDir, "pending.json"))
    private val view = context.getSharedPreferences("widget", Context.MODE_PRIVATE)

    fun plan() = synchronized(LOCK) { DailyPlan(readPlan(), readPending()) }

    fun rate() = synchronized(LOCK) { readPlan().optDouble("rate", 1.0).toFloat() }

    fun savePlan(text: String) = synchronized(LOCK) {
        write(planFile, JSONObject(text).toString())
        // Questions answered in the app are passed over; one answered here keeps its explanation.
        val today = LocalDate.now().toString()
        val plan = plan()
        for (deck in Deck.entries) {
            val cards = plan.deck(deck, today)
            val id = cards.getOrNull(shown(today, plan, deck))?.getString("id") ?: continue
            val open = cards.any { plan.answer(today, it.getString("id")) == null }
            if (open && id != view.getString("answered${deck.name}", "") && plan.answer(today, id) != null) {
                show(today, deck, firstOpen(today, plan, deck), switch = false)
            }
        }
    }

    fun readRecord(key: String): String = synchronized(LOCK) {
        val file = recordFile(key)
        try {
            file.readFully().decodeToString()
        } catch (_: FileNotFoundException) {
            ""
        }
    }

    fun writeRecord(key: String, text: String): Boolean = synchronized(LOCK) {
        try {
            write(recordFile(key), text)
            true
        } catch (_: IOException) {
            false
        }
    }

    private fun recordFile(key: String) =
        AtomicFile(File(context.filesDir, "record-${key.replace(Regex("[^A-Za-z0-9-]"), "_")}.json"))

    fun answer(date: String, id: String, picked: String) = synchronized(LOCK) {
        val plan = readPlan()
        val pending = readPending()
        val seconds = ((System.currentTimeMillis() - view.getLong("since", 0)) / 1000).coerceIn(0, 300)
        if (DailyPlan(plan, pending).record(date, id, picked, seconds.toInt())) {
            write(pendingFile, pending.toString())
            val deck = if (id in DailyPlan(plan, pending).words(date).map { it.getString("id") }) Deck.WORDS
            else Deck.QUESTIONS
            view.edit().putString("answered${deck.name}", id).commit()
        }
    }

    fun takeAnswers(): String = synchronized(LOCK) {
        val today = LocalDate.now().toString()
        val plan = DailyPlan(readPlan(), readPending())
        val ids = plan.items(today).map { it.getString("id") }
        val words = plan.words(today).map { it.getString("id") }
        val set = if (ids.isEmpty()) JSONObject.NULL
        else JSONObject().put("date", today).put("ids", JSONArray(ids)).put("words", JSONArray(words))
        JSONObject().put("answers", readPending()).put("set", set).toString()
    }

    fun ackAnswers(count: Int) = synchronized(LOCK) {
        if (count <= 0) return@synchronized
        write(pendingFile, JSONArray(readPending().objects().drop(count)).toString())
    }

    /** Questions or words. A new day starts with the questions. */
    fun deck(date: String): Deck =
        if (view.getString("date", "") == date && view.getBoolean("words", false)) Deck.WORDS else Deck.QUESTIONS

    /** The place in a deck: where the learner left it, or else the first without an answer. */
    fun shown(date: String, plan: DailyPlan, deck: Deck): Int {
        val size = plan.deck(deck, date).size
        val place = if (view.getString("date", "") == date) view.getInt(deck.name, -1) else -1
        if (place >= 0) return place.coerceIn(0, maxOf(0, size - 1))
        // Kept from the first look on. Otherwise an answer would move the first open card,
        // and its explanation would never be seen.
        return firstOpen(date, plan, deck).also { if (size > 0) show(date, deck, it, switch = false) }
    }

    fun revealed(id: String) = view.getString("revealed", "") == id

    fun reveal(id: String) {
        view.edit().putString("revealed", id).commit()
    }

    fun show(date: String, deck: Deck, index: Int, switch: Boolean = true) {
        val edit = view.edit()
        if (view.getString("date", "") != date) {
            edit.clear().putString("date", date).putLong("since", System.currentTimeMillis())
        }
        edit.putInt(deck.name, index)
        if (switch) {
            edit.putBoolean("words", deck == Deck.WORDS).putString("revealed", "")
                .putLong("since", System.currentTimeMillis())
        }
        edit.commit()
    }

    private fun firstOpen(date: String, plan: DailyPlan, deck: Deck): Int =
        plan.deck(deck, date).indexOfFirst { plan.answer(date, it.getString("id")) == null }.coerceAtLeast(0)

    private fun readPlan() = parse(planFile) { JSONObject(it) } ?: JSONObject()
    private fun readPending() = parse(pendingFile) { JSONArray(it) } ?: JSONArray()

    private fun <T> parse(file: AtomicFile, read: (String) -> T): T? = try {
        if (file.baseFile.exists()) read(file.readFully().decodeToString()) else null
    } catch (_: JSONException) {
        null
    }

    private fun write(file: AtomicFile, text: String) {
        val stream = file.startWrite()
        stream.write(text.encodeToByteArray())
        file.finishWrite(stream)
    }

    private companion object {
        val LOCK = Any()
    }
}
