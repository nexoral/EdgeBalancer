package com.example.ui.screens.loadbalancers

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.model.AnalyticsMetrics
import com.example.data.model.LoadBalancer
import com.example.data.model.OriginIpInfo
import com.example.ui.components.*
import com.example.ui.theme.EdgeMonoStyles
import com.example.ui.theme.EdgeTheme
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LoadBalancersScreen(
  openCreateTrigger: Boolean = false,
  onConsumeCreateTrigger: () -> Unit = {},
  viewModel: LoadBalancersViewModel = hiltViewModel(),
) {
  val colors = EdgeTheme.colors
  val haptic = LocalHapticFeedback.current
  val state by viewModel.uiState.collectAsStateWithLifecycle()
  val user by viewModel.user.collectAsStateWithLifecycle()

  var showWizard by remember { mutableStateOf(false) }
  var editingBalancer by remember { mutableStateOf<LoadBalancer?>(null) }
  var pauseTarget by remember { mutableStateOf<LoadBalancer?>(null) }
  var deleteTarget by remember { mutableStateOf<LoadBalancer?>(null) }

  LaunchedEffect(openCreateTrigger) {
    if (openCreateTrigger) {
      editingBalancer = null
      showWizard = true
      onConsumeCreateTrigger()
    }
  }

  val snackbarHostState = remember { SnackbarHostState() }
  LaunchedEffect(state.actionMessage, state.errorMessage) {
    val msg = state.actionMessage ?: state.errorMessage
    if (msg != null) {
      snackbarHostState.showSnackbar(msg)
      viewModel.clearMessages()
    }
  }

  Scaffold(
    containerColor = Color.Transparent,
    snackbarHost = { SnackbarHost(snackbarHostState) },
    floatingActionButton = {
      ExtendedFloatingActionButton(
        onClick = {
          editingBalancer = null
          viewModel.clearHostnameValidation()
          showWizard = true
        },
        containerColor = colors.accentBlue,
        contentColor = Color.White,
        icon = { Icon(Icons.Rounded.Add, contentDescription = null) },
        text = { Text("New Balancer") },
        modifier = Modifier.testTag("create_lb_fab"),
      )
    },
  ) { innerPadding ->
    PullToRefreshBox(
      isRefreshing = state.isRefreshing,
      onRefresh = viewModel::refresh,
      modifier = Modifier.fillMaxSize().padding(innerPadding),
    ) {
      LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
      ) {
        item {
          Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(
              text = "Load Balancers",
              style = MaterialTheme.typography.headlineLarge,
              color = colors.textPrimary,
            )

            OutlinedTextField(
              value = state.searchQuery,
              onValueChange = viewModel::updateSearch,
              placeholder = { Text("Search name or domain...") },
              leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
              trailingIcon = {
                if (state.searchQuery.isNotEmpty()) {
                  IconButton(onClick = { viewModel.updateSearch("") }) {
                    Icon(Icons.Rounded.Clear, contentDescription = "Clear search")
                  }
                }
              },
              singleLine = true,
              shape = RoundedCornerShape(14.dp),
              modifier = Modifier.fillMaxWidth().testTag("lb_search_input"),
            )

            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
              val filters = listOf("all" to "All", "active" to "Active", "paused" to "Paused")
              items(filters.size) { index ->
                val (key, label) = filters[index]
                FilterChip(
                  selected = state.statusFilter == key,
                  onClick = { viewModel.updateStatusFilter(key) },
                  label = { Text(label) },
                )
              }
            }
          }
        }

        if (state.isLoading) {
          items(4) { ShimmerSkeletonCard(height = 132.dp) }
        } else if (state.items.isEmpty()) {
          item {
            EmptyStatePanel(
              icon = Icons.Rounded.Hub,
              title = "No Load Balancers found",
              subtitle = "Create a Cloudflare Worker Load Balancer with health checks, geo-steering, and path routing.",
              actionLabel = "Deploy Load Balancer",
              onAction = {
                editingBalancer = null
                showWizard = true
              },
            )
          }
        } else {
          itemsIndexed(state.items, key = { _, lb -> lb.id }) { index, lb ->
            val metrics = state.analyticsMap[lb.id]
            AnimatedVisibility(
              visible = true,
              enter = fadeIn() + slideInVertically(initialOffsetY = { (index + 1) * 14 }),
            ) {
              LoadBalancerCard(
                balancer = lb,
                metrics = metrics,
                onClick = { viewModel.openDetail(lb) },
                modifier = Modifier.animateItem(),
              )
            }
          }
        }

        item { Spacer(modifier = Modifier.height(80.dp)) }
      }
    }
  }

  state.selectedBalancer?.let { selected ->
    LoadBalancerDetailSheet(
      balancer = selected,
      metrics = state.selectedAnalytics,
      period = state.selectedAnalyticsPeriod,
      originIpInfo = state.originIpInfo,
      isBusy = state.isDetailBusy,
      isPro = user?.hasProAccess == true,
      onDismiss = viewModel::closeDetail,
      onSelectPeriod = { period -> viewModel.loadDetailAnalytics(selected.id, period) },
      onRestartOriginProbe = { idx ->
        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
        viewModel.restartOriginProbe(selected.id, idx)
      },
      onResolveOriginIp = { url -> viewModel.resolveOriginIp(selected.id, url) },
      onPause = { pauseTarget = selected },
      onResume = {
        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
        viewModel.resumeBalancer(selected.id)
      },
      onEdit = {
        editingBalancer = selected
        viewModel.closeDetail()
        viewModel.clearHostnameValidation()
        showWizard = true
      },
      onDelete = { deleteTarget = selected },
    )
  }

  pauseTarget?.let { target ->
    PauseModeBottomSheet(
      resourceName = target.name,
      onDismiss = { pauseTarget = null },
      onSelectMode = { mode ->
        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
        viewModel.pauseBalancer(target.id, mode)
        pauseTarget = null
      },
    )
  }

  deleteTarget?.let { target ->
    DeleteConfirmBottomSheet(
      title = "Delete ${target.name}?",
      description = "This removes the Cloudflare Worker script and DNS routes for ${target.displayDomain}.",
      onDismiss = { deleteTarget = null },
      onConfirm = {
        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
        viewModel.deleteBalancer(target.id)
        deleteTarget = null
      },
    )
  }

  if (showWizard) {
    LoadBalancerWizardSheet(
      editing = editingBalancer,
      zones = state.zones,
      isPro = user?.hasProAccess == true,
      isValidatingHostname = state.isValidatingHostname,
      hostnameValidation = state.hostnameValidation,
      isDeploying = state.isDeploying,
      onValidateHostname = { domain, sub, zoneId ->
        viewModel.validateHostname(domain, sub, zoneId, editingBalancer?.id)
      },
      onDeploy = { request ->
        viewModel.deployBalancer(editingBalancer?.id, request) {
          haptic.performHapticFeedback(HapticFeedbackType.LongPress)
          showWizard = false
          editingBalancer = null
        }
      },
      onCancelDeployment = viewModel::cancelDeployment,
      onDismiss = {
        showWizard = false
        editingBalancer = null
      },
    )
  }
}

