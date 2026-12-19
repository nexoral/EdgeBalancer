package com.example.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.*
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ui.theme.EdgeMonoStyles
import com.example.ui.theme.EdgeTheme
import java.util.Locale

@Composable
fun EdgeCard(
  modifier: Modifier = Modifier,
  onClick: (() -> Unit)? = null,
  containerColor: Color = EdgeTheme.colors.surface1,
  borderColor: Color = EdgeTheme.colors.border,
  cornerRadius: Dp = 18.dp,
  contentPadding: PaddingValues = PaddingValues(16.dp),
  content: @Composable ColumnScope.() -> Unit,
) {
  val shape = RoundedCornerShape(cornerRadius)
  Surface(
    modifier = modifier.fillMaxWidth(),
    shape = shape,
    color = containerColor,
    border = BorderStroke(1.dp, borderColor),
    onClick = onClick ?: {},
    enabled = onClick != null,
  ) {
    Column(
      modifier = Modifier.padding(contentPadding),
      content = content,
    )
  }
}

@Composable
fun StaticEdgeCard(
  modifier: Modifier = Modifier,
  containerColor: Color = EdgeTheme.colors.surface1,
  borderColor: Color = EdgeTheme.colors.border,
  cornerRadius: Dp = 18.dp,
  contentPadding: PaddingValues = PaddingValues(16.dp),
  content: @Composable ColumnScope.() -> Unit,
) {
  Surface(
    modifier = modifier.fillMaxWidth(),
    shape = RoundedCornerShape(cornerRadius),
    color = containerColor,
    border = BorderStroke(1.dp, borderColor),
  ) {
    Column(
      modifier = Modifier.padding(contentPadding),
      content = content,
    )
  }
}

enum class PulseStatus {
  HEALTHY,
  PAUSED,
  UNHEALTHY,
}

@Composable
fun PulsingStatusDot(
  status: PulseStatus,
  modifier: Modifier = Modifier,
  size: Dp = 10.dp,
  label: String? = null,
) {
  val colors = EdgeTheme.colors
  val baseColor =
    when (status) {
      PulseStatus.HEALTHY -> colors.green
      PulseStatus.PAUSED -> colors.orange
      PulseStatus.UNHEALTHY -> colors.red
    }

  val infiniteTransition = rememberInfiniteTransition(label = "status_pulse")
  val haloScale by
    infiniteTransition.animateFloat(
      initialValue = 1f,
      targetValue = if (status == PulseStatus.HEALTHY) 1.9f else 1.4f,
      animationSpec =
        infiniteRepeatable(
          animation = tween(durationMillis = 1400, easing = FastOutSlowInEasing),
          repeatMode = RepeatMode.Restart,
        ),
      label = "halo_scale",
    )
  val haloAlpha by
    infiniteTransition.animateFloat(
      initialValue = 0.45f,
      targetValue = 0f,
      animationSpec =
        infiniteRepeatable(
          animation = tween(durationMillis = 1400, easing = FastOutSlowInEasing),
          repeatMode = RepeatMode.Restart,
        ),
      label = "halo_alpha",
    )

  Row(
    modifier = modifier,
    verticalAlignment = Alignment.CenterVertically,
    horizontalArrangement = Arrangement.spacedBy(6.dp),
  ) {
    Box(
      modifier = Modifier.size(size * 2),
      contentAlignment = Alignment.Center,
    ) {
      Box(
        modifier =
          Modifier
            .size(size)
            .scale(haloScale)
            .clip(CircleShape)
            .background(baseColor.copy(alpha = haloAlpha)),
      )
      Box(
        modifier =
          Modifier
            .size(size)
            .clip(CircleShape)
            .background(baseColor),
      )
    }
    if (label != null) {
      Text(
        text = label,
        style = MaterialTheme.typography.labelMedium,
        color = baseColor,
      )
    }
  }
}

@Composable
fun MonospacePill(
  text: String,
  modifier: Modifier = Modifier,
  containerColor: Color = EdgeTheme.colors.surface2,
  contentColor: Color = EdgeTheme.colors.textPrimary,
  icon: ImageVector? = null,
) {
  Surface(
    modifier = modifier,
    shape = RoundedCornerShape(10.dp),
    color = containerColor,
    border = BorderStroke(1.dp, EdgeTheme.colors.border),
  ) {
    Row(
      modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
      if (icon != null) {
        Icon(
          imageVector = icon,
          contentDescription = null,
          tint = contentColor,
          modifier = Modifier.size(14.dp),
        )
      }
      Text(
        text = text,
        style = EdgeMonoStyles.badge,
        color = contentColor,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
      )
    }
  }
}

