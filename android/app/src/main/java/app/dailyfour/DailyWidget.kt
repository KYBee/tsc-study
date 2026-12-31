package app.dailyfour

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.graphics.Typeface
import android.os.Bundle
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.RelativeSizeSpan
import android.text.style.StyleSpan
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.RemoteViews
import java.time.LocalDate
import java.time.ZoneId
import org.json.JSONObject

/** Asks the day's questions on the home screen. */
class DailyWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = render(context)

    override fun onAppWidgetOptionsChanged(
        context: Context,
        manager: AppWidgetManager,
        id: Int,
        options: Bundle,
    ) = render(context)

    override fun onReceive(context: Context, intent: Intent) {
        val store = Store(context)
        val date = LocalDate.now().toString()
        when (intent.action) {
            TAP -> {
                val id = intent.getStringExtra("id")
                val key = intent.getStringExtra("key")
                if (id != null && intent.getBooleanExtra("reveal", false)) {
                    store.reveal(id)
                    render(context, scroll = Scroll.START)
                    return
                }
                // A question of yesterday that is still on screen only makes room for today's.
                if (id != null && key != null && intent.getStringExtra("date") == date) {
                    store.answer(date, id, key)
                    // The meaning was seen before this tap, so the next word can follow at once.
                    val words = store.plan().words(date).map { it.getString("id") }
                    val at = words.indexOf(id)
                    if (at >= 0) store.show(date, Deck.WORDS, (at + 1) % words.size)
                }
                render(context, scroll = Scroll.START)
            }
            SHOW -> {
                val deck = if (intent.getBooleanExtra("words", false)) Deck.WORDS else Deck.QUESTIONS
                store.show(date, deck, intent.getIntExtra("index", 0))
                render(context, scroll = Scroll.START)
            }
            REFRESH -> render(context)
            else -> super.onReceive(context, intent)
        }
    }

    private enum class Scroll { KEEP, START }

    companion object {
        private const val LONG = 90

        /** The names that the page gives to the reason and to the solving steps. */
        private val REASONS = setOf("왜", "풀이")
        private const val TAP = "app.dailyfour.TAP"
        private const val SHOW = "app.dailyfour.SHOW"
        private const val REFRESH = "app.dailyfour.REFRESH"
        private const val FIXED = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

        fun render(context: Context) = render(context, Scroll.KEEP)

        private fun render(context: Context, scroll: Scroll) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, DailyWidget::class.java))
            if (ids.isEmpty()) return
            for (id in ids) {
                // In portrait the launcher gives the widget its largest height.
                val height = manager.getAppWidgetOptions(id)
                    .getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0)
                val size = when {
                    height == 0 || height >= 300 -> Size.FULL
                    height >= 210 -> Size.COMPACT
                    else -> Size.SMALL
                }
                manager.updateAppWidget(id, Builder(context, size).build(scroll))
            }
            refreshAtMidnight(context)
        }

        private fun open(context: Context, path: String) = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java)
                .setAction(Intent.ACTION_VIEW)
                .setData(Uri.parse(MainActivity.ORIGIN + path)),
            FIXED,
        )

        private fun show(context: Context, deck: Deck, index: Int) = PendingIntent.getBroadcast(
            context,
            // Every place needs its own number, or Android would reuse the same intent.
            1 + index * 2 + deck.ordinal,
            Intent(context, DailyWidget::class.java).setAction(SHOW)
                .putExtra("index", index).putExtra("words", deck == Deck.WORDS),
            FIXED,
        )

        private fun refreshAtMidnight(context: Context) {
            val midnight = LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault())
            context.getSystemService(AlarmManager::class.java).set(
                AlarmManager.RTC,
                midnight.toInstant().toEpochMilli() + 1000,
                PendingIntent.getBroadcast(
                    context,
                    0,
                    Intent(context, DailyWidget::class.java).setAction(REFRESH),
                    FIXED,
                ),
            )
        }

        private fun template(context: Context) = PendingIntent.getBroadcast(
            context,
            0,
            Intent(context, DailyWidget::class.java).setAction(TAP),
            // The list fills in which row was tapped.
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE,
        )
    }

    /** What fits: SMALL has no room for a list, so it only leads into the app. */
    private enum class Size { FULL, COMPACT, SMALL }

    private class Builder(private val context: Context, private val size: Size) {
        private val store = Store(context)
        private val date = LocalDate.now().toString()
        private val plan = store.plan()
        private val items = plan.items(date)
        private val deck = if (plan.words(date).isEmpty()) Deck.QUESTIONS else store.deck(date)
        private val cards = plan.deck(deck, date)
        private val index = store.shown(date, plan, deck)
        private val views = RemoteViews(context.packageName, R.layout.widget)
        private val rows =
            RemoteViews.RemoteCollectionItems.Builder().setHasStableIds(false).setViewTypeCount(5)
        private var count = 0
        private val hanzi = if (size == Size.FULL) 18f else 17f

        fun build(scroll: Scroll): RemoteViews {
            for (id in intArrayOf(R.id.previous, R.id.listen)) views.setViewVisibility(id, View.GONE)
            views.setOnClickPendingIntent(R.id.title, open(context, "/today"))
            views.setOnClickPendingIntent(R.id.tag, open(context, "/today"))
            tab(R.id.tab_questions, R.string.tab_questions, Deck.QUESTIONS)
            tab(R.id.tab_words, R.string.tab_words, Deck.WORDS)
            var lastRow = 0
            when {
                items.isEmpty() -> {
                    header(context.getString(R.string.widget_name), context.getString(R.string.open_once))
                    button(R.id.action, R.string.open_app, open(context, "/today"), filled = true)
                }
                deck == Deck.WORDS -> word(cards[index])
                else -> lastRow = question(cards[index])
            }
            views.setViewVisibility(R.id.list, if (size == Size.SMALL) View.INVISIBLE else View.VISIBLE)
            views.setRemoteAdapter(R.id.list, rows.build())
            views.setPendingIntentTemplate(R.id.list, template(context))
            // An answered question opens at its explanation, any other at the top.
            if (scroll == Scroll.START) {
                views.setScrollPosition(R.id.list, minOf(lastRow, count - 1))
            }
            return views
        }

        /** Leads to the place where the learner left the questions or the words. */
        private fun tab(id: Int, label: Int, target: Deck) {
            val all = plan.deck(target, date)
            if (all.isEmpty()) return
            val place = store.shown(date, plan, target)
            val text = context.getString(label, place + 1, all.size)
            val done = all.all { plan.answer(date, it.getString("id")) != null }
            val current = target == deck
            views.setViewVisibility(id, View.VISIBLE)
            views.setTextViewText(id, if (done) context.getString(R.string.tab_done, text) else text)
            views.setInt(id, "setBackgroundResource", if (current) R.drawable.chip_tab else 0)
            views.setColor(id, "setTextColor", if (current) R.color.text else R.color.muted)
            views.setOnClickPendingIntent(id, show(context, target, place))
        }

        private fun header(tag: String, prompt: String, slot: String = "") {
            val streak = plan.streak(date)
            views.setTextViewText(R.id.tag, tag)
            views.setTextViewText(R.id.prompt, prompt)
            views.setTextViewText(
                R.id.title,
                if (streak > 0 && size == Size.FULL) context.getString(R.string.title_streak, streak) else "",
            )
            // BCT is filled and TSC outlined, so the exam is never told by color alone.
            val bct = slot == "L" || slot == "R"
            views.setInt(
                R.id.tag,
                "setBackgroundResource",
                if (bct) R.drawable.chip_bct else if (slot.isEmpty()) 0 else R.drawable.chip_tsc,
            )
            views.setColor(
                R.id.tag,
                "setTextColor",
                if (bct) R.color.on_accent else if (slot.isEmpty()) R.color.text else R.color.accent,
            )
            val side = if (slot.isEmpty()) 0 else dp(8)
            views.setViewPadding(R.id.tag, side, dp(3), side, dp(3))
            val icon = when (slot) {
                "L" -> R.drawable.ic_listen
                "R" -> R.drawable.ic_read
                "T1" -> R.drawable.ic_reply
                "T2" -> R.drawable.ic_connect
                else -> 0
            }
            views.setTextViewCompoundDrawablesRelative(R.id.tag, icon, 0, 0, 0)
        }

        /** Returns the row to scroll into view, so that the result and the first notes show. */
        private fun question(item: JSONObject): Int {
            val id = item.getString("id")
            val answer = plan.answer(date, id)
            // The question stays above the list, so a long text is read with it in mind.
            header(item.optString("tag"), item.getString("prompt"), item.getString("slot"))
            val material = item.getJSONArray("material").strings()
            val options = item.getJSONArray("options").objects()
            val body = {
                material.forEach { text(it) }
                options.forEach { option(item, it, answer) }
            }
            // The list cannot scroll far by itself, so after a long text the result goes on top.
            val long = (material + options.map { it.getString("text") }).sumOf { it.length } > LONG
            val resultFirst = answer != null && long
            if (!resultFirst) body()
            // A right answer has one note less before the long ones, which would push the result out.
            val lastRow = if (answer == null || long) 0 else count + (if (answer.ok) 1 else 2)
            if (answer != null) {
                text(
                    if (answer.ok) context.getString(R.string.right)
                    else context.getString(R.string.wrong, item.getString("answer")),
                    if (answer.ok) R.color.right else R.color.wrong,
                )
                // What went wrong comes first, then the right answer.
                val why = item.getJSONArray("options").objects()
                    .firstOrNull { it.getString("key") == answer.picked }?.optString("why").orEmpty()
                // Unless it is the translation of a whole text: then the reason and the steps come before it.
                val (reason, others) = item.optJSONArray("notes").objects()
                    .partition { item.optBoolean("translated") && it.getString("name") in REASONS }
                reason.forEach { note(it.getString("name"), it.getString("text")) }
                if (!answer.ok && why.isNotEmpty()) note(context.getString(R.string.picked_note), why)
                others.forEach { note(it.getString("name"), it.getString("text")) }
            }
            if (resultFirst) body()
            if (size == Size.SMALL) {
                button(R.id.action, R.string.solve, open(context, "/today"), filled = true)
                return lastRow
            }
            val speech = item.getJSONArray("speech")
            if (speech.length() > 0) {
                // A listening question starts with the sound.
                val first = answer == null && item.getString("slot") == "L"
                button(R.id.listen, R.string.listen, listen(speech.toString()), filled = first)
            }
            move(filled = answer != null)
            return lastRow
        }

        /** The set has no end: after the last card comes the first, so one can always go on or back. */
        private fun move(filled: Boolean) {
            val size = cards.size
            button(R.id.previous, R.string.previous, show(context, deck, (index + size - 1) % size), filled = false)
            button(R.id.action, R.string.next, show(context, deck, (index + 1) % size), filled)
        }

        private fun word(word: JSONObject) {
            val id = word.getString("id")
            val answer = plan.answer(date, id)
            val open = answer != null || store.revealed(id)
            header(context.getString(R.string.word_tag), if (open) word.getString("ko") else context.getString(R.string.word_prompt))
            row(R.layout.row_word) {
                setTextViewText(R.id.word_zh, word.getString("zh"))
                setTextViewText(
                    R.id.word_detail,
                    if (open) word.getString("pinyin") else context.getString(R.string.word_tap),
                )
                if (!open) {
                    setOnClickFillInIntent(R.id.word, Intent().putExtra("id", id).putExtra("reveal", true))
                }
            }
            if (open && answer == null) {
                row(R.layout.row_know) {
                    for ((view, key) in listOf(R.id.forget to "forget", R.id.know to DailyPlan.KNOWN)) {
                        setOnClickFillInIntent(
                            view,
                            Intent().putExtra("id", id).putExtra("key", key).putExtra("date", date),
                        )
                    }
                }
            }
            if (answer != null) {
                text(
                    context.getString(if (answer.ok) R.string.word_known else R.string.word_forgotten),
                    if (answer.ok) R.color.right else R.color.wrong,
                )
            }
            if (open) note(context.getString(R.string.word_example), word.getString("example"))
            if (size == Size.SMALL) {
                button(R.id.action, R.string.solve, open(context, "/today"), filled = true)
                return
            }
            button(R.id.listen, R.string.listen, listen(word.getJSONArray("speech").toString()), filled = false)
            move(filled = answer != null)
        }

        /** `**` marks bold, and an empty line is drawn as a small gap. */
        private fun styled(value: String): CharSequence {
            val out = SpannableStringBuilder()
            value.split("**").forEachIndexed { at, part ->
                val start = out.length
                out.append(part)
                if (at % 2 == 1) {
                    out.setSpan(StyleSpan(Typeface.BOLD), start, out.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                }
            }
            var gap = out.indexOf("\n\n")
            while (gap >= 0) {
                out.setSpan(RelativeSizeSpan(0.25f), gap + 1, gap + 2, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                gap = out.indexOf("\n\n", gap + 2)
            }
            return out
        }

        private fun note(name: String, value: String) = row(R.layout.row_note) {
            setTextViewText(R.id.note_name, name)
            setTextViewText(R.id.note_text, styled(value))
        }

        private fun option(item: JSONObject, option: JSONObject, answer: DailyPlan.Answer?) {
            val key = option.getString("key")
            val right = answer != null && key == item.getString("answer")
            val picked = answer != null && !right && key == answer.picked
            row(R.layout.row_option) {
                val value = option.getString("text")
                val long = "\n" in value
                setTextViewText(R.id.option_text, styled("**$key.**  $value"))
                setTextViewTextSize(R.id.option_text, TypedValue.COMPLEX_UNIT_SP, hanzi)
                if (size != Size.FULL) setInt(R.id.option, "setMinimumHeight", dp(40))
                setInt(
                    R.id.option,
                    "setBackgroundResource",
                    if (right) R.drawable.option_right
                    else if (picked) R.drawable.option_wrong
                    else R.drawable.option,
                )
                if (long) {
                    setInt(R.id.option, "setGravity", Gravity.TOP)
                    setViewPadding(R.id.option, dp(14), dp(12), dp(14), dp(12))
                }
                setViewVisibility(R.id.mark, if (right || picked) View.VISIBLE else View.GONE)
                setTextViewText(
                    R.id.mark,
                    context.getString(if (right) R.string.mark_answer else R.string.mark_picked),
                )
                setColor(R.id.mark, "setTextColor", if (right) R.color.right else R.color.wrong)
                if (answer == null) {
                    setOnClickFillInIntent(
                        R.id.option,
                        Intent().putExtra("id", item.getString("id")).putExtra("key", key)
                            .putExtra("date", date),
                    )
                }
            }
        }

        private fun text(value: String, color: Int = R.color.text) = row(R.layout.row_text) {
            setTextViewText(R.id.text, styled(value))
            setColor(R.id.text, "setTextColor", color)
        }

        private fun row(layout: Int, fill: RemoteViews.() -> Unit) {
            rows.addItem(count++.toLong(), RemoteViews(context.packageName, layout).apply(fill))
        }

        private fun button(id: Int, label: Int, intent: PendingIntent, filled: Boolean) {
            views.setViewVisibility(id, View.VISIBLE)
            views.setTextViewText(id, context.getString(label))
            views.setInt(
                id,
                "setBackgroundResource",
                if (filled) R.drawable.action else R.drawable.action_quiet,
            )
            views.setColor(id, "setTextColor", if (filled) R.color.on_accent else R.color.text)
            views.setOnClickPendingIntent(id, intent)
        }

        private fun listen(lines: String) = PendingIntent.getForegroundService(
            context,
            0,
            Intent(context, SpeechService::class.java).putExtra(SpeechService.LINES, lines),
            FIXED,
        )

        private fun dp(value: Int) =
            (value * context.resources.displayMetrics.density).toInt()
    }
}
