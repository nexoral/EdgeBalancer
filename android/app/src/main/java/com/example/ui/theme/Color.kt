package com.example.ui.theme

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

@Immutable
data class EdgeColors(
  val isDark: Boolean,
  val background: Color,
  val surface1: Color,
  val surface2: Color,
  val surface3: Color,
  val border: Color,
  val textPrimary: Color,
  val textSecondary: Color,
  val textTertiary: Color,
  val accentBlue: Color,
  val accentBlueDim: Color,
  val green: Color,
  val orange: Color,
  val red: Color,
  val violet: Color,
)

val LightEdgeColors =
  EdgeColors(
    isDark = false,
    background = Color(0xFFFFFFFF),
    surface1 = Color(0xFFFBFBFD),
    surface2 = Color(0xFFF5F5F7),
    surface3 = Color(0xFFE8E8ED),
    border = Color(0x14000000), // rgba(0,0,0,0.08)
    textPrimary = Color(0xFF1D1D1F),
    textSecondary = Color(0xFF515154),
    textTertiary = Color(0xFF86868B),
    accentBlue = Color(0xFF0071E3),
    accentBlueDim = Color(0x140071E3),
    green = Color(0xFF34C759),
    orange = Color(0xFFFF9500),
    red = Color(0xFFFF3B30),
    violet = Color(0xFFAF52DE),
  )

val DarkEdgeColors =
  EdgeColors(
    isDark = true,
    background = Color(0xFF000000),
    surface1 = Color(0xFF121214),
    surface2 = Color(0xFF1C1C1E),
    surface3 = Color(0xFF2C2C2E),
    border = Color(0x17FFFFFF), // rgba(255,255,255,0.09)
    textPrimary = Color(0xFFF5F5F7),
    textSecondary = Color(0xFFA1A1A6),
    textTertiary = Color(0xFF6E6E73),
    accentBlue = Color(0xFF2997FF),
    accentBlueDim = Color(0x1F2997FF),
    green = Color(0xFF30D158),
    orange = Color(0xFFFF9F0A),
    red = Color(0xFFFF453A),
    violet = Color(0xFFBF5AF2),
  )

val LocalEdgeColors = staticCompositionLocalOf { LightEdgeColors }
