package com.example.ui.screens.ai

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.model.AiRunDetail
import com.example.data.model.LoadBalancer
import com.example.ui.components.*
import com.example.ui.theme.EdgeMonoStyles
import com.example.ui.theme.EdgeTheme

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AiAgentScreen(
  onNavigateToUpgrade: () -> Unit,
  onOpenLoadBalancers: () -> Unit,
  viewModel: AiAgentViewModel = hiltViewModel(),
) {
  val colors = EdgeTheme.colors
  val haptic = LocalHapticFeedback.current
  val state by viewModel.uiState.collectAsStateWithLifecycle()
  val user by viewModel.user.collectAsStateWithLifecycle()
  val isPro = user?.hasProAccess == true

  var showHistorySheet by remember { mutableStateOf(false) }
  val listState = rememberLazyListState()
  val snackbarHostState = remember { SnackbarHostState() }

  LaunchedEffect(state.errorMessage) {
    val err = state.errorMessage
    if (err != null) {
      snackbarHostState.showSnackbar(err)
      viewModel.clearError()
    }
  }

  LaunchedEffect(state.messages.size, state.messages.lastOrNull()?.text?.length) {
    if (state.messages.isNotEmpty()) {
      listState.animateScrollToItem(state.messages.lastIndex)
    }
  }

  Scaffold(
    containerColor = Color.Transparent,
    snackbarHost = { SnackbarHost(snackbarHostState) },
  ) { innerPadding ->
    Column(
      modifier = Modifier.fillMaxSize().padding(innerPadding).padding(horizontal = 16.dp, vertical = 12.dp),
      verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
    // Top Header + Model Switcher + History Button
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Column {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          Text("AI Agent", style = MaterialTheme.typography.headlineLarge, color = colors.textPrimary)
          ProUpgradeBadge()
        }
        state.activeModel?.let { model ->
          Text("Active: $model", style = EdgeMonoStyles.badge, color = colors.accentBlue)
        }
      }
      Row {
        IconButton(
          onClick = {
            viewModel.loadRunsHistory(refresh = true)
            showHistorySheet = true
          },
        ) {
          Icon(Icons.Rounded.History, contentDescription = "AI Run History", tint = colors.textPrimary)
        }
        IconButton(onClick = viewModel::startNewConversation) {
          Icon(Icons.Rounded.AddComment, contentDescription = "New Conversation", tint = colors.textPrimary)
        }
      }
    }

    if (!isPro) {
      // Pro Gate Teaser
      Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        StaticEdgeCard(containerColor = colors.surface1) {
          Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(14.dp),
            modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp),
          ) {
            Surface(
              shape = CircleShape,
              color = colors.violet.copy(alpha = 0.14f),
              modifier = Modifier.size(64.dp),
            ) {
              Box(contentAlignment = Alignment.Center) {
                Icon(Icons.Rounded.AutoAwesome, contentDescription = null, tint = colors.violet, modifier = Modifier.size(32.dp))
              }
            }
            Text("EdgeBalancer AI Agent", style = MaterialTheme.typography.headlineSmall, color = colors.textPrimary)
            Text(
              "Describe your traffic architecture in plain English and let our multi-provider AI deploy Cloudflare Workers, configure geo-steering, and inspect live health.",
              style = MaterialTheme.typography.bodyMedium,
              color = colors.textSecondary,
            )
            Button(
              onClick = onNavigateToUpgrade,
              modifier = Modifier.fillMaxWidth().height(50.dp).testTag("ai_upgrade_button"),
              shape = RoundedCornerShape(14.dp),
              colors = ButtonDefaults.buttonColors(containerColor = colors.violet, contentColor = Color.White),
            ) {
              Icon(Icons.Rounded.WorkspacePremium, contentDescription = null)
              Spacer(modifier = Modifier.width(8.dp))
              Text("Upgrade to Pro to Unlock AI")
            }
          }
        }
      }
      return@Scaffold
    }

    // Provider Switcher
    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
      val providers = listOf("auto", "openrouter", "gemini", "nvidia", "groq")
      items(providers) { provider ->
        FilterChip(
          selected = state.selectedProvider == provider,
          onClick = { viewModel.selectProvider(provider) },
          label = { Text(provider.replaceFirstChar { it.uppercase() }) },
        )
      }
    }

    // Context Usage Bar
    AnimatedVisibility(visible = state.contextBudget > 0) {
      Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
          Text(
            text = state.compactionNote ?: "Context Window",
            style = MaterialTheme.typography.labelSmall,
            color = colors.textSecondary,
          )
          Text(
            text = "${state.contextTokens} / ${state.contextBudget} tokens",
            style = EdgeMonoStyles.badge,
            color = colors.textTertiary,
          )
        }
        val ratio = (state.contextTokens.toFloat() / state.contextBudget.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)
        LinearProgressIndicator(
          progress = { ratio },
          modifier = Modifier.fillMaxWidth().height(4.dp).clip(CircleShape),
          color = if (ratio > 0.8f) colors.orange else colors.accentBlue,
          trackColor = colors.surface3,
        )
      }
    }

    // Messages List
    LazyColumn(
      state = listState,
      modifier = Modifier.weight(1f),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      if (state.messages.isEmpty()) {
        item {
          StaticEdgeCard(containerColor = colors.surface1) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
              Text("Try an infrastructure prompt:", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
              listOf(
                "Deploy a geo-steered load balancer across US and EU origins with 30s health checks",
                "List my active load balancers and summarize 24h error rates",
                "Create a weighted round-robin balancer with 70/30 traffic split",
              ).forEach { sample ->
                EdgeCard(
                  onClick = { viewModel.sendPrompt(sample) },
                  containerColor = colors.surface2,
                  contentPadding = PaddingValues(12.dp),
                ) {
                  Text(sample, style = MaterialTheme.typography.bodySmall, color = colors.textPrimary)
                }
              }
            }
          }
        }
      } else {
        items(state.messages, key = { it.id }) { msg ->
          AiChatBubble(
            message = msg,
            onOpenLoadBalancer = { onOpenLoadBalancers() },
          )
        }
      }
    }

    // Streaming status pill
    AnimatedVisibility(visible = state.statusMessage != null) {
      Column(
        verticalArrangement = Arrangement.spacedBy(6.dp),
        modifier =
          Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(colors.surface2)
            .padding(horizontal = 12.dp, vertical = 8.dp),
      ) {
        Row(
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          CircularProgressIndicator(modifier = Modifier.size(14.dp), strokeWidth = 2.dp, color = colors.accentBlue)
          Text(
            text = state.statusMessage.orEmpty(),
            style = MaterialTheme.typography.labelMedium,
            color = colors.textSecondary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
          )
        }
        state.statusProgress?.let { p ->
          LinearProgressIndicator(
            progress = { p.coerceIn(0f, 1f) },
            modifier = Modifier.fillMaxWidth().height(3.dp).clip(CircleShape),
            color = colors.accentBlue,
            trackColor = colors.surface3,
          )
        }
      }
    }

    // Input Bar
    Row(
      modifier = Modifier.fillMaxWidth(),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      OutlinedTextField(
        value = state.promptInput,
        onValueChange = viewModel::updatePrompt,
        placeholder = { Text("Ask EdgeBalancer AI to deploy or inspect...") },
        maxLines = 3,
        shape = RoundedCornerShape(18.dp),
        modifier = Modifier.weight(1f).testTag("ai_prompt_input"),
      )
      if (state.isStreaming) {
        FilledIconButton(
          onClick = viewModel::stopStreaming,
          colors = IconButtonDefaults.filledIconButtonColors(containerColor = colors.red),
          modifier = Modifier.size(50.dp),
        ) {
          Icon(Icons.Rounded.Stop, contentDescription = "Stop generation", tint = Color.White)
        }
      } else {
        FilledIconButton(
          onClick = {
            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
            viewModel.sendPrompt()
          },
          enabled = state.promptInput.isNotBlank(),
          colors = IconButtonDefaults.filledIconButtonColors(containerColor = colors.accentBlue),
          modifier = Modifier.size(50.dp).testTag("ai_send_button"),
        ) {
          Icon(Icons.AutoMirrored.Rounded.Send, contentDescription = "Send prompt", tint = Color.White)
        }
      }
    }
    }
  }

  if (showHistorySheet) {
    ModalBottomSheet(
      onDismissRequest = {
        showHistorySheet = false
        viewModel.closeRunDetail()
      },
      containerColor = colors.surface1,
    ) {
      val detail = state.selectedRunDetail
      if (detail != null) {
        AiRunDetailContent(
          detail = detail,
          onBack = viewModel::closeRunDetail,
          onResume = {
            viewModel.resumeRun(detail)
            showHistorySheet = false
          },
        )
      } else {
        Column(
          modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp).padding(bottom = 28.dp),
          verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
          Text("AI Run Audit History", style = MaterialTheme.typography.headlineSmall, color = colors.textPrimary)
          if (state.isLoadingRuns && state.runsHistory.isEmpty()) {
            ShimmerSkeletonCard(height = 84.dp)
            ShimmerSkeletonCard(height = 84.dp)
          } else if (state.runsHistory.isEmpty()) {
            Text("No previous AI runs found.", style = MaterialTheme.typography.bodyMedium, color = colors.textSecondary)
          } else {
            LazyColumn(
              modifier = Modifier.heightIn(max = 420.dp),
              verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
              itemsIndexed(state.runsHistory, key = { idx, run -> run.id.ifBlank { "run_$idx" } }) { _, run ->
                EdgeCard(
                  onClick = { viewModel.openRunDetail(run.id) },
                  containerColor = colors.surface2,
                ) {
                  Text(
                    text = run.prompt ?: "AI Run ${run.id.take(8)}",
                    style = MaterialTheme.typography.titleSmall,
                    color = colors.textPrimary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                  )
                  Spacer(modifier = Modifier.height(6.dp))
                  Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    StrategyOrFeatureBadge(
                      text = run.outcome ?: run.status ?: "completed",
                      color = colors.accentBlue,
                    )
                    run.durationMs?.let { ms -> MonospacePill(text = "${ms}ms") }
                    if (run.resumable) StrategyOrFeatureBadge(text = "Resumable", color = colors.green)
                  }
                }
              }
              if (state.runsHasMore) {
                item {
                  OutlinedButton(
                    onClick = { viewModel.loadRunsHistory(refresh = false) },
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                  ) {
                    Text("Load More")
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}

@Composable
private fun AiChatBubble(
  message: AiUiMessage,
  onOpenLoadBalancer: (LoadBalancer) -> Unit,
) {
  val colors = EdgeTheme.colors
  val isUser = message.role == "user"

  Column(
    modifier = Modifier.fillMaxWidth().animateContentSize(),
    horizontalAlignment = if (isUser) Alignment.End else Alignment.Start,
  ) {
    Surface(
      shape = RoundedCornerShape(18.dp),
      color =
        when {
          message.isError -> colors.red.copy(alpha = 0.12f)
          isUser -> colors.accentBlue
          else -> colors.surface1
        },
      border = if (isUser) null else androidx.compose.foundation.BorderStroke(1.dp, colors.border),
      modifier = Modifier.widthIn(max = 560.dp),
    ) {
      Column(
        modifier = Modifier.padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        if (message.toolSteps.isNotEmpty()) {
          Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            message.toolSteps.forEach { step ->
              Surface(
                shape = RoundedCornerShape(10.dp),
                color = colors.surface2,
              ) {
                Row(
                  modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 7.dp),
                  verticalAlignment = Alignment.CenterVertically,
                  horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                  when {
                    !step.completed ->
                      CircularProgressIndicator(modifier = Modifier.size(14.dp), strokeWidth = 2.dp, color = colors.accentBlue)
                    step.ok ->
                      Icon(Icons.Rounded.CheckCircle, contentDescription = null, tint = colors.green, modifier = Modifier.size(16.dp))
                    else ->
                      Icon(Icons.Rounded.Error, contentDescription = null, tint = colors.red, modifier = Modifier.size(16.dp))
                  }
                  Column(modifier = Modifier.weight(1f)) {
                    Text(step.name, style = EdgeMonoStyles.badge, color = colors.textPrimary)
                    if (step.summary.isNotBlank()) {
                      Text(step.summary, style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
                    }
                  }
                }
              }
            }
          }
        }

        if (message.text.isNotBlank()) {
          Text(
            text = message.text,
            style = MaterialTheme.typography.bodyMedium,
            color = if (isUser) Color.White else if (message.isError) colors.red else colors.textPrimary,
          )
        } else if (message.isStreaming) {
          Text("Thinking...", style = MaterialTheme.typography.bodySmall, color = colors.textTertiary)
        }

        if (message.attachedBalancers.isNotEmpty()) {
          message.attachedBalancers.forEach { lb ->
            EdgeCard(
              onClick = { onOpenLoadBalancer(lb) },
              containerColor = colors.surface2,
              contentPadding = PaddingValues(12.dp),
            ) {
              Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
              ) {
                Column(modifier = Modifier.weight(1f)) {
                  Text(lb.name, style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                  Text(lb.displayDomain, style = EdgeMonoStyles.code, color = colors.accentBlue)
                }
                StrategyOrFeatureBadge(text = lb.strategy)
              }
            }
          }
        }
      }
    }
  }
}

@Composable
private fun AiRunDetailContent(
  detail: AiRunDetail,
  onBack: () -> Unit,
  onResume: () -> Unit,
) {
  val colors = EdgeTheme.colors
  Column(
    modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp).padding(bottom = 28.dp),
    verticalArrangement = Arrangement.spacedBy(12.dp),
  ) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
      IconButton(onClick = onBack) {
        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back to runs")
      }
      Text("Run Audit Detail", style = MaterialTheme.typography.headlineSmall, color = colors.textPrimary)
    }
    Text("Models: ${detail.modelsUsed.joinToString()}", style = EdgeMonoStyles.badge, color = colors.accentBlue)
    Text("Tool Calls: ${detail.toolCalls.size} • Duration: ${detail.durationMs ?: 0}ms", style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
    LazyColumn(modifier = Modifier.heightIn(max = 300.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
      items(detail.turns) { turn ->
        StaticEdgeCard(containerColor = colors.surface2, contentPadding = PaddingValues(12.dp)) {
          Text(turn.role.uppercase(), style = MaterialTheme.typography.labelSmall, color = colors.accentBlue)
          Text(turn.content, style = MaterialTheme.typography.bodySmall, color = colors.textPrimary)
        }
      }
    }
    if (detail.resumable) {
      Button(
        onClick = onResume,
        modifier = Modifier.fillMaxWidth().height(48.dp),
        shape = RoundedCornerShape(12.dp),
      ) {
        Text("Resume Conversation")
      }
    }
  }
}
