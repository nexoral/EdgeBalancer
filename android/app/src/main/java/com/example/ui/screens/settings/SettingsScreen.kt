package com.example.ui.screens.settings

import android.app.Activity
import android.content.Intent
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.local.ThemePreference
import com.example.data.model.WorkerScriptData
import com.example.ui.components.*
import com.example.ui.theme.EdgeMonoStyles
import com.example.ui.theme.EdgeTheme

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun SettingsScreen(
  openBillingTrigger: Boolean = false,
  onConsumeBillingTrigger: () -> Unit = {},
  onSignOut: () -> Unit,
  viewModel: SettingsViewModel = hiltViewModel(),
) {
  val colors = EdgeTheme.colors
  val context = LocalContext.current
  val activity = context as? Activity
  val clipboard = LocalClipboardManager.current
  val state by viewModel.uiState.collectAsStateWithLifecycle()
  val user by viewModel.user.collectAsStateWithLifecycle()

  var activeSection by remember { mutableIntStateOf(0) } // 0: Overview/Prefs, 1: Sessions, 2: Security 2FA, 3: Billing
  LaunchedEffect(openBillingTrigger) {
    if (openBillingTrigger) {
      activeSection = 3
      onConsumeBillingTrigger()
    }
  }

  var showAddTotpDialog by remember { mutableStateOf(false) }
  var newTotpDeviceName by remember { mutableStateOf("Android Authenticator") }
  var totpConfirmCode by remember { mutableStateOf("") }
  var removeTotpTarget by remember { mutableStateOf<String?>(null) }
  var removeTotpCode by remember { mutableStateOf("") }
  var newPasskeyName by remember { mutableStateOf("Android Passkey") }
  var showAddPasskeyDialog by remember { mutableStateOf(false) }
  var phoneDraft by remember(user?.phoneNumber) { mutableStateOf(user?.phoneNumber ?: "") }
  var cfAccountDraft by remember { mutableStateOf("") }
  var cfTokenDraft by remember { mutableStateOf("") }
  var showCfUpdateDialog by remember { mutableStateOf(false) }
  var selectedUpgradePlan by remember { mutableStateOf("pro") }
  var renameTarget by remember { mutableStateOf<Triple<String, String, String>?>(null) } // kind, id, currentName
  var renameDraft by remember { mutableStateOf("") }

  val snackbarHostState = remember { SnackbarHostState() }
  LaunchedEffect(state.message, state.errorMessage) {
    val msg = state.message ?: state.errorMessage
    if (msg != null) {
      snackbarHostState.showSnackbar(msg)
      viewModel.clearMessages()
    }
  }

  Scaffold(
    containerColor = Color.Transparent,
    snackbarHost = { SnackbarHost(snackbarHostState) },
  ) { innerPadding ->
    Column(
      modifier = Modifier.fillMaxSize().padding(innerPadding).padding(horizontal = 16.dp, vertical = 12.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      Text("Settings & History", style = MaterialTheme.typography.headlineLarge, color = colors.textPrimary)

      SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
        val sections = listOf("Account", "Sessions", "2FA", "Billing")
        sections.forEachIndexed { idx, label ->
          SegmentedButton(
            selected = activeSection == idx,
            onClick = { activeSection = idx },
            shape = SegmentedButtonDefaults.itemShape(index = idx, count = sections.size),
          ) {
            Text(label, maxLines = 1, overflow = TextOverflow.Ellipsis)
          }
        }
      }

      when (activeSection) {
        // 0: Account, Cloudflare, Theme & Preferences
        0 -> {
          LazyColumn(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(12.dp),
          ) {
            item {
              StaticEdgeCard(containerColor = colors.surface1) {
                Text(user?.name ?: "EdgeBalancer User", style = MaterialTheme.typography.titleMedium, color = colors.textPrimary)
                Text(user?.email ?: "", style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
                Spacer(modifier = Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                  StrategyOrFeatureBadge(text = "Plan: ${user?.plan ?: "free"}")
                  user?.authProvider?.let { StrategyOrFeatureBadge(text = it.uppercase(), color = colors.textSecondary) }
                }
              }
            }

            item {
              StaticEdgeCard(containerColor = colors.surface1) {
                Text("Cloudflare Account", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                Spacer(modifier = Modifier.height(6.dp))
                val creds = state.cfCredentials
                Text(
                  text = "Account ID: ${creds?.accountId ?: user?.cloudflareAccountId ?: "Not set"}",
                  style = EdgeMonoStyles.code,
                  color = colors.textSecondary,
                )
                Text(
                  text = "API Token: ${creds?.apiToken ?: user?.cloudflareApiToken ?: "••••"}",
                  style = EdgeMonoStyles.code,
                  color = colors.textSecondary,
                )
                Spacer(modifier = Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                  OutlinedButton(
                    onClick = { showCfUpdateDialog = true },
                    modifier = Modifier.height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                  ) {
                    Text("Update Token")
                  }
                  if (user?.cloudflareOAuthConnected == true || creds?.oauthConnected == true) {
                    OutlinedButton(
                      onClick = viewModel::disconnectCloudflareOAuth,
                      modifier = Modifier.height(48.dp),
                      shape = RoundedCornerShape(12.dp),
                      colors = ButtonDefaults.outlinedButtonColors(contentColor = colors.red),
                    ) {
                      Text("Disconnect OAuth")
                    }
                  }
                }
              }
            }

            item {
              StaticEdgeCard(containerColor = colors.surface1) {
                Text("Appearance", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                Spacer(modifier = Modifier.height(8.dp))
                SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                  ThemePreference.entries.forEachIndexed { idx, pref ->
                    SegmentedButton(
                      selected = state.themePreference == pref,
                      onClick = { viewModel.setThemePreference(pref) },
                      shape = SegmentedButtonDefaults.itemShape(index = idx, count = ThemePreference.entries.size),
                    ) {
                      Text(pref.label)
                    }
                  }
                }
              }
            }

            item {
              Button(
                onClick = onSignOut,
                modifier = Modifier.fillMaxWidth().height(52.dp).testTag("sign_out_button"),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = colors.red, contentColor = Color.White),
              ) {
                Icon(Icons.AutoMirrored.Rounded.Logout, contentDescription = null)
                Spacer(modifier = Modifier.width(8.dp))
                Text("Sign Out")
              }
              Spacer(modifier = Modifier.height(72.dp))
            }
          }
        }

        // 1: Immutable Deployment Sessions & Worker JS Code Viewer
        1 -> {
          Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
              listOf("all", "active", "inactive").forEach { filter ->
                FilterChip(
                  selected = state.sessionFilter == filter,
                  onClick = { viewModel.setSessionFilter(filter) },
                  label = { Text(filter.replaceFirstChar { it.uppercase() }) },
                )
              }
            }

            if (state.isLoadingScript) {
              LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
            }

            PullToRefreshBox(
              isRefreshing = state.isLoadingSessions && state.sessions.isNotEmpty(),
              onRefresh = { viewModel.loadSessions(refresh = true) },
              modifier = Modifier.weight(1f),
            ) {
              LazyColumn(
                modifier = Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.spacedBy(10.dp),
              ) {
                if (state.isLoadingSessions && state.sessions.isEmpty()) {
                  items(3) { ShimmerSkeletonCard(height = 96.dp) }
                } else if (state.sessions.isEmpty()) {
                  item {
                    EmptyStatePanel(
                      icon = Icons.Rounded.Code,
                      title = "No deployment sessions",
                      subtitle = "Deployed Worker revisions and generated Cloudflare scripts appear here.",
                    )
                  }
                } else {
                  itemsIndexed(state.sessions, key = { idx, s -> s.id.ifBlank { "session_$idx" } }) { _, session ->
                    EdgeCard(
                      onClick = { viewModel.openSessionScript(session.id) },
                      containerColor = colors.surface1,
                    ) {
                      Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                      ) {
                        Column(modifier = Modifier.weight(1f)) {
                          Text(session.displayTitle, style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                          Text(
                            session.fullDomain ?: session.scriptName ?: session.id,
                            style = EdgeMonoStyles.code,
                            color = colors.textSecondary,
                          )
                          session.action?.let { act ->
                            Text(
                              text = act.uppercase(),
                              style = MaterialTheme.typography.labelSmall,
                              color = colors.textTertiary,
                            )
                          }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                          StrategyOrFeatureBadge(text = session.displayKind)
                          PulsingStatusDot(
                            status = if (session.active) PulseStatus.HEALTHY else PulseStatus.PAUSED,
                            size = 8.dp,
                          )
                          Icon(Icons.Rounded.Code, contentDescription = "Inspect Worker JS", tint = colors.accentBlue)
                        }
                      }
                    }
                  }
                  if (state.sessionsHasMore) {
                    item {
                      OutlinedButton(
                        onClick = { viewModel.loadSessions(refresh = false) },
                        modifier = Modifier.fillMaxWidth().height(48.dp),
                      ) { Text("Load More Sessions") }
                    }
                  }
                }
                item { Spacer(modifier = Modifier.height(72.dp)) }
              }
            }
          }
        }

        // 2: Security (2FA: TOTP + Passkeys + Phone)
        2 -> {
          LazyColumn(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(12.dp),
          ) {
            item {
              StaticEdgeCard(containerColor = colors.surface1) {
                Text("Preferred 2FA Method", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                Spacer(modifier = Modifier.height(8.dp))
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                  listOf("totp" to "Authenticator", "passkey" to "Passkey", null to "None").forEach { (key, label) ->
                    FilterChip(
                      selected = user?.preferredSecondFactor == key,
                      onClick = { viewModel.setPreferredSecondFactor(key) },
                      label = { Text(label) },
                    )
                  }
                }
              }
            }

            item {
              StaticEdgeCard(containerColor = colors.surface1) {
                Row(
                  modifier = Modifier.fillMaxWidth(),
                  horizontalArrangement = Arrangement.SpaceBetween,
                  verticalAlignment = Alignment.CenterVertically,
                ) {
                  Text("Authenticator Apps (TOTP)", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                  FilledTonalButton(
                    onClick = { showAddTotpDialog = true },
                    modifier = Modifier.height(48.dp),
                  ) { Text("Add TOTP") }
                }
                Spacer(modifier = Modifier.height(8.dp))
                val devices = user?.totpDevices.orEmpty()
                if (devices.isEmpty()) {
                  Text("No TOTP devices enrolled.", style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
                } else {
                  devices.forEach { dev ->
                    Row(
                      modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                      horizontalArrangement = Arrangement.SpaceBetween,
                      verticalAlignment = Alignment.CenterVertically,
                    ) {
                      Column(modifier = Modifier.weight(1f)) {
                        Text(dev.name, style = MaterialTheme.typography.bodyMedium, color = colors.textPrimary)
                        dev.createdAt?.let { Text(it, style = MaterialTheme.typography.labelSmall, color = colors.textTertiary) }
                      }
                      IconButton(
                        onClick = {
                          renameTarget = Triple("totp", dev.id, dev.name)
                          renameDraft = dev.name
                        },
                      ) {
                        Icon(Icons.Rounded.Edit, contentDescription = "Rename TOTP", tint = colors.textSecondary)
                      }
                      IconButton(onClick = { removeTotpTarget = dev.id }) {
                        Icon(Icons.Rounded.DeleteOutline, contentDescription = "Remove TOTP", tint = colors.red)
                      }
                    }
                  }
                }
              }
            }

            item {
              StaticEdgeCard(containerColor = colors.surface1) {
                Row(
                  modifier = Modifier.fillMaxWidth(),
                  horizontalArrangement = Arrangement.SpaceBetween,
                  verticalAlignment = Alignment.CenterVertically,
                ) {
                  Text("WebAuthn Passkeys", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                  FilledTonalButton(
                    onClick = { showAddPasskeyDialog = true },
                    modifier = Modifier.height(48.dp),
                  ) { Text("Add Passkey") }
                }
                Spacer(modifier = Modifier.height(8.dp))
                val passkeys = user?.passkeys.orEmpty()
                if (passkeys.isEmpty()) {
                  Text("No Passkeys enrolled.", style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
                } else {
                  passkeys.forEach { pk ->
                    Row(
                      modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                      horizontalArrangement = Arrangement.SpaceBetween,
                      verticalAlignment = Alignment.CenterVertically,
                    ) {
                      Column(modifier = Modifier.weight(1f)) {
                        Text(pk.name, style = MaterialTheme.typography.bodyMedium, color = colors.textPrimary)
                        pk.createdAt?.let { Text(it, style = MaterialTheme.typography.labelSmall, color = colors.textTertiary) }
                      }
                      IconButton(
                        onClick = {
                          renameTarget = Triple("passkey", pk.id, pk.name)
                          renameDraft = pk.name
                        },
                      ) {
                        Icon(Icons.Rounded.Edit, contentDescription = "Rename passkey", tint = colors.textSecondary)
                      }
                      IconButton(onClick = { viewModel.removePasskey(pk.id) }) {
                        Icon(Icons.Rounded.DeleteOutline, contentDescription = "Remove passkey", tint = colors.red)
                      }
                    }
                  }
                }
              }
            }

            item {
              StaticEdgeCard(containerColor = colors.surface1) {
                Text("Contact Phone (Required for Billing)", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                Spacer(modifier = Modifier.height(8.dp))
                OutlinedTextField(
                  value = phoneDraft,
                  onValueChange = { phoneDraft = it },
                  label = { Text("Phone (+91...)") },
                  singleLine = true,
                  modifier = Modifier.fillMaxWidth(),
                )
                Spacer(modifier = Modifier.height(8.dp))
                Button(
                  onClick = { viewModel.updatePhone(phoneDraft) },
                  modifier = Modifier.align(Alignment.End).height(48.dp),
                  shape = RoundedCornerShape(12.dp),
                ) { Text("Save Phone") }
              }
              Spacer(modifier = Modifier.height(72.dp))
            }
          }
        }

        // 3: Subscription & Billing
        3 -> {
          LazyColumn(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(12.dp),
          ) {
            item {
              StaticEdgeCard(containerColor = colors.surface1) {
                Row(
                  modifier = Modifier.fillMaxWidth(),
                  horizontalArrangement = Arrangement.SpaceBetween,
                  verticalAlignment = Alignment.CenterVertically,
                ) {
                  Column {
                    Text("Current Plan", style = MaterialTheme.typography.labelMedium, color = colors.textSecondary)
                    Text(
                      text = (user?.plan ?: "free").uppercase(),
                      style = MaterialTheme.typography.headlineMedium,
                      color = colors.textPrimary,
                    )
                    user?.planExpiresAt?.let {
                      Text("Expires: $it", style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
                    }
                  }
                  if (user?.hasProAccess == true) ProUpgradeBadge()
                }
              }
            }

            item {
              StaticEdgeCard(containerColor = colors.surface1) {
                Text("Upgrade Plan", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                Spacer(modifier = Modifier.height(8.dp))
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                  listOf("pro", "pro-annual", "student", "student-annual").forEach { plan ->
                    FilterChip(
                      selected = selectedUpgradePlan == plan,
                      onClick = { selectedUpgradePlan = plan },
                      label = { Text(plan) },
                    )
                  }
                }
                Spacer(modifier = Modifier.height(10.dp))
                Button(
                  onClick = {
                    val phone = phoneDraft.ifBlank { user?.phoneNumber ?: "" }
                    if (phone.isBlank()) {
                      activeSection = 2
                    } else {
                      viewModel.initiateUpgrade(
                        planType = selectedUpgradePlan,
                        phone = phone,
                        isUpgrade = user?.isSubscribed == true,
                      ) { url ->
                        CustomTabsIntent.Builder().build().launchUrl(context, Uri.parse(url))
                      }
                    }
                  },
                  enabled = !state.isBusy,
                  modifier = Modifier.fillMaxWidth().height(48.dp),
                  shape = RoundedCornerShape(12.dp),
                ) {
                  Text(if (user?.isSubscribed == true) "Upgrade to $selectedUpgradePlan" else "Subscribe to $selectedUpgradePlan")
                }

                state.activePaymentOrder?.let { order ->
                  Spacer(modifier = Modifier.height(10.dp))
                  OutlinedButton(
                    onClick = viewModel::verifyActiveOrder,
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                  ) {
                    Text("Verify Payment Order (${order.orderId.take(10)})")
                  }
                }
              }
            }

            item { Text("Payment History", style = MaterialTheme.typography.titleMedium, color = colors.textPrimary) }
            if (state.paymentHistory.isEmpty()) {
              item {
                Text("No payment records yet.", style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
              }
            } else {
              items(state.paymentHistory, key = { it.id.ifBlank { it.orderId.orEmpty() } }) { item ->
                StaticEdgeCard(containerColor = colors.surface1) {
                  Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                  ) {
                    Column {
                      Text(item.planType ?: item.plan ?: "Subscription", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                      Text(item.createdAt ?: item.orderId.orEmpty(), style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                      Text("${item.currency} ${item.amount ?: 0.0}", style = EdgeMonoStyles.domain, color = colors.textPrimary)
                      StrategyOrFeatureBadge(
                        text = item.status,
                        color = if (item.status.equals("paid", true) || item.status.equals("success", true)) colors.green else colors.orange,
                      )
                    }
                  }
                }
              }
            }
            item { Spacer(modifier = Modifier.height(72.dp)) }
          }
        }
      }
    }
  }

  // Worker Script Code Viewer Dialog
  state.viewingScript?.let { scriptData ->
    WorkerScriptViewerDialog(
      scriptData = scriptData,
      onCopy = {
        clipboard.setText(AnnotatedString(scriptData.sourceCode))
      },
      onShare = {
        val intent =
          Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, scriptData.scriptName ?: "Cloudflare Worker Script")
            putExtra(Intent.EXTRA_TEXT, scriptData.sourceCode)
          }
        context.startActivity(Intent.createChooser(intent, "Share Worker Script"))
      },
      onDismiss = viewModel::closeScriptViewer,
    )
  }

  // Add TOTP Dialog
  if (showAddTotpDialog) {
    val setup = state.totpSetupData
    AlertDialog(
      onDismissRequest = {
        showAddTotpDialog = false
        viewModel.cancelTotpSetup()
      },
      title = { Text(if (setup == null) "Enroll Authenticator" else "Scan or Copy Secret") },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
          if (setup == null) {
            OutlinedTextField(
              value = newTotpDeviceName,
              onValueChange = { newTotpDeviceName = it },
              label = { Text("Device Name") },
              singleLine = true,
            )
          } else {
            setup.qrCodeDataUrl?.let { dataUrl ->
              val base64Part = dataUrl.substringAfter("base64,", "")
              val bitmap =
                remember(base64Part) {
                  runCatching {
                    val bytes = Base64.decode(base64Part, Base64.DEFAULT)
                    BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                  }.getOrNull()
                }
              bitmap?.let { bmp ->
                Image(
                  bitmap = bmp.asImageBitmap(),
                  contentDescription = "TOTP QR Code",
                  modifier = Modifier.size(160.dp).align(Alignment.CenterHorizontally),
                )
              }
            }
            Text("Secret: ${setup.secret}", style = EdgeMonoStyles.code)
            OutlinedButton(
              onClick = { clipboard.setText(AnnotatedString(setup.secret)) },
              modifier = Modifier.fillMaxWidth().height(48.dp),
            ) {
              Text("Copy Secret")
            }
            OtpDigitInput(value = totpConfirmCode, onValueChange = { totpConfirmCode = it })
          }
        }
      },
      confirmButton = {
        if (setup == null) {
          Button(onClick = { viewModel.startTotpSetup(newTotpDeviceName) }) { Text("Generate Secret") }
        } else {
          Button(
            onClick = {
              viewModel.confirmTotpSetup(totpConfirmCode)
              showAddTotpDialog = false
              totpConfirmCode = ""
            },
            enabled = totpConfirmCode.length == 6,
          ) { Text("Confirm") }
        }
      },
      dismissButton = {
        TextButton(
          onClick = {
            showAddTotpDialog = false
            viewModel.cancelTotpSetup()
          },
        ) { Text("Cancel") }
      },
    )
  }

  // Remove TOTP Confirmation Dialog
  removeTotpTarget?.let { devId ->
    AlertDialog(
      onDismissRequest = { removeTotpTarget = null },
      title = { Text("Remove Authenticator") },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
          Text("Enter a current 6-digit code to remove this device.")
          OtpDigitInput(value = removeTotpCode, onValueChange = { removeTotpCode = it })
        }
      },
      confirmButton = {
        Button(
          onClick = {
            viewModel.removeTotpDevice(devId, removeTotpCode)
            removeTotpTarget = null
            removeTotpCode = ""
          },
          enabled = removeTotpCode.length == 6,
        ) { Text("Remove") }
      },
      dismissButton = {
        TextButton(onClick = { removeTotpTarget = null }) { Text("Cancel") }
      },
    )
  }

  // Add Passkey Dialog
  if (showAddPasskeyDialog) {
    AlertDialog(
      onDismissRequest = { showAddPasskeyDialog = false },
      title = { Text("Register Passkey") },
      text = {
        OutlinedTextField(
          value = newPasskeyName,
          onValueChange = { newPasskeyName = it },
          label = { Text("Passkey Label") },
          singleLine = true,
        )
      },
      confirmButton = {
        Button(
          onClick = {
            showAddPasskeyDialog = false
            if (activity != null) viewModel.registerPasskey(activity, newPasskeyName)
          },
        ) { Text("Register") }
      },
      dismissButton = {
        TextButton(onClick = { showAddPasskeyDialog = false }) { Text("Cancel") }
      },
    )
  }

  // Update Cloudflare Credentials Dialog
  if (showCfUpdateDialog) {
    AlertDialog(
      onDismissRequest = { showCfUpdateDialog = false },
      title = { Text("Update Cloudflare Credentials") },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
          OutlinedTextField(
            value = cfAccountDraft,
            onValueChange = { cfAccountDraft = it },
            label = { Text("Account ID (32 hex chars)") },
            textStyle = EdgeMonoStyles.code,
            singleLine = true,
          )
          OutlinedTextField(
            value = cfTokenDraft,
            onValueChange = { cfTokenDraft = it },
            label = { Text("API Token (>= 40 chars)") },
            textStyle = EdgeMonoStyles.code,
            visualTransformation = PasswordVisualTransformation(),
            singleLine = true,
          )
        }
      },
      confirmButton = {
        Button(
          onClick = {
            viewModel.updateCloudflareCredentials(cfAccountDraft, cfTokenDraft)
            showCfUpdateDialog = false
          },
        ) { Text("Update") }
      },
      dismissButton = {
        TextButton(onClick = { showCfUpdateDialog = false }) { Text("Cancel") }
      },
    )
  }

  // Rename Second Factor Dialog
  renameTarget?.let { (kind, id, _) ->
    AlertDialog(
      onDismissRequest = { renameTarget = null },
      title = { Text(if (kind == "passkey") "Rename Passkey" else "Rename Authenticator") },
      text = {
        OutlinedTextField(
          value = renameDraft,
          onValueChange = { renameDraft = it },
          label = { Text("Device Label") },
          singleLine = true,
        )
      },
      confirmButton = {
        Button(
          onClick = {
            if (renameDraft.isNotBlank()) {
              viewModel.renameSecondFactor(kind, id, renameDraft.trim())
            }
            renameTarget = null
          },
          enabled = renameDraft.isNotBlank(),
        ) { Text("Save") }
      },
      dismissButton = {
        TextButton(onClick = { renameTarget = null }) { Text("Cancel") }
      },
    )
  }
}