@Composable
private fun LoadBalancerCard(
  balancer: LoadBalancer,
  metrics: AnalyticsMetrics?,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val colors = EdgeTheme.colors
  val healthyCount =
    if (balancer.originHealth.isNotEmpty()) {
      balancer.originHealth.count { it.healthy }
    } else {
      balancer.origins.size
    }

  EdgeCard(
    onClick = onClick,
    modifier = modifier.testTag("lb_card_${balancer.name}"),
  ) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(
          text = balancer.name,
          style = MaterialTheme.typography.titleMedium,
          color = colors.textPrimary,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
        Text(
          text = balancer.displayDomain,
          style = EdgeMonoStyles.domain,
          color = colors.accentBlue,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
      }
      PulsingStatusDot(
        status = if (balancer.isActive) PulseStatus.HEALTHY else PulseStatus.PAUSED,
        size = 9.dp,
        label = if (balancer.isActive) "Active" else "Paused",
      )
    }

    Spacer(modifier = Modifier.height(12.dp))

    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.spacedBy(8.dp),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      StrategyOrFeatureBadge(text = balancer.strategy, color = colors.accentBlue)
      MonospacePill(
        text = "$healthyCount/${balancer.origins.size} origins",
        icon = Icons.Rounded.Dns,
      )
      if (metrics != null) {
        MonospacePill(
          text = "${formatCompactNumber(metrics.requests)} req",
          contentColor = if (metrics.errorRate > 2.0) colors.red else colors.textPrimary,
        )
      }
    }

    if (balancer.originHealth.isNotEmpty()) {
      Spacer(modifier = Modifier.height(10.dp))
      Row(
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Text("Health:", style = MaterialTheme.typography.labelSmall, color = colors.textTertiary)
        balancer.originHealth.forEach { oh ->
          PulsingStatusDot(
            status = if (oh.healthy) PulseStatus.HEALTHY else PulseStatus.UNHEALTHY,
            size = 7.dp,
          )
        }
      }
    }
  }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun LoadBalancerDetailSheet(
  balancer: LoadBalancer,
  metrics: AnalyticsMetrics?,
  period: String,
  originIpInfo: OriginIpInfo?,
  isBusy: Boolean,
  isPro: Boolean,
  onDismiss: () -> Unit,
  onSelectPeriod: (String) -> Unit,
  onRestartOriginProbe: (Int) -> Unit,
  onResolveOriginIp: (String) -> Unit,
  onPause: () -> Unit,
  onResume: () -> Unit,
  onEdit: () -> Unit,
  onDelete: () -> Unit,
) {
  val colors = EdgeTheme.colors
  ModalBottomSheet(
    onDismissRequest = onDismiss,
    containerColor = colors.surface1,
  ) {
    Column(
      modifier =
        Modifier
          .fillMaxWidth()
          .verticalScroll(rememberScrollState())
          .padding(horizontal = 20.dp)
          .padding(bottom = 28.dp),
      verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Column(modifier = Modifier.weight(1f)) {
          Text(balancer.name, style = MaterialTheme.typography.headlineSmall, color = colors.textPrimary)
          Text(balancer.displayDomain, style = EdgeMonoStyles.domain, color = colors.accentBlue)
        }
        PulsingStatusDot(
          status = if (balancer.isActive) PulseStatus.HEALTHY else PulseStatus.PAUSED,
          label = if (balancer.isActive) "Active" else "Paused",
        )
      }

      if (isBusy) {
        LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
      }

      // Action Bar
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        if (balancer.isActive) {
          OutlinedButton(
            onClick = onPause,
            modifier = Modifier.weight(1f).height(48.dp),
            shape = RoundedCornerShape(12.dp),
          ) {
            Icon(Icons.Rounded.Pause, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(6.dp))
            Text("Pause")
          }
        } else {
          Button(
            onClick = onResume,
            modifier = Modifier.weight(1f).height(48.dp),
            shape = RoundedCornerShape(12.dp),
            colors = ButtonDefaults.buttonColors(containerColor = colors.green, contentColor = Color.White),
          ) {
            Icon(Icons.Rounded.PlayArrow, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(6.dp))
            Text("Resume")
          }
        }
        OutlinedButton(
          onClick = onEdit,
          modifier = Modifier.weight(1f).height(48.dp),
          shape = RoundedCornerShape(12.dp),
        ) {
          Icon(Icons.Rounded.Edit, contentDescription = null, modifier = Modifier.size(18.dp))
          Spacer(modifier = Modifier.width(6.dp))
          Text("Edit")
        }
        IconButton(onClick = onDelete) {
          Icon(Icons.Rounded.DeleteOutline, contentDescription = "Delete Load Balancer", tint = colors.red)
        }
      }

      // Analytics Card
      StaticEdgeCard(containerColor = colors.surface2) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("Analytics", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
            if (!isPro) ProUpgradeBadge()
          }
          SingleChoiceSegmentedButtonRow {
            listOf("24h", "7d").forEachIndexed { idx, p ->
              SegmentedButton(
                selected = period == p,
                onClick = { onSelectPeriod(p) },
                shape = SegmentedButtonDefaults.itemShape(index = idx, count = 2),
              ) {
                Text(p)
              }
            }
          }
        }
        Spacer(modifier = Modifier.height(10.dp))
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
        ) {
          Column {
            Text("Requests", style = MaterialTheme.typography.labelSmall, color = colors.textTertiary)
            Text(formatCompactNumber(metrics?.requests ?: 0), style = MaterialTheme.typography.titleLarge, color = colors.textPrimary)
          }
          Column {
            Text("Errors", style = MaterialTheme.typography.labelSmall, color = colors.textTertiary)
            Text(formatCompactNumber(metrics?.errors ?: 0), style = MaterialTheme.typography.titleLarge, color = colors.red)
          }
          Column {
            Text("Error Rate", style = MaterialTheme.typography.labelSmall, color = colors.textTertiary)
            Text(String.format(Locale.US, "%.2f%%", metrics?.errorRate ?: 0.0), style = MaterialTheme.typography.titleLarge, color = colors.textPrimary)
          }
        }
        Spacer(modifier = Modifier.height(10.dp))
        MiniTelemetryBarChart(requests = metrics?.requests ?: 0, errors = metrics?.errors ?: 0)
      }

      // Origins & Health
      Text("Origins & Health Probes", style = MaterialTheme.typography.titleMedium, color = colors.textPrimary)
      balancer.origins.forEachIndexed { index, origin ->
        val health = balancer.originHealth.find { it.originIndex == index || it.url == origin.url }
        StaticEdgeCard(containerColor = colors.surface2) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
              Text(origin.url, style = EdgeMonoStyles.code, color = colors.textPrimary)
              Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                StrategyOrFeatureBadge(text = "Weight ${origin.weight}")
                if (origin.isFallback) StrategyOrFeatureBadge(text = "Fallback", color = colors.orange)
                health?.latencyMs?.let { ms ->
                  MonospacePill(text = "${ms}ms")
                }
              }
            }
            PulsingStatusDot(
              status = if (health?.healthy != false) PulseStatus.HEALTHY else PulseStatus.UNHEALTHY,
              size = 9.dp,
            )
          }
          Spacer(modifier = Modifier.height(10.dp))
          Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(
              onClick = { onRestartOriginProbe(index) },
              modifier = Modifier.height(48.dp),
              shape = RoundedCornerShape(10.dp),
            ) {
              Icon(Icons.Rounded.RestartAlt, contentDescription = null, modifier = Modifier.size(16.dp))
              Spacer(modifier = Modifier.width(6.dp))
              Text("Restart Probe")
            }
            OutlinedButton(
              onClick = { onResolveOriginIp(origin.url) },
              modifier = Modifier.height(48.dp),
              shape = RoundedCornerShape(10.dp),
            ) {
              Icon(Icons.Rounded.Dns, contentDescription = null, modifier = Modifier.size(16.dp))
              Spacer(modifier = Modifier.width(6.dp))
              Text("Origin IP")
            }
          }
        }
      }

      originIpInfo?.let { ipInfo ->
        StaticEdgeCard(containerColor = colors.surface2) {
          Text("Resolved Origin IP", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
          Spacer(modifier = Modifier.height(4.dp))
          val ipsText = (ipInfo.ips + ipInfo.ipv4 + ipInfo.ipv6 + listOfNotNull(ipInfo.ip)).distinct().joinToString(", ")
          Text(
            text = "${ipInfo.hostname ?: "Origin"} -> ${ipsText.ifBlank { "Resolved" }}",
            style = EdgeMonoStyles.code,
            color = colors.accentBlue,
          )
        }
      }

      // Config Metadata
      StaticEdgeCard(containerColor = colors.surface2) {
        Text("Worker Metadata", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
        Spacer(modifier = Modifier.height(8.dp))
        Text("Script: ${balancer.scriptName ?: balancer.name}", style = EdgeMonoStyles.code, color = colors.textSecondary)
        Text("Zone: ${balancer.zoneId}", style = EdgeMonoStyles.code, color = colors.textSecondary)
        Text("Strategy: ${balancer.strategy} • Health Interval: ${balancer.healthCheckIntervalSeconds}s", style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
      }
    }
  }
}
