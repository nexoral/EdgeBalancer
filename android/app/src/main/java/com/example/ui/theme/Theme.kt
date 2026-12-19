package com.example.ui.theme

import android.app.Activity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat

private val EdgeShapes =
  Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(20.dp),
    extraLarge = RoundedCornerShape(28.dp),
  )

private fun EdgeColors.toMaterialColorScheme() =
  if (isDark) {
    darkColorScheme(
      primary = accentBlue,
      onPrimary = Color.White,
      primaryContainer = accentBlue.copy(alpha = 0.18f),
      onPrimaryContainer = accentBlue,
      secondary = violet,
      onSecondary = Color.White,
      secondaryContainer = violet.copy(alpha = 0.18f),
      onSecondaryContainer = violet,
      tertiary = green,
      onTertiary = Color.Black,
      background = background,
      onBackground = textPrimary,
      surface = surface1,
      onSurface = textPrimary,
      surfaceVariant = surface2,
      onSurfaceVariant = textSecondary,
      surfaceContainerLowest = background,
      surfaceContainerLow = surface1,
      surfaceContainer = surface2,
      surfaceContainerHigh = surface3,
      surfaceContainerHighest = surface3,
      outline = border,
      outlineVariant = border,
      error = red,
      onError = Color.White,
      errorContainer = red.copy(alpha = 0.18f),
      onErrorContainer = red,
    )
  } else {
    lightColorScheme(
      primary = accentBlue,
      onPrimary = Color.White,
      primaryContainer = accentBlue.copy(alpha = 0.12f),
      onPrimaryContainer = accentBlue,
      secondary = violet,
      onSecondary = Color.White,
      secondaryContainer = violet.copy(alpha = 0.12f),
      onSecondaryContainer = violet,
      tertiary = green,
      onTertiary = Color.White,
      background = background,
      onBackground = textPrimary,
      surface = surface1,
      onSurface = textPrimary,
      surfaceVariant = surface2,
      onSurfaceVariant = textSecondary,
      surfaceContainerLowest = background,
      surfaceContainerLow = surface1,
      surfaceContainer = surface2,
      surfaceContainerHigh = surface3,
      surfaceContainerHighest = surface3,
      outline = border,
      outlineVariant = border,
      error = red,
      onError = Color.White,
      errorContainer = red.copy(alpha = 0.12f),
      onErrorContainer = red,
    )
  }

object EdgeTheme {
  val colors: EdgeColors
    @Composable
    @ReadOnlyComposable
    get() = LocalEdgeColors.current
}

@Composable
fun EdgeBalancerTheme(
  darkTheme: Boolean = false,
  content: @Composable () -> Unit,
) {
  val edgeColors = if (darkTheme) DarkEdgeColors else LightEdgeColors
  val view = LocalView.current
  if (!view.isInEditMode) {
    SideEffect {
      val window = (view.context as? Activity)?.window
      if (window != null) {
        WindowCompat.getInsetsController(window, view).apply {
          isAppearanceLightStatusBars = !darkTheme
          isAppearanceLightNavigationBars = !darkTheme
        }
      }
    }
  }

  CompositionLocalProvider(LocalEdgeColors provides edgeColors) {
    MaterialTheme(
      colorScheme = edgeColors.toMaterialColorScheme(),
      typography = EdgeTypography,
      shapes = EdgeShapes,
      content = content,
    )
  }
}