@Composable
private fun WorkerScriptViewerDialog(
  scriptData: WorkerScriptData,
  onCopy: () -> Unit,
  onShare: () -> Unit,
  onDismiss: () -> Unit,
) {
  val colors = EdgeTheme.colors
  Dialog(
    onDismissRequest = onDismiss,
    properties = DialogProperties(usePlatformDefaultWidth = false),
  ) {
    Surface(modifier = Modifier.fillMaxSize(), color = colors.background) {
      Column(
        modifier = Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
      ) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Column(modifier = Modifier.weight(1f)) {
            Text("Generated Worker JS", style = MaterialTheme.typography.titleLarge, color = colors.textPrimary)
            scriptData.scriptName?.let { Text(it, style = EdgeMonoStyles.code, color = colors.accentBlue) }
          }
          Row {
            IconButton(onClick = onCopy) {
              Icon(Icons.Rounded.ContentCopy, contentDescription = "Copy Worker JS")
            }
            IconButton(onClick = onShare) {
              Icon(Icons.Rounded.Share, contentDescription = "Share Worker JS")
            }
            IconButton(onClick = onDismiss) {
              Icon(Icons.Rounded.Close, contentDescription = "Close viewer")
            }
          }
        }
        Box(
          modifier =
            Modifier
              .weight(1f)
              .fillMaxWidth()
              .clip(RoundedCornerShape(14.dp))
              .background(colors.surface2)
              .verticalScroll(rememberScrollState())
              .horizontalScroll(rememberScrollState())
              .padding(14.dp),
        ) {
          Text(
            text = scriptData.sourceCode.ifBlank { "// No worker script source returned." },
            style = EdgeMonoStyles.code,
            color = colors.textPrimary,
          )
        }
      }
    }
  }
}
