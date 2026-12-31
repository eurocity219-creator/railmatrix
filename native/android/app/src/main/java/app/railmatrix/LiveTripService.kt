package app.railmatrix

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.graphics.drawable.IconCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Laufende Anzeige am Sperrbildschirm. Ab Android 16 als Live-Update mit Fortschrittsbalken und kleinem Zug,
 * davor als stille Dauer-Benachrichtigung mit normalem Balken.
 */
class LiveTripService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var loop: Job? = null
    private var track: String? = null
    private val manager by lazy { getSystemService(NotificationManager::class.java) }

    override fun onBind(intent: Intent?): IBinder? = null
    override fun onCreate() {
        super.onCreate()
        manager.createNotificationChannel(NotificationChannel("live", "Live trip", NotificationManager.IMPORTANCE_LOW))
        manager.createNotificationChannel(NotificationChannel("change", "Platform and time changes", NotificationManager.IMPORTANCE_HIGH))
    }
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        ServiceCompat.startForeground(this, 1, build(null), if (android.os.Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0)
        loop?.cancel()
        loop = scope.launch {
            var misses = 0
            while (true) {
                val trip = Trips.get(this@LiveTripService) ?: break
                val card = Trips.load(trip)
                if (card == null) { if (++misses > 40) break } else {
                    misses = 0
                    manager.notify(1, build(card))
                    alarm(card)
                    NextTripWidget.refresh(this@LiveTripService, card)
                    if (card.over) { Trips.set(this@LiveTripService, null); delay(5 * 60_000); break }
                }
                // Weit vor der Abfahrt reicht es selten, kurz davor jede halbe Minute
                delay(if (card != null && !card.onBoard && minutes(card.departure) > 60) 5 * 60_000L else 30_000L)
            }
            ServiceCompat.stopForeground(this@LiveTripService, ServiceCompat.STOP_FOREGROUND_REMOVE)
            stopSelf()
        }
        return START_STICKY
    }
    override fun onDestroy() { scope.cancel(); super.onDestroy() }

    private val open get() = PendingIntent.getActivity(this, 0, Intent(Intent.ACTION_VIEW, Uri.parse("railmatrix://live"), this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)

    private fun build(c: LiveCard?): Notification {
        val b = NotificationCompat.Builder(this, "live").setSmallIcon(R.drawable.ic_train).setOngoing(true).setOnlyAlertOnce(true).setContentIntent(open)
            .setColor(getColor(R.color.eu)).setCategory(NotificationCompat.CATEGORY_NAVIGATION).setVisibility(NotificationCompat.VISIBILITY_PUBLIC).setRequestPromotedOngoing(true)
        if (c == null) return b.setContentTitle("RailMatrix").setProgress(100, 0, true).build()
        val late = c.late?.takeIf { it >= 1 }?.let { " (+$it)" }.orEmpty()
        val platform = (if (c.onBoard) c.trackTo else c.track)?.let { ", platform $it" }.orEmpty()
        b.setContentTitle("${c.train} ${c.from} – ${c.to}")
        b.setContentText(when {
            c.phase == "cancelled" -> "Your train is cancelled"
            c.phase == "done" -> "You have arrived"
            c.onBoard -> "${span(minutes(c.arrival))} to go, ${c.kmDone} of ${c.km} km. Arrives ${clock(c.arrival, c.tzTo)}$late$platform"
            else -> "Leaves ${clock(c.departure, c.tzFrom)}$late$platform"
        })
        // Der kurze Text steht oben in der Statusleiste
        b.setShortCriticalText(if (c.onBoard) clock(c.arrival, c.tzTo) else c.track?.let { "Pl. $it" } ?: clock(c.departure, c.tzFrom))
        c.next?.takeIf { c.onBoard }?.let { b.setSubText("Next: $it") }
        b.setStyle(
            NotificationCompat.ProgressStyle().setStyledByProgress(true).setProgress((c.progress * 1000).toInt())
                .addProgressSegment(NotificationCompat.ProgressStyle.Segment(1000).setColor(getColor(R.color.signal)))
                .setProgressTrackerIcon(IconCompat.createWithResource(this, R.drawable.ic_train))
        )
        return b.build()
    }

    /** Ein neues Gleis darf nicht still durchlaufen */
    private fun alarm(c: LiveCard) {
        if (!c.onBoard && track != null && c.track != null && track != c.track) {
            manager.notify(2, NotificationCompat.Builder(this, "change").setSmallIcon(R.drawable.ic_train).setContentTitle("Platform changed: ${c.track}, not $track").setContentText("${c.train}, ${clock(c.departure, c.tzFrom)} to ${c.to}").setContentIntent(open).setAutoCancel(true).build())
        }
        track = c.track ?: track
    }
}
