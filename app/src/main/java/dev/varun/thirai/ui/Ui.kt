package dev.varun.thirai.ui

import android.content.Context
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Tiny view toolkit.
 *
 * Thirai's UI is built in code rather than XML layouts because every screen is
 * dynamic (poster grids, download rows, filter chips) and a code-built UI keeps
 * the APK small, has no view-binding boilerplate, and is trivial to unit test.
 */
object Ui {

    const val BG = 0xFF120F1A.toInt()
    const val SURFACE = 0xFF1E1930.toInt()
    const val SURFACE_HIGH = 0xFF2A2340.toInt()
    const val ACCENT = 0xFFF2B632.toInt()
    const val ACCENT_DEEP = 0xFF7A1F2B.toInt()
    const val ON_BG = 0xFFF6EFE3.toInt()
    const val ON_BG_MUTED = 0xFFA79FB8.toInt()
    const val DANGER = 0xFFE2574C.toInt()
    const val OK = 0xFF5DBB8A.toInt()

    fun dp(context: Context, value: Int): Int =
        (value * context.resources.displayMetrics.density).toInt()

    fun radius(context: Context, dp: Int): Float = dp(context, dp).toFloat()

    fun rounded(
        color: Int,
        cornerDp: Int,
        context: Context,
        strokeColor: Int? = null,
        strokeDp: Int = 1,
    ): GradientDrawable = GradientDrawable().apply {
        setColor(color)
        cornerRadius = radius(context, cornerDp)
        if (strokeColor != null) setStroke(dp(context, strokeDp), strokeColor)
    }

    fun text(
        context: Context,
        value: CharSequence,
        sizeSp: Float,
        color: Int = ON_BG,
        bold: Boolean = false,
    ): TextView = TextView(context).apply {
        text = value
        setTextColor(color)
        textSize = sizeSp
        if (bold) setTypeface(typeface, android.graphics.Typeface.BOLD)
        setLineSpacing(dp(context, 2).toFloat(), 1f)
    }

    fun column(context: Context): LinearLayout = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
    }

    fun row(context: Context): LinearLayout = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
    }

    fun spacer(context: Context, heightDp: Int): View = View(context).apply {
        layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            dp(context, heightDp),
        )
    }

    fun weightSpacer(context: Context): View = View(context).apply {
        layoutParams = LinearLayout.LayoutParams(0, 0, 1f)
    }

    fun matchWidth(context: Context, heightDp: Int = ViewGroup.LayoutParams.WRAP_CONTENT): LinearLayout.LayoutParams =
        LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, heightDp).also {
            it.bottomMargin = dp(context, 8)
        }

    /** A pill-shaped filter chip. */
    fun chip(
        context: Context,
        label: String,
        selected: Boolean,
        onTap: () -> Unit,
    ): TextView = TextView(context).apply {
        text = label
        textSize = 13f
        setPadding(dp(context, 14), dp(context, 8), dp(context, 14), dp(context, 8))
        setTextColor(if (selected) BG else ON_BG_MUTED)
        background = rounded(
            if (selected) ACCENT else SURFACE,
            40,
            context,
            strokeColor = if (selected) ACCENT else SURFACE_HIGH,
        )
        isClickable = true
        setOnClickListener { onTap() }
        layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
        ).also { it.marginEnd = dp(context, 8) }
    }

    /** Re-styles a chip in place without recreating it (quality picker). */
    fun setChipSelected(chip: TextView, selected: Boolean) {
        val context = chip.context
        chip.setTextColor(if (selected) BG else ON_BG_MUTED)
        chip.background = rounded(
            if (selected) ACCENT else SURFACE,
            40,
            context,
            strokeColor = if (selected) ACCENT else SURFACE_HIGH,
        )
    }

    /** A filled action button. */
    fun button(
        context: Context,
        label: String,
        filled: Boolean = true,
        color: Int = ACCENT,
        onTap: () -> Unit,
    ): TextView = TextView(context).apply {
        text = label
        textSize = 14f
        gravity = Gravity.CENTER
        setPadding(dp(context, 18), dp(context, 11), dp(context, 18), dp(context, 11))
        setTextColor(if (filled) BG else color)
        background = rounded(
            if (filled) color else Color.TRANSPARENT,
            30,
            context,
            strokeColor = if (filled) null else color,
        )
        isClickable = true
        setOnClickListener { onTap() }
    }

    fun tinyLabel(context: Context, value: CharSequence, color: Int = ON_BG_MUTED): TextView =
        text(context, value, 11f, color).apply {
            letterSpacing = 0.08f
        }
}
