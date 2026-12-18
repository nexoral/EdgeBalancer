package com.example.ui.screens.overview

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.ui.components.*
import com.example.ui.theme.EdgeMonoStyles
import com.example.ui.theme.EdgeTheme
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun OverviewScreen(
  onNavigateToBalancers: () -> Unit,
  onNavigateToGateways: () -> Unit,
  onNavigateToAi: () -> Unit,
  onCreateLoadBalancer: () -> Unit,
  onCreateGateway: () -> Unit,
  viewModel: OverviewViewModel = hiltViewModel(),
) {
  val colors = EdgeTheme.colors
  val state by viewModel.uiState.collectAsStateWithLifecycle()
  val user by viewModel.user.collectAsStateWithLifecycle()

  PullToRefreshBox(
    isRefreshing = state.isRefreshing,
    onRefresh = viewModel::refresh,
    modifier = Modifier.fillMaxSize(),
  ) {
    LazyColumn(
      modifier = Modifier.fillMaxSize(),
      contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp),
      verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
      // Greeting & Connection Status Header
      item {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Column(modifier = Modifier.weight(1f)) {
            val firstName = user?.name?.split(" ")?.firstOrNull() ?: "Operator"
            Text(
              text = "Hello, $firstName",
              style = MaterialTheme.typography.headlineLarge,
              color = colors.textPrimary,
            )
            Spacer(modifier = Modifier.height(4.dp))
            Row(
              verticalAlignment = Alignment.CenterVertically,
              horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
              val cfConnected = user?.hasCloudflareCredentials == true || user?.cloudflareOAuthConnected == true
              PulsingStatusDot(
                status = if (cfConnected) PulseStatus.HEALTHY else PulseStatus.PAUSED,
                size = 8.dp,
                label = if (cfConnected) "Cloudflare Connected" else "Cloudflare Pending",
              )
              if (user?.hasProAccess == true) {
                ProUpgradeBadge()
              } else {
                StrategyOrFeatureBadge(
                  text = (user?.plan ?: "free").uppercase(),
                  color = colors.textSecondary,
                )
              }
            }
          }
        }
      }

      if (state.isLoading) {
        items(3) {
          ShimmerSkeletonCard(height = 118.dp)
        }
      } else {
        // KPI 2x2 Grid
        item {
          val activeLbs = state.loadBalancers.count { it.isActive }
          val activeGateways = state.gateways.count { it.isActive }

          Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
              KpiMetricCard(
                title = "Load Balancers",
                value = state.loadBalancers.size,
                subtitle = "$activeLbs active",
                icon = Icons.Rounded.Hub,
                accentColor = colors.accentBlue,
                onClick = onNavigateToBalancers,
                modifier = Modifier.weight(1f),
              )
              KpiMetricCard(
                title = "API Gateways",
                value = state.gateways.size,
                subtitle = "$activeGateways active",
                icon = Icons.Rounded.Security,
                accentColor = colors.violet,
                onClick = onNavigateToGateways,
                modifier = Modifier.weight(1f),
              )
            }
            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
              KpiMetricCard(
                title = "24h Requests",
                value = state.totalRequests24h.toInt().coerceAtLeast(0),
                subtitle = "${state.totalErrors24h} errors",
                icon = Icons.Rounded.QueryStats,
                accentColor = colors.green,
                onClick = onNavigateToBalancers,
                modifier = Modifier.weight(1f),
              )
              StaticEdgeCard(
                modifier = Modifier.weight(1f),
                containerColor = colors.surface1,
              ) {
                Row(
                  modifier = Modifier.fillMaxWidth(),
                  horizontalArrangement = Arrangement.SpaceBetween,
                  verticalAlignment = Alignment.CenterVertically,
                ) {
                  Text("Error Rate", style = MaterialTheme.typography.labelMedium, color = colors.textSecondary)
                  Icon(
                    Icons.Rounded.Speed,
                    contentDescription = null,
                    tint = if (state.errorRate24h > 2.0) colors.red else colors.green,
                    modifier = Modifier.size(18.dp),
                  )
                }
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                  text = String.format(Locale.US, "%.2f%%", state.errorRate24h),
                  style = MaterialTheme.typography.headlineMedium,
                  color = colors.textPrimary,
                )
                Text(
                  text = "Last 24 hours",
                  style = MaterialTheme.typography.bodySmall,
                  color = colors.textTertiary,
                )
              }
            }
          }
        }

        // 24h Traffic Telemetry Card
        item {
          StaticEdgeCard(containerColor = colors.surface1) {
            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.SpaceBetween,
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Column {
                Text("Edge Traffic (24h)", style = MaterialTheme.typography.titleMedium, color = colors.textPrimary)
                Text(
                  "${formatCompactNumber(state.totalRequests24h)} requests across all workers",
                  style = MaterialTheme.typography.bodySmall,
                  color = colors.textSecondary,
                )
              }
              MonospacePill(text = "24H", icon = Icons.Rounded.Bolt, contentColor = colors.accentBlue)
            }
            Spacer(modifier = Modifier.height(14.dp))
            MiniTelemetryBarChart(
              requests = state.totalRequests24h,
              errors = state.totalErrors24h,
            )
          }
        }

        // Quick Actions
        item {
          SectionHeader(title = "Quick Deploy")
          Spacer(modifier = Modifier.height(8.dp))
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
          ) {
            QuickActionButton(
              label = "New Balancer",
              icon = Icons.Rounded.AddCircleOutline,
              accent = colors.accentBlue,
              onClick = onCreateLoadBalancer,
              modifier = Modifier.weight(1f).testTag("overview_create_lb_button"),
            )
            QuickActionButton(
              label = "New Gateway",
              icon = Icons.Rounded.AddModerator,
              accent = colors.violet,
              onClick = onCreateGateway,
              modifier = Modifier.weight(1f).testTag("overview_create_gw_button"),
            )
            QuickActionButton(
              label = "AI Agent",
              icon = Icons.Rounded.AutoAwesome,
              accent = colors.green,
              onClick = onNavigateToAi,
              modifier = Modifier.weight(1f).testTag("overview_open_ai_button"),
            )
          }
        }

        // Recent Sessions
        item {
          SectionHeader(
            title = "Recent Deployments",
            actionText = "All Balancers",
            onAction = onNavigateToBalancers,
          )
        }

        if (state.recentSessions.isEmpty()) {
          item {
            EmptyStatePanel(
              icon = Icons.Rounded.RocketLaunch,
              title = "No deployments yet",
              subtitle = "Deploy your first Cloudflare Worker Load Balancer or API Gateway in under a minute.",
              actionLabel = "Create Load Balancer",
              onAction = onCreateLoadBalancer,
            )
          }
        } else {
          itemsIndexed(state.recentSessions, key = { idx, s -> s.id.ifBlank { "session_$idx" } }) { idx, session ->
            AnimatedVisibility(
              visible = true,
              enter = fadeIn() + slideInVertically(initialOffsetY = { (idx + 1) * 16 }),
            ) {
              StaticEdgeCard(containerColor = colors.surface1) {
                Row(
                  modifier = Modifier.fillMaxWidth(),
                  horizontalArrangement = Arrangement.SpaceBetween,
                  verticalAlignment = Alignment.CenterVertically,
                ) {
                  Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                      text = session.displayTitle,
                      style = MaterialTheme.typography.titleSmall,
                      color = colors.textPrimary,
                    )
                    val domainText = session.fullDomain ?: session.domain ?: session.scriptName ?: session.id
                    Text(
                      text = domainText,
                      style = EdgeMonoStyles.code,
                      color = colors.textSecondary,
                    )
                  }
                  Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                  ) {
                    StrategyOrFeatureBadge(
                      text = session.displayKind,
                      color = colors.accentBlue,
                    )
                    PulsingStatusDot(
                      status = if (session.active) PulseStatus.HEALTHY else PulseStatus.PAUSED,
                      size = 8.dp,
                    )
                  }
                }
              }
            }
          }
        }
      }

      item { Spacer(modifier = Modifier.height(72.dp)) }
    }
  }
}

