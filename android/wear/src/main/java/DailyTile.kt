package org.justathoughtblog.epochlex.wear

import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.ColorBuilders.argb
import androidx.wear.protolayout.DimensionBuilders.dp
import androidx.wear.protolayout.DimensionBuilders.sp
import androidx.wear.protolayout.LayoutElementBuilders as L
import androidx.wear.protolayout.ModifiersBuilders as M
import androidx.wear.protolayout.ResourceBuilders
import androidx.wear.protolayout.TimelineBuilders
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.TileService
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import com.google.common.util.concurrent.MoreExecutors
import java.time.LocalDate
import java.util.concurrent.Executors

class DailyTile : TileService() {
    private val worker = MoreExecutors.listeningDecorator(Executors.newSingleThreadExecutor())

    override fun onDestroy() {
        worker.shutdown()
        super.onDestroy()
    }

    override fun onTileResourcesRequest(requestParams: RequestBuilders.ResourcesRequest):
        ListenableFuture<ResourceBuilders.Resources> = Futures.immediateFuture(
            ResourceBuilders.Resources.Builder().setVersion("1").build())

    override fun onTileRequest(requestParams: RequestBuilders.TileRequest):
        ListenableFuture<TileBuilders.Tile> = worker.submit<TileBuilders.Tile> {
        val book = Books.load(applicationContext)
        val today = LocalDate.now(book.zone)
        val timeline = TimelineBuilders.Timeline.Builder()
        for (offset in 0L..2L) {
            val date = today.plusDays(offset)
            val entry = book.daily(date) ?: continue
            val interval = TimelineBuilders.TimeInterval.Builder()
                .setStartMillis(date.atStartOfDay(book.zone).toInstant().toEpochMilli())
                .setEndMillis(date.plusDays(1).atStartOfDay(book.zone).toInstant().toEpochMilli())
                .build()
            timeline.addTimelineEntry(TimelineBuilders.TimelineEntry.Builder()
                .setValidity(interval).setLayout(layout(entry)).build())
        }
        TileBuilders.Tile.Builder().setResourcesVersion("1")
            .setFreshnessIntervalMillis(12 * 60 * 60 * 1000L)
            .setTileTimeline(timeline.build()).build()
    }

    private fun layout(entry: Entry): L.Layout {
        val activity = ActionBuilders.AndroidActivity.Builder()
            .setPackageName(packageName).setClassName(WatchActivity::class.java.name)
            .addKeyToExtraMapping("entry", ActionBuilders.AndroidStringExtra.Builder()
                .setValue(entry.slug).build()).build()
        val tap = M.Clickable.Builder().setId(entry.slug).setOnClick(
            ActionBuilders.LaunchAction.Builder().setAndroidActivity(activity).build()).build()
        fun text(value: String, size: Float, color: Long) = L.Text.Builder()
            .setText(value).setMaxLines(3)
            .setFontStyle(L.FontStyle.Builder().setSize(sp(size))
                .setColor(argb(color.toInt())).build()).build()
        val title = if (entry.term.length <= 28) entry.term else
            entry.aliases.firstOrNull { it.length <= 16 } ?: entry.term
        val button = L.Box.Builder().setWidth(dp(100f)).setHeight(dp(48f))
            .setModifiers(M.Modifiers.Builder().setBackground(M.Background.Builder()
                .setCorner(M.Corner.Builder().setRadius(dp(24f)).build())
                .setColor(argb(0xFFB7D6AF.toInt())).build()).build())
            .addContent(text("Define", 15f, 0xFF0F1D2D)).build()
        val column = L.Column.Builder().setWidth(dp(136f))
            .setModifiers(M.Modifiers.Builder().setClickable(tap)
                .setSemantics(M.Semantics.Builder().setContentDescription("Define " + entry.term).build()).build())
            .addContent(text("EpochLex", 12f, 0xFF98CED2))
            .addContent(text("Word of the Day", 13f, 0xFFB7D6AF))
            .addContent(text(title, if (title.length > 16) 15f else 20f, 0xFFFFFFFF))
            .addContent(L.Spacer.Builder().setHeight(dp(4f)).build())
            .addContent(button).build()
        return L.Layout.Builder().setRoot(column).build()
    }
}