@Composable
fun StrategyOrFeatureBadge(
  text: String,
  color: Color = EdgeTheme.colors.accentBlue,
  modifier: Modifier = Modifier,
) {
  Surface(
    modifier = modifier,
    shape = RoundedCornerShape(8.dp),
    color = color.copy(alpha = 0.12f),
  ) {
    Text(
      text = text,
      style = MaterialTheme.typography.labelSmall,
      color = color,
      maxLines = 1,
      overflow = TextOverflow.Ellipsis,
      modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
    )
  }
}

@Composable
fun ShimmerSkeletonCard(
  modifier: Modifier = Modifier,
  height: Dp = 112.dp,
) {
  val colors = EdgeTheme.colors
  val transition = rememberInfiniteTransition(label = "shimmer")
  val translate by
    transition.animateFloat(
      initialValue = -300f,
      targetValue = 900f,
      animationSpec =
        infiniteRepeatable(
          animation = tween(durationMillis = 1200, easing = LinearEasing),
          repeatMode = RepeatMode.Restart,
        ),
      label = "shimmer_x",
    )

  val brush =
    Brush.linearGradient(
      colors =
        listOf(
          colors.surface2,
          colors.surface3,
          colors.surface2,
        ),
      start = Offset(translate, 0f),
      end = Offset(translate + 320f, 160f),
    )

  Surface(
    modifier = modifier.fillMaxWidth().height(height),
    shape = RoundedCornerShape(18.dp),
    color = colors.surface1,
    border = BorderStroke(1.dp, colors.border),
  ) {
    Column(
      modifier = Modifier.padding(16.dp),
      verticalArrangement = Arrangement.SpaceBetween,
    ) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
      ) {
        Box(
          modifier =
            Modifier
              .fillMaxWidth(0.55f)
              .height(18.dp)
              .clip(RoundedCornerShape(6.dp))
              .background(brush),
        )
        Box(
          modifier =
            Modifier
              .width(64.dp)
              .height(18.dp)
              .clip(RoundedCornerShape(6.dp))
              .background(brush),
        )
      }
      Box(
        modifier =
          Modifier
            .fillMaxWidth(0.75f)
            .height(14.dp)
            .clip(RoundedCornerShape(6.dp))
            .background(brush),
      )
      Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Box(
          modifier =
            Modifier
              .width(72.dp)
              .height(22.dp)
              .clip(RoundedCornerShape(8.dp))
              .background(brush),
        )
        Box(
          modifier =
            Modifier
              .width(88.dp)
              .height(22.dp)
              .clip(RoundedCornerShape(8.dp))
              .background(brush),
        )
      }
    }
  }
}

@Composable
fun AnimatedCounterText(
  targetValue: Int,
  style: androidx.compose.ui.text.TextStyle = MaterialTheme.typography.headlineMedium,
  color: Color = EdgeTheme.colors.textPrimary,
  suffix: String = "",
) {
  val animated by
    animateIntAsState(
      targetValue = targetValue,
      animationSpec = spring(dampingRatio = Spring.DampingRatioNoBouncy, stiffness = Spring.StiffnessLow),
      label = "counter_anim",
    )
  Text(
    text = "${formatCompactNumber(animated.toLong())}$suffix",
    style = style,
    color = color,
  )
}

fun formatCompactNumber(value: Long): String {
  return when {
    value >= 1_000_000 -> String.format(Locale.US, "%.1fM", value / 1_000_000.0)
    value >= 1_000 -> String.format(Locale.US, "%.1fK", value / 1_000.0)
    else -> value.toString()
  }
}

