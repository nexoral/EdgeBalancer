package com.example.ui.screens.gateways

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
import com.example.data.model.Gateway
import com.example.ui.components.*
import com.example.ui.theme.EdgeMonoStyles
import com.example.ui.theme.EdgeTheme

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun GatewaysScreen(
  openCreateTrigger: Boolean = false,
  onConsumeCreateTrigger: () -> Unit = {},
  viewModel: GatewaysViewModel = hiltViewModel(),
) {
  val colors = EdgeTheme.colors
  val haptic = LocalHapticFeedback.current
  val state by viewModel.uiState.collectAsStateWithLifecycle()
  val user by viewModel.user.collectAsStateWithLifecycle()

  var showEditor by remember { mutableStateOf(false) }
  var editingGateway by remember { mutableStateOf<Gateway?>(null) }
  var pauseTarget by remember { mutableStateOf<Gateway?>(null) }
  var deleteTarget by remember { mutableStateOf<Gateway?>(null) }

  LaunchedEffect(openCreateTrigger) {
    if (openCreateTrigger) {
      editingGateway = null
      showEditor = true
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
          editingGateway = null
          viewModel.clearHostnameValidation()
          showEditor = true
        },
        containerColor = colors.violet,
        contentColor = Color.White,
        icon = { Icon(Icons.Rounded.AddModerator, contentDescription = null) },
        text = { Text("New Gateway") },
        modifier = Modifier.testTag("create_gw_fab"),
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
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
              Text("API Gateways", style = MaterialTheme.typography.headlineLarge, color = colors.textPrimary)
              Text(
                "JWT auth, caching, canary splits, mock routes & edge transforms",
                style = MaterialTheme.typography.bodySmall,
                color = colors.textSecondary,
              )
            }

            OutlinedTextField(
              value = state.searchQuery,
              onValueChange = viewModel::updateSearch,
              placeholder = { Text("Search gateway name or domain...") },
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
              modifier = Modifier.fillMaxWidth().testTag("gw_search_input"),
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

        val displayedGateways = state.filteredItems
        if (state.isLoading) {
          items(3) { ShimmerSkeletonCard(height = 132.dp) }
        } else if (displayedGateways.isEmpty()) {
          item {
            EmptyStatePanel(
              icon = Icons.Rounded.Security,
              title = if (state.items.isEmpty()) "No API Gateways yet" else "No matching Gateways",
              subtitle =
                if (state.items.isEmpty()) {
                  "Protect and accelerate your APIs with Cloudflare Worker Gateways — zero boilerplate."
                } else {
                  "Adjust your search query or status filter to see your deployed gateways."
                },
              actionLabel = "Create API Gateway",
              onAction = {
                editingGateway = null
                viewModel.clearHostnameValidation()
                showEditor = true
              },
            )
          }
        } else {
          itemsIndexed(displayedGateways, key = { _, g -> g.id }) { index, gw ->
            AnimatedVisibility(
              visible = true,
              enter = fadeIn() + slideInVertically(initialOffsetY = { (index + 1) * 14 }),
            ) {
              GatewayCard(
                gateway = gw,
                onClick = { viewModel.openDetail(gw) },
                modifier = Modifier.animateItem(),
              )
            }
          }
        }

        item { Spacer(modifier = Modifier.height(80.dp)) }
      }
    }
  }

  state.selectedGateway?.let { selected ->
    GatewayDetailSheet(
      gateway = selected,
      isBusy = state.isDetailBusy,
      onDismiss = viewModel::closeDetail,
      onPause = { pauseTarget = selected },
      onResume = {
        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
        viewModel.resumeGateway(selected.id)
      },
      onEdit = {
        editingGateway = selected
        viewModel.closeDetail()
        viewModel.clearHostnameValidation()
        showEditor = true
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
        viewModel.pauseGateway(target.id, mode)
        pauseTarget = null
      },
    )
  }

  deleteTarget?.let { target ->
    DeleteConfirmBottomSheet(
      title = "Delete ${target.name}?",
      description = "This removes the Gateway Worker script and routes for ${target.displayDomain}.",
      onDismiss = { deleteTarget = null },
      onConfirm = {
        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
        viewModel.deleteGateway(target.id)
        deleteTarget = null
      },
    )
  }

  if (showEditor) {
    GatewayEditorSheet(
      editing = editingGateway,
      zones = state.zones,
      isPro = user?.hasProAccess == true,
      isValidatingHostname = state.isValidatingHostname,
      hostnameValidation = state.hostnameValidation,
      isDeploying = state.isDeploying,
      onValidateHostname = { domain, sub, zoneId ->
        viewModel.validateHostname(domain, sub, zoneId, editingGateway?.id)
      },
      onDeploy = { request ->
        viewModel.deployGateway(editingGateway?.id, request) {
          haptic.performHapticFeedback(HapticFeedbackType.LongPress)
          showEditor = false
          editingGateway = null
        }
      },
      onCancelDeployment = viewModel::cancelDeployment,
      onDismiss = {
        showEditor = false
        editingGateway = null
      },
    )
  }
}