@Composable
private fun KpiMetricCard(
  title: String,
  value: Int,
  subtitle: String,
  icon: ImageVector,
  accentColor: Color,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val colors = EdgeTheme.colors
  EdgeCard(
    onClick = onClick,
    modifier = modifier,
    containerColor = colors.surface1,
  ) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Text(title, style = MaterialTheme.typography.labelMedium, color = colors.textSecondary)
      Icon(icon, contentDescription = null, tint = accentColor, modifier = Modifier.size(18.dp))
    }
    Spacer(modifier = Modifier.height(8.dp))
    AnimatedCounterText(targetValue = value, color = colors.textPrimary)
    Text(subtitle, style = MaterialTheme.typography.bodySmall, color = colors.textTertiary)
  }
}

@Composable
private fun QuickActionButton(
  label: String,
  icon: ImageVector,
  accent: Color,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val colors = EdgeTheme.colors
  EdgeCard(
    onClick = onClick,
    modifier = modifier,
    containerColor = colors.surface1,
    contentPadding = PaddingValues(12.dp),
  ) {
    Column(
      horizontalAlignment = Alignment.CenterHorizontally,
      modifier = Modifier.fillMaxWidth(),
      verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      Surface(
        shape = RoundedCornerShape(12.dp),
        color = accent.copy(alpha = 0.14f),
        modifier = Modifier.size(38.dp),
      ) {
        Box(contentAlignment = Alignment.Center) {
          Icon(icon, contentDescription = null, tint = accent, modifier = Modifier.size(20.dp))
        }
      }
      Text(
        text = label,
        style = MaterialTheme.typography.labelMedium,
        color = colors.textPrimary,
        maxLines = 1,
      )
    }
  }
}