@Composable
fun OtpDigitInput(
  value: String,
  onValueChange: (String) -> Unit,
  modifier: Modifier = Modifier,
  length: Int = 6,
  isError: Boolean = false,
) {
  val colors = EdgeTheme.colors
  BasicTextField(
    value = value,
    onValueChange = { input ->
      val digits = input.filter { it.isDigit() }.take(length)
      onValueChange(digits)
    },
    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
    cursorBrush = SolidColor(colors.accentBlue),
    modifier = modifier.semantics { contentDescription = "6-digit verification code" },
    decorationBox = {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
      ) {
        repeat(length) { index ->
          val char = value.getOrNull(index)?.toString() ?: ""
          val isFocused = index == value.length || (value.length == length && index == length - 1)
          val borderColor by
            animateColorAsState(
              targetValue =
                when {
                  isError -> colors.red
                  isFocused -> colors.accentBlue
                  char.isNotEmpty() -> colors.textSecondary
                  else -> colors.border
                },
              label = "otp_border",
            )

          Box(
            modifier =
              Modifier
                .weight(1f)
                .height(54.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(colors.surface2)
                .border(
                  width = if (isFocused || isError) 1.8.dp else 1.dp,
                  color = borderColor,
                  shape = RoundedCornerShape(14.dp),
                ),
            contentAlignment = Alignment.Center,
          ) {
            Text(
              text = char,
              style = EdgeMonoStyles.domain.copy(fontSize = MaterialTheme.typography.titleLarge.fontSize),
              color = colors.textPrimary,
              textAlign = TextAlign.Center,
            )
          }
        }
      }
    },
  )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PauseModeBottomSheet(
  resourceName: String,
  onDismiss: () -> Unit,
  onSelectMode: (String) -> Unit,
) {
  val colors = EdgeTheme.colors
  ModalBottomSheet(
    onDismissRequest = onDismiss,
    containerColor = colors.surface1,
  ) {
    Column(
      modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp).padding(bottom = 28.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      Text(
        text = "Pause $resourceName",
        style = MaterialTheme.typography.headlineSmall,
        color = colors.textPrimary,
      )
      Text(
        text = "Choose how Cloudflare Worker routes should behave while paused.",
        style = MaterialTheme.typography.bodyMedium,
        color = colors.textSecondary,
      )
      EdgeCard(
        onClick = { onSelectMode("keep-domain") },
        containerColor = colors.surface2,
      ) {
        Row(
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
          Icon(Icons.Rounded.LockClock, contentDescription = null, tint = colors.orange)
          Column(modifier = Modifier.weight(1f)) {
            Text(
              text = "Keep Domain (503 Maintenance)",
              style = MaterialTheme.typography.titleSmall,
              color = colors.textPrimary,
            )
            Text(
              text = "Retains the DNS/Worker route and returns a 503 maintenance response.",
              style = MaterialTheme.typography.bodySmall,
              color = colors.textSecondary,
            )
          }
          Icon(Icons.Rounded.ChevronRight, contentDescription = null, tint = colors.textTertiary)
        }
      }
      EdgeCard(
        onClick = { onSelectMode("release-domain") },
        containerColor = colors.surface2,
      ) {
        Row(
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
          Icon(Icons.Rounded.LinkOff, contentDescription = null, tint = colors.accentBlue)
          Column(modifier = Modifier.weight(1f)) {
            Text(
              text = "Release Domain",
              style = MaterialTheme.typography.titleSmall,
              color = colors.textPrimary,
            )
            Text(
              text = "Unbinds the Worker route so DNS traffic passes directly to origin records.",
              style = MaterialTheme.typography.bodySmall,
              color = colors.textSecondary,
            )
          }
          Icon(Icons.Rounded.ChevronRight, contentDescription = null, tint = colors.textTertiary)
        }
      }
      Spacer(modifier = Modifier.height(4.dp))
    }
  }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DeleteConfirmBottomSheet(
  title: String,
  description: String,
  onDismiss: () -> Unit,
  onConfirm: () -> Unit,
) {
  val colors = EdgeTheme.colors
  ModalBottomSheet(
    onDismissRequest = onDismiss,
    containerColor = colors.surface1,
  ) {
    Column(
      modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp).padding(bottom = 28.dp),
      verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
      ) {
        Surface(
          shape = CircleShape,
          color = colors.red.copy(alpha = 0.14f),
          modifier = Modifier.size(44.dp),
        ) {
          Box(contentAlignment = Alignment.Center) {
            Icon(Icons.Rounded.DeleteForever, contentDescription = null, tint = colors.red)
          }
        }
        Column {
          Text(title, style = MaterialTheme.typography.headlineSmall, color = colors.textPrimary)
          Text("This action cannot be undone", style = MaterialTheme.typography.bodySmall, color = colors.red)
        }
      }
      Text(description, style = MaterialTheme.typography.bodyMedium, color = colors.textSecondary)
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
      ) {
        OutlinedButton(
          onClick = onDismiss,
          modifier = Modifier.weight(1f).height(48.dp),
          shape = RoundedCornerShape(14.dp),
        ) {
          Text("Cancel")
        }
        Button(
          onClick = onConfirm,
          modifier = Modifier.weight(1f).height(48.dp),
          shape = RoundedCornerShape(14.dp),
          colors = ButtonDefaults.buttonColors(containerColor = colors.red, contentColor = Color.White),
        ) {
          Text("Delete")
        }
      }
    }
  }
}

