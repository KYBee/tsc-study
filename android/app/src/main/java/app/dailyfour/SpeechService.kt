package app.dailyfour

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Handler
import android.os.Looper
import android.widget.Toast
import org.json.JSONArray

/** Reads a listening question aloud from the widget. A second tap stops it. */
class SpeechService : Service() {
    private var speaker: Speaker? = null
    private var last = ""
    private val main = Handler(Looper.getMainLooper())

    override fun onBind(intent: Intent?) = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(CHANNEL, getString(R.string.speech_channel), NotificationManager.IMPORTANCE_LOW),
        )
        startForeground(
            1,
            Notification.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_play)
                .setContentTitle(getString(R.string.speech_playing))
                .build(),
            ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK,
        )
        val lines = JSONArray(intent?.getStringExtra(LINES) ?: "[]").objects()
        if (speaker != null || lines.isEmpty()) {
            stopSelf()
            return START_NOT_STICKY
        }
        last = (lines.size - 1).toString()
        val rate = Store(this).rate()
        speaker = Speaker(this) { id, ok ->
            main.post {
                if (!ok) Toast.makeText(this, R.string.speech_missing, Toast.LENGTH_LONG).show()
                if (!ok || id == last) stopSelf()
            }
        }.also {
            lines.forEachIndexed { index, line ->
                it.speak(index.toString(), line.getString("text"), rate, pitchOf(line.getString("voice")))
            }
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        speaker?.close()
        super.onDestroy()
    }

    private fun pitchOf(voice: String) = when (voice) {
        "male" -> 0.6f
        "female" -> 1.1f
        else -> 0.9f
    }

    companion object {
        const val LINES = "lines"
        private const val CHANNEL = "speech"
    }
}
