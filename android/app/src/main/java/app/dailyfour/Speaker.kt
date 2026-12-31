package app.dailyfour

import android.content.Context
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale

/** Mandarin speech. Tries the phone's own engine first and Google's engine after that. */
class Speaker(private val context: Context, private val onDone: (id: String, ok: Boolean) -> Unit) {
    private var engine: TextToSpeech? = null
    private var ready: Boolean? = null
    private val waiting = mutableListOf<() -> Unit>()

    val available get() = synchronized(this) { ready == true }

    init {
        open(null)
    }

    private fun open(name: String?) {
        var created: TextToSpeech? = null
        created = TextToSpeech(context, { status ->
            val speech = created
            val ok = status == TextToSpeech.SUCCESS && speech != null &&
                speech.setLanguage(Locale.CHINA) >= TextToSpeech.LANG_AVAILABLE
            if (!ok && name == null) {
                speech?.shutdown()
                open(GOOGLE)
            } else {
                speech?.setOnUtteranceProgressListener(listener)
                finish(speech, ok)
            }
        }, name)
    }

    private fun finish(speech: TextToSpeech?, ok: Boolean) {
        val tasks = synchronized(this) {
            engine = speech
            ready = ok
            waiting.toList().also { waiting.clear() }
        }
        tasks.forEach { it() }
    }

    fun speak(id: String, text: String, rate: Float, pitch: Float) {
        val task = {
            val speech = engine
            if (ready != true || speech == null) {
                onDone(id, false)
            } else {
                speech.setSpeechRate(rate)
                speech.setPitch(pitch)
                if (speech.speak(text, TextToSpeech.QUEUE_ADD, null, id) != TextToSpeech.SUCCESS) {
                    onDone(id, false)
                }
            }
        }
        val now = synchronized(this) { if (ready == null) waiting.add(task).let { false } else true }
        if (now) task()
    }

    fun stop() {
        synchronized(this) { waiting.clear() }
        engine?.stop()
    }

    fun close() {
        stop()
        engine?.shutdown()
    }

    private val listener = object : UtteranceProgressListener() {
        override fun onStart(id: String) = Unit
        override fun onDone(id: String) = onDone(id, true)

        @Deprecated("Deprecated in Java")
        override fun onError(id: String) = onDone(id, false)
    }

    private companion object {
        const val GOOGLE = "com.google.android.tts"
    }
}
