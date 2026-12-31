package app.railmatrix

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.LinearProgressIndicator
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.updateAll
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider

private val EU = Color(0xFF003399)
private val SIGNAL = Color(0xFFFFCC00)
private val NIGHT = Color(0xFF0B1B4D)

class NextTripReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget = NextTripWidget() }

/** Kleine Bordkarte für den Startbildschirm */
class NextTripWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val card = latest ?: Trips.get(context)?.let { Trips.load(it) }
        provideContent { Card(context, card) }
    }

    @Composable
    private fun Card(context: Context, c: LiveCard?) {
        val white = TextStyle(color = ColorProvider(Color.White), fontSize = 14.sp)
        val big = TextStyle(color = ColorProvider(Color.White), fontSize = 26.sp, fontWeight = FontWeight.Bold)
        Column(GlanceModifier.fillMaxSize().background(EU).cornerRadius(20.dp).padding(14.dp).clickable(actionStartActivity(Intent(Intent.ACTION_VIEW, Uri.parse("railmatrix://live"), context, MainActivity::class.java)))) {
            if (c == null) { Text("Follow a train in RailMatrix", style = white); return@Column }
            Row(GlanceModifier.fillMaxWidth()) {
                Text(c.train, style = white.copy(fontWeight = FontWeight.Bold))
                Spacer(GlanceModifier.defaultWeight())
                Text(c.late?.takeIf { it >= 1 }?.let { "+$it min" } ?: if (c.live) "On time" else "Timetable", style = white)
            }
            Row(GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Column { Text(c.from, style = white, maxLines = 1); Text(clock(c.departure, c.tzFrom), style = big) }
                Spacer(GlanceModifier.defaultWeight())
                Text((if (c.onBoard) c.trackTo else c.track) ?: "?", style = TextStyle(color = ColorProvider(NIGHT), fontSize = 24.sp, fontWeight = FontWeight.Bold), modifier = GlanceModifier.background(SIGNAL).cornerRadius(8.dp).padding(horizontal = 12.dp, vertical = 6.dp))
                Spacer(GlanceModifier.defaultWeight())
                Column(horizontalAlignment = Alignment.End) { Text(c.to, style = white, maxLines = 1); Text(clock(c.arrival, c.tzTo), style = big) }
            }
            Spacer(GlanceModifier.height(8.dp))
            LinearProgressIndicator(progress = c.progress.toFloat(), modifier = GlanceModifier.fillMaxWidth(), color = ColorProvider(SIGNAL), backgroundColor = ColorProvider(Color(0x55FFFFFF)))
        }
    }

    companion object {
        private var latest: LiveCard? = null
        suspend fun refresh(context: Context, card: LiveCard) { latest = card; NextTripWidget().updateAll(context) }
    }
}