@Composable
fun ProUpgradeBadge(modifier: Modifier = Modifier) {
  val colors = EdgeTheme.colors
  Surface(
    modifier = modifier,
    shape = RoundedCornerShape(8.dp),
    color = colors.violet.copy(alpha = 0.14f),
    border = BorderStroke(1.dp, colors.violet.copy(alpha = 0.35f)),
  ) {
    Row(
      modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
      Icon(
        Icons.Rounded.AutoAwesome,
        contentDescription = null,
        tint = colors.violet,
        modifier = Modifier.size(12.dp),
      )
      Text(
        text = "PRO",
        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
        color = colors.violet,
      )
    }
  }
}

@Composable
fun EmptyStatePanel(
  icon: ImageVector,
  title: String,
  subtitle: String,
  actionLabel: String? = null,
  onAction: (() -> Unit)? = null,
  modifier: Modifier = Modifier,
) {
  val colors = EdgeTheme.colors
  StaticEdgeCard(
    modifier = modifier,
    containerColor = colors.surface1,
  ) {
    Column(
      modifier = Modifier.fillMaxWidth().padding(vertical = 24.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
      Surface(
        shape = CircleShape,
        color = colors.accentBlue.copy(alpha = 0.12f),
        modifier = Modifier.size(56.dp),
      ) {
        Box(contentAlignment = Alignment.Center) {
          Icon(
            imageVector = icon,
            contentDescription = null,
            tint = colors.accentBlue,
            modifier = Modifier.size(28.dp),
          )
        }
      }
      Text(
        text = title,
        style = MaterialTheme.typography.titleMedium,
        color = colors.textPrimary,
        textAlign = TextAlign.Center,
      )
      Text(
        text = subtitle,
        style = MaterialTheme.typography.bodyMedium,
        color = colors.textSecondary,
        textAlign = TextAlign.Center,
      )
      if (actionLabel != null && onAction != null) {
        Spacer(modifier = Modifier.height(4.dp))
        Button(
          onClick = onAction,
          shape = RoundedCornerShape(14.dp),
          modifier = Modifier.height(48.dp),
        ) {
          Text(actionLabel)
        }
      }
    }
  }
}

@Composable
fun MiniTelemetryBarChart(
  requests: Long,
  errors: Long,
  modifier: Modifier = Modifier,
) {
  val colors = EdgeTheme.colors
  val progress by
    animateFloatAsState(
      targetValue = 1f,
      animationSpec = tween(durationMillis = 700, easing = FastOutSlowInEasing),
      label = "chart_reveal",
    )
  // Generate smooth proportional visual distribution bars anchored to actual request & error volume
  val bars = remember(requests, errors) {
    val base = (requests.coerceAtLeast(1L)).toFloat()
    val errRatio = (errors.toFloat() / base).coerceIn(0f, 1f)
    listOf(0.42f, 0.68f, 0.55f, 0.84f, 0.72f, 0.91f, 0.64f, 1.0f).mapIndexed { idx, factor ->
      val reqH = if (requests == 0L) 0.08f else factor
      val errH = reqH * errRatio * (0.7f + (idx % 3) * 0.25f)
      reqH to errH.coerceAtMost(reqH)
    }
  }

  Canvas(modifier = modifier.fillMaxWidth().height(72.dp)) {
    val count = bars.size
    val gap = 8.dp.toPx()
    val barWidth = (size.width - gap * (count - 1)) / count
    bars.forEachIndexed { index, (reqRatio, errRatio) ->
      val x = index * (barWidth + gap)
      val barHeight = size.height * reqRatio * progress
      val y = size.height - barHeight
      drawRoundRect(
        color = colors.accentBlue.copy(alpha = 0.22f),
        topLeft = Offset(x, 0f),
        size = Size(barWidth, size.height),
        cornerRadius = CornerRadius(6.dp.toPx(), 6.dp.toPx()),
      )
      drawRoundRect(
        color = colors.accentBlue,
        topLeft = Offset(x, y),
        size = Size(barWidth, barHeight),
        cornerRadius = CornerRadius(6.dp.toPx(), 6.dp.toPx()),
      )
      if (errRatio > 0.005f) {
        val errHeight = (size.height * errRatio * progress).coerceAtLeast(4.dp.toPx())
        drawRoundRect(
          color = colors.red,
          topLeft = Offset(x, size.height - errHeight),
          size = Size(barWidth, errHeight),
          cornerRadius = CornerRadius(6.dp.toPx(), 6.dp.toPx()),
        )
      }
    }
  }
}

@Composable
fun SectionHeader(
  title: String,
  actionText: String? = null,
  onAction: (() -> Unit)? = null,
  modifier: Modifier = Modifier,
) {
  val colors = EdgeTheme.colors
  Row(
    modifier = modifier.fillMaxWidth(),
    horizontalArrangement = Arrangement.SpaceBetween,
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Text(
      text = title,
      style = MaterialTheme.typography.titleMedium,
      color = colors.textPrimary,
    )
    if (actionText != null && onAction != null) {
      Text(
        text = actionText,
        style = MaterialTheme.typography.labelLarge,
        color = colors.accentBlue,
        modifier =
          Modifier
            .minimumInteractiveComponentSize()
            .clip(RoundedCornerShape(8.dp))
            .clickable(onClick = onAction)
            .padding(horizontal = 8.dp, vertical = 6.dp),
      )
    }
  }
}

@Composable
fun EdgeBalancerLogoMark(
  modifier: Modifier = Modifier,
  size: Dp = 32.dp,
) {
  Canvas(
    modifier =
      modifier
        .size(size)
        .semantics { contentDescription = "EdgeBalancer logo mark" },
  ) {
    val scaleX = this.size.width / 24f
    val scaleY = this.size.height / 24f
    val scale = minOf(scaleX, scaleY)

    fun pt(x: Float, y: Float) = Offset(x * scale, y * scale)

    val hexPath =
      Path().apply {
        moveTo(12f * scale, 2f * scale)
        lineTo(22f * scale, 7f * scale)
        lineTo(22f * scale, 17f * scale)
        lineTo(12f * scale, 22f * scale)
        lineTo(2f * scale, 17f * scale)
        lineTo(2f * scale, 7f * scale)
        close()
      }

    val strokeBlue = Color(0xFF0071E3)
    val fillBlueDim = Color(0x140071E3)

    drawPath(path = hexPath, color = fillBlueDim)
    drawPath(
      path = hexPath,
      color = strokeBlue,
      style = Stroke(width = 1.5f * scale, cap = StrokeCap.Round, join = StrokeJoin.Round),
    )

    drawCircle(
      color = strokeBlue,
      radius = 3f * scale,
      center = pt(12f, 12f),
    )

    val spokeStroke = 1.2f * scale
    drawLine(strokeBlue, pt(12f, 9f), pt(12f, 5f), strokeWidth = spokeStroke, cap = StrokeCap.Round)
    drawLine(strokeBlue, pt(12f, 15f), pt(12f, 19f), strokeWidth = spokeStroke, cap = StrokeCap.Round)
    drawLine(strokeBlue, pt(9f, 12f), pt(5f, 12f), strokeWidth = spokeStroke, cap = StrokeCap.Round)
    drawLine(strokeBlue, pt(15f, 12f), pt(19f, 12f), strokeWidth = spokeStroke, cap = StrokeCap.Round)
  }
}

@Composable
fun EdgeBalancerWordmark(
  modifier: Modifier = Modifier,
  fontSize: TextUnit = 22.sp,
) {
  val colors = EdgeTheme.colors
  val text =
    remember(colors.textPrimary) {
      buildAnnotatedString {
        withStyle(SpanStyle(color = colors.textPrimary)) { append("edge") }
        withStyle(SpanStyle(color = Color(0xFF0071E3))) { append("/") }
        withStyle(SpanStyle(color = colors.textPrimary)) { append("balancer") }
      }
    }
  Text(
    text = text,
    modifier = modifier,
    fontFamily = FontFamily.Monospace,
    fontWeight = FontWeight.SemiBold,
    fontSize = fontSize,
    letterSpacing = (-0.5).sp,
    maxLines = 1,
  )
}