@Composable
private fun GatewayCard(
  gateway: Gateway,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val colors = EdgeTheme.colors
  EdgeCard(
    onClick = onClick,
    modifier = modifier.testTag("gw_card_${gateway.name}"),
  ) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(
          text = gateway.name,
          style = MaterialTheme.typography.titleMedium,
          color = colors.textPrimary,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
        Text(
          text = gateway.displayDomain,
          style = EdgeMonoStyles.domain,
          color = colors.violet,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
      }
      PulsingStatusDot(
        status = if (gateway.isActive) PulseStatus.HEALTHY else PulseStatus.PAUSED,
        size = 9.dp,
        label = if (gateway.isActive) "Active" else "Paused",
      )
    }

    Spacer(modifier = Modifier.height(12.dp))

    FlowRow(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.spacedBy(8.dp),
      verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      MonospacePill(text = "${gateway.upstreams.size} upstreams", icon = Icons.Rounded.Dns)
      if (gateway.jwtAuth?.enabled == true) {
        StrategyOrFeatureBadge(text = "JWT", color = colors.green)
      }
      if (gateway.cacheConfig?.enabled == true) {
        StrategyOrFeatureBadge(text = "Cache ${gateway.cacheConfig.ttlSeconds}s", color = colors.accentBlue)
      }
      if (gateway.canary?.enabled == true) {
        StrategyOrFeatureBadge(text = "Canary ${gateway.canary.percentage}%", color = colors.orange)
      }
      if (gateway.shadowConfig?.enabled == true) {
        StrategyOrFeatureBadge(text = "Shadow ${gateway.shadowConfig.percentage}%", color = colors.accentBlue)
      }
      if (gateway.rateLimitEnabled) {
        StrategyOrFeatureBadge(text = "RateLimit", color = colors.violet)
      }
      if (gateway.corsEnabled) {
        StrategyOrFeatureBadge(text = "CORS", color = colors.textSecondary)
      }
    }
  }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun GatewayDetailSheet(
  gateway: Gateway,
  isBusy: Boolean,
  onDismiss: () -> Unit,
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
          Text(gateway.name, style = MaterialTheme.typography.headlineSmall, color = colors.textPrimary)
          Text(gateway.displayDomain, style = EdgeMonoStyles.domain, color = colors.violet)
        }
        PulsingStatusDot(
          status = if (gateway.isActive) PulseStatus.HEALTHY else PulseStatus.PAUSED,
          label = if (gateway.isActive) "Active" else "Paused",
        )
      }

      if (isBusy) LinearProgressIndicator(modifier = Modifier.fillMaxWidth())

      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        if (gateway.isActive) {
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
          Icon(Icons.Rounded.DeleteOutline, contentDescription = "Delete Gateway", tint = colors.red)
        }
      }

      StaticEdgeCard(containerColor = colors.surface2) {
        Text("Upstreams (${gateway.upstreams.size})", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
        Spacer(modifier = Modifier.height(6.dp))
        gateway.upstreams.forEachIndexed { idx, up ->
          Text("[$idx] ${up.url} (weight ${up.weight})", style = EdgeMonoStyles.code, color = colors.textSecondary)
        }
      }

      StaticEdgeCard(containerColor = colors.surface2) {
        Text("Active Capabilities", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
        Spacer(modifier = Modifier.height(8.dp))
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
          Text(
            text = "JWT Auth: ${if (gateway.jwtAuth?.enabled == true) "Enabled (${gateway.jwtAuth.algorithms.joinToString()})" else "Off"}",
            style = MaterialTheme.typography.bodySmall,
            color = colors.textSecondary,
          )
          if (gateway.jwtAuth?.enabled == true && !gateway.jwtAuth.issuer.isNullOrBlank()) {
            Text("Issuer: ${gateway.jwtAuth.issuer}", style = EdgeMonoStyles.code, color = colors.textTertiary)
          }
          Text(
            text = "Edge Cache: ${if (gateway.cacheConfig?.enabled == true) "${gateway.cacheConfig.ttlSeconds}s TTL" else "Off"}",
            style = MaterialTheme.typography.bodySmall,
            color = colors.textSecondary,
          )
          Text(
            text = "Canary Split: ${if (gateway.canary?.enabled == true) "${gateway.canary.percentage}% -> upstream #${gateway.canary.upstreamIndex}" else "Off"}",
            style = MaterialTheme.typography.bodySmall,
            color = colors.textSecondary,
          )
          Text(
            text = "Shadow Traffic: ${if (gateway.shadowConfig?.enabled == true) "${gateway.shadowConfig.percentage}% -> upstream #${gateway.shadowConfig.upstreamIndex}" else "Off"}",
            style = MaterialTheme.typography.bodySmall,
            color = colors.textSecondary,
          )
          Text(
            text = "Rate Limit: ${if (gateway.rateLimitEnabled) "${gateway.rateLimitRequestsPerMinute ?: 60} req/min (${gateway.rateLimitKeyType ?: "ip"})" else "Off"}",
            style = MaterialTheme.typography.bodySmall,
            color = colors.textSecondary,
          )
          Text(
            text = "CORS: ${if (gateway.corsEnabled) gateway.corsOrigins.joinToString().ifBlank { "*" } else "Off"}",
            style = MaterialTheme.typography.bodySmall,
            color = colors.textSecondary,
          )
          val reqSetCount = gateway.headerTransforms?.request?.set?.size ?: 0
          val resSetCount = gateway.headerTransforms?.response?.set?.size ?: 0
          Text(
            text = "Path Routes: ${gateway.pathRoutes.size} • IP Rules: ${gateway.ipRules.size} • Mock Routes: ${gateway.mockRoutes.size}",
            style = MaterialTheme.typography.bodySmall,
            color = colors.textSecondary,
          )
          Text(
            text = "Headers: $reqSetCount req / $resSetCount res • BFF: ${gateway.bffRoutes.size} • Schema: ${gateway.schemaRules.size}",
            style = MaterialTheme.typography.bodySmall,
            color = colors.textSecondary,
          )
        }
      }

      StaticEdgeCard(containerColor = colors.surface2) {
        Text("Worker Metadata", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
        Spacer(modifier = Modifier.height(6.dp))
        Text("Script: ${gateway.scriptName ?: gateway.name}", style = EdgeMonoStyles.code, color = colors.textSecondary)
        Text("Zone: ${gateway.zoneId}", style = EdgeMonoStyles.code, color = colors.textSecondary)
        Text(
          "Smart Placement: ${if (gateway.placement?.smartPlacement != false) "Enabled" else "Standard"}",
          style = MaterialTheme.typography.bodySmall,
          color = colors.textSecondary,
        )
      }
    }
  }
}
