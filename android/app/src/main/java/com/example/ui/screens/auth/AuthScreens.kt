package com.example.ui.screens.auth

import android.app.Activity
import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.ui.components.*
import com.example.ui.theme.EdgeMonoStyles
import com.example.ui.theme.EdgeTheme

@Composable
fun SplashGateScreen() {
  val colors = EdgeTheme.colors
  val infiniteTransition = rememberInfiniteTransition(label = "splash_pulse")
  val scale by
    infiniteTransition.animateFloat(
      initialValue = 0.95f,
      targetValue = 1.05f,
      animationSpec =
        infiniteRepeatable(
          animation = tween(1100, easing = FastOutSlowInEasing),
          repeatMode = RepeatMode.Reverse,
        ),
      label = "logo_scale",
    )

  Box(
    modifier =
      Modifier
        .fillMaxSize()
        .background(colors.background)
        .windowInsetsPadding(WindowInsets.safeDrawing),
    contentAlignment = Alignment.Center,
  ) {
    Column(
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
      EdgeBalancerLogoMark(
        size = 76.dp,
        modifier = Modifier.scale(scale),
      )
      EdgeBalancerWordmark(fontSize = 26.sp)
      Text(
        text = "Cloudflare Worker Control Plane",
        style = MaterialTheme.typography.bodyMedium,
        color = colors.textSecondary,
      )
      Spacer(modifier = Modifier.height(6.dp))
      LinearProgressIndicator(
        modifier = Modifier.width(140.dp).height(3.dp).clip(CircleShape),
        color = colors.accentBlue,
        trackColor = colors.surface3,
      )
    }
  }
}

@Composable
fun LoginScreen(
  uiState: AuthUiState,
  onToggleDpdp: (Boolean) -> Unit,
  onGoogleSignIn: (Activity) -> Unit,
  onGitHubSignIn: (Activity) -> Unit,
) {
  val colors = EdgeTheme.colors
  val context = LocalContext.current
  val activity = context as? Activity
  val haptic = LocalHapticFeedback.current

  var heroVisible by remember { mutableStateOf(false) }
  LaunchedEffect(Unit) { heroVisible = true }

  Column(
    modifier =
      Modifier
        .fillMaxSize()
        .background(colors.background)
        .windowInsetsPadding(WindowInsets.safeDrawing)
        .verticalScroll(rememberScrollState())
        .padding(horizontal = 24.dp, vertical = 20.dp),
    horizontalAlignment = Alignment.CenterHorizontally,
    verticalArrangement = Arrangement.Center,
  ) {
    AnimatedVisibility(
      visible = heroVisible,
      enter =
        fadeIn(spring(stiffness = Spring.StiffnessMediumLow)) +
          slideInVertically(
            spring(dampingRatio = Spring.DampingRatioLowBouncy, stiffness = Spring.StiffnessMediumLow),
          ) { it / 16 },
    ) {
      Column(
        modifier = Modifier.fillMaxWidth().widthIn(max = 460.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(20.dp),
      ) {
        Spacer(modifier = Modifier.height(8.dp))

        // Crisp Brand Header
        Column(
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
          Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
          ) {
            EdgeBalancerLogoMark(size = 42.dp)
            EdgeBalancerWordmark(fontSize = 25.sp)
          }
          Text(
            text = "Edge traffic orchestration,\nbuilt for Cloudflare Workers.",
            style = MaterialTheme.typography.headlineMedium,
            color = colors.textPrimary,
            textAlign = TextAlign.Center,
          )
          Text(
            text = "Deploy multi-origin Load Balancers, programmable API Gateways, and AI-generated edge policies from one clean control plane.",
            style = MaterialTheme.typography.bodyMedium,
            color = colors.textSecondary,
            textAlign = TextAlign.Center,
          )
        }

        // Minimalist Apple-style Platform Card
        StaticEdgeCard(
          containerColor = colors.surface1,
          borderColor = colors.border,
          cornerRadius = 20.dp,
          contentPadding = PaddingValues(18.dp),
        ) {
          Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
            uiState.publicStats?.let { stats ->
              Row(
                modifier =
                  Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(colors.surface2)
                    .border(1.dp, colors.border, RoundedCornerShape(14.dp))
                    .padding(vertical = 12.dp, horizontal = 8.dp),
                horizontalArrangement = Arrangement.SpaceEvenly,
              ) {
                StatChip(label = "Workers", value = formatCompactNumber(stats.scriptsDeployed))
                StatChip(label = "Balancers", value = formatCompactNumber(stats.activeBalancers))
                StatChip(label = "Gateways", value = formatCompactNumber(stats.activeGateways))
              }
            }

            // DPDP Consent
            Surface(
              onClick = { onToggleDpdp(!uiState.dpdpAccepted) },
              shape = RoundedCornerShape(14.dp),
              color = colors.surface2,
              border =
                BorderStroke(
                  width = 1.dp,
                  color = if (uiState.dpdpAccepted) colors.accentBlue.copy(alpha = 0.45f) else colors.border,
                ),
            ) {
              Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
              ) {
                Checkbox(
                  checked = uiState.dpdpAccepted,
                  onCheckedChange = onToggleDpdp,
                  modifier = Modifier.testTag("dpdp_consent_checkbox"),
                )
                Column(modifier = Modifier.weight(1f)) {
                  Text(
                    text = "DPDP Privacy Consent (v1.0)",
                    style = MaterialTheme.typography.titleSmall,
                    color = colors.textPrimary,
                  )
                  Text(
                    text = "I consent to EdgeBalancer processing my account identity and encrypted session cookies to manage Cloudflare Workers.",
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.textSecondary,
                  )
                }
              }
            }

            // Error banner
            AnimatedVisibility(visible = uiState.errorMessage != null) {
              Surface(
                shape = RoundedCornerShape(12.dp),
                color = colors.red.copy(alpha = 0.08f),
                border = BorderStroke(1.dp, colors.red.copy(alpha = 0.25f)),
                modifier = Modifier.fillMaxWidth(),
              ) {
                Row(
                  modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                  verticalAlignment = Alignment.CenterVertically,
                  horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                  Icon(Icons.Rounded.ErrorOutline, contentDescription = null, tint = colors.red, modifier = Modifier.size(18.dp))
                  Text(
                    text = uiState.errorMessage.orEmpty(),
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.red,
                  )
                }
              }
            }

            // Official Google Sign-In Button
            OutlinedButton(
              onClick = {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                if (activity != null) onGoogleSignIn(activity)
              },
              enabled = !uiState.isBusy,
              modifier = Modifier.fillMaxWidth().height(52.dp).testTag("google_signin_button"),
              shape = RoundedCornerShape(14.dp),
              border = BorderStroke(1.dp, Color(0xFFE5E7EB)),
              colors =
                ButtonDefaults.outlinedButtonColors(
                  containerColor = Color(0xFFFFFFFF),
                  contentColor = Color(0xFF1D1D1F),
                  disabledContainerColor = Color(0xFFF5F5F7),
                  disabledContentColor = Color(0xFF86868B),
                ),
            ) {
              if (uiState.isBusy) {
                CircularProgressIndicator(modifier = Modifier.size(18.dp), color = Color(0xFF0071E3), strokeWidth = 2.dp)
                Spacer(modifier = Modifier.width(10.dp))
              } else {
                Image(
                  painter = painterResource(id = R.drawable.ic_google_logo),
                  contentDescription = "Google",
                  modifier = Modifier.size(20.dp),
                )
                Spacer(modifier = Modifier.width(10.dp))
              }
              Text(
                text = "Continue with Google",
                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
                color = Color(0xFF1D1D1F),
              )
            }

            // Official GitHub Sign-In Button
            val githubBg = if (colors.isDark) Color(0xFF24292F) else Color(0xFF1D1D1F)
            Button(
              onClick = {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                if (activity != null) onGitHubSignIn(activity)
              },
              enabled = !uiState.isBusy,
              modifier = Modifier.fillMaxWidth().height(52.dp).testTag("github_signin_button"),
              shape = RoundedCornerShape(14.dp),
              border = if (colors.isDark) BorderStroke(1.dp, colors.border) else null,
              colors =
                ButtonDefaults.buttonColors(
                  containerColor = githubBg,
                  contentColor = Color.White,
                  disabledContainerColor = githubBg.copy(alpha = 0.55f),
                  disabledContentColor = Color.White.copy(alpha = 0.7f),
                ),
            ) {
              Icon(
                painter = painterResource(id = R.drawable.ic_github_octocat),
                contentDescription = "GitHub",
                tint = Color.White,
                modifier = Modifier.size(20.dp),
              )
              Spacer(modifier = Modifier.width(10.dp))
              Text(
                text = "Continue with GitHub",
                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
                color = Color.White,
              )
            }
          }
        }

        Spacer(modifier = Modifier.height(8.dp))
      }
    }
  }
}

@Composable
private fun StatChip(label: String, value: String) {
  val colors = EdgeTheme.colors
  Column(horizontalAlignment = Alignment.CenterHorizontally) {
    Text(text = value, style = MaterialTheme.typography.titleMedium, color = colors.textPrimary)
    Text(text = label, style = MaterialTheme.typography.labelSmall, color = colors.textTertiary)
  }
}

@Composable
fun TwoFactorChallengeScreen(
  stage: AuthStage.TwoFactorChallenge,
  uiState: AuthUiState,
  onTotpChange: (String) -> Unit,
  onVerifyTotp: () -> Unit,
  onUsePasskey: (Activity) -> Unit,
  onSwitchMethod: (String) -> Unit,
  onBackToLogin: () -> Unit,
) {
  val colors = EdgeTheme.colors
  val context = LocalContext.current
  val activity = context as? Activity
  val haptic = LocalHapticFeedback.current

  Column(
    modifier =
      Modifier
        .fillMaxSize()
        .background(colors.background)
        .windowInsetsPadding(WindowInsets.safeDrawing)
        .padding(24.dp),
    horizontalAlignment = Alignment.CenterHorizontally,
    verticalArrangement = Arrangement.Center,
  ) {
    Column(
      modifier = Modifier.fillMaxWidth().widthIn(max = 460.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
      Surface(
        shape = CircleShape,
        color = colors.accentBlue.copy(alpha = 0.14f),
        modifier = Modifier.size(64.dp),
      ) {
        Box(contentAlignment = Alignment.Center) {
          Icon(
            Icons.Rounded.VerifiedUser,
            contentDescription = null,
            tint = colors.accentBlue,
            modifier = Modifier.size(32.dp),
          )
        }
      }

      Text(
        text = "Two-Factor Verification",
        style = MaterialTheme.typography.headlineMedium,
        color = colors.textPrimary,
      )
      Text(
        text = "Verify your identity to unlock your EdgeBalancer session.",
        style = MaterialTheme.typography.bodyMedium,
        color = colors.textSecondary,
        textAlign = TextAlign.Center,
      )

      if (stage.methods.size > 1) {
        SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
          stage.methods.forEachIndexed { index, method ->
            SegmentedButton(
              selected = uiState.activeChallengeMethod == method,
              onClick = { onSwitchMethod(method) },
              shape = SegmentedButtonDefaults.itemShape(index = index, count = stage.methods.size),
            ) {
              Text(if (method == "passkey") "Passkey" else "Authenticator")
            }
          }
        }
      }

      AnimatedVisibility(visible = uiState.errorMessage != null) {
        StaticEdgeCard(
          containerColor = colors.red.copy(alpha = 0.1f),
          borderColor = colors.red.copy(alpha = 0.3f),
        ) {
          Text(uiState.errorMessage.orEmpty(), style = MaterialTheme.typography.bodySmall, color = colors.red)
        }
      }

      if (uiState.activeChallengeMethod == "passkey") {
        StaticEdgeCard(containerColor = colors.surface1) {
          Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(14.dp),
            modifier = Modifier.fillMaxWidth(),
          ) {
            Icon(
              Icons.Rounded.Fingerprint,
              contentDescription = null,
              tint = colors.accentBlue,
              modifier = Modifier.size(48.dp),
            )
            Text(
              "Authenticate with your device Passkey via Credential Manager.",
              style = MaterialTheme.typography.bodyMedium,
              color = colors.textSecondary,
              textAlign = TextAlign.Center,
            )
            Button(
              onClick = {
                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                if (activity != null) onUsePasskey(activity)
              },
              enabled = !uiState.isBusy,
              modifier = Modifier.fillMaxWidth().height(52.dp).testTag("passkey_verify_button"),
              shape = RoundedCornerShape(14.dp),
            ) {
              if (uiState.isBusy) {
                CircularProgressIndicator(modifier = Modifier.size(20.dp), color = Color.White, strokeWidth = 2.dp)
                Spacer(modifier = Modifier.width(8.dp))
              }
              Text("Use Passkey")
            }
          }
        }
      } else {
        StaticEdgeCard(containerColor = colors.surface1) {
          Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Text(
              "6-Digit Authenticator Code",
              style = MaterialTheme.typography.titleSmall,
              color = colors.textPrimary,
            )
            OtpDigitInput(
              value = uiState.totpCode,
              onValueChange = {
                onTotpChange(it)
                if (it.length == 6) {
                  haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                }
              },
              isError = uiState.errorMessage != null,
              modifier = Modifier.testTag("totp_otp_input"),
            )
            Button(
              onClick = onVerifyTotp,
              enabled = !uiState.isBusy && uiState.totpCode.length == 6,
              modifier = Modifier.fillMaxWidth().height(52.dp).testTag("verify_totp_button"),
              shape = RoundedCornerShape(14.dp),
            ) {
              if (uiState.isBusy) {
                CircularProgressIndicator(modifier = Modifier.size(20.dp), color = Color.White, strokeWidth = 2.dp)
                Spacer(modifier = Modifier.width(8.dp))
              }
              Text("Verify & Continue")
            }
          }
        }
      }

      TextButton(onClick = onBackToLogin, modifier = Modifier.height(48.dp)) {
        Text("Cancel & Return to Sign In", color = colors.textSecondary)
      }
    }
  }
}

@Composable
fun CloudflareOnboardingScreen(
  uiState: AuthUiState,
  onAccountIdChange: (String) -> Unit,
  onApiTokenChange: (String) -> Unit,
  onSaveManual: () -> Unit,
  onStartOAuth: ((String) -> Unit) -> Unit,
  onRefreshOAuthStatus: () -> Unit,
  onLogout: () -> Unit,
) {
  val colors = EdgeTheme.colors
  val context = LocalContext.current
  var selectedTab by remember { mutableIntStateOf(0) }
  var showToken by remember { mutableStateOf(false) }

  val accountIdValid = remember(uiState.cfAccountId) {
    Regex("^[a-fA-F0-9]{32}$").matches(uiState.cfAccountId.trim())
  }
  val tokenValid = remember(uiState.cfApiToken) { uiState.cfApiToken.trim().length >= 40 }

  Column(
    modifier =
      Modifier
        .fillMaxSize()
        .background(colors.background)
        .windowInsetsPadding(WindowInsets.safeDrawing)
        .verticalScroll(rememberScrollState())
        .padding(24.dp),
    horizontalAlignment = Alignment.CenterHorizontally,
  ) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Column {
        Text("Connect Cloudflare", style = MaterialTheme.typography.headlineMedium, color = colors.textPrimary)
        Text("Required to deploy Workers & routes", style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
      }
      IconButton(onClick = onLogout) {
        Icon(Icons.AutoMirrored.Rounded.Logout, contentDescription = "Sign out", tint = colors.textSecondary)
      }
    }

    Spacer(modifier = Modifier.height(20.dp))

    Column(
      modifier = Modifier.fillMaxWidth().widthIn(max = 520.dp),
      verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
      SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
        SegmentedButton(
          selected = selectedTab == 0,
          onClick = { selectedTab = 0 },
          shape = SegmentedButtonDefaults.itemShape(index = 0, count = 2),
        ) {
          Text("Cloudflare OAuth")
        }
        SegmentedButton(
          selected = selectedTab == 1,
          onClick = { selectedTab = 1 },
          shape = SegmentedButtonDefaults.itemShape(index = 1, count = 2),
        ) {
          Text("Manual API Token")
        }
      }

      AnimatedVisibility(visible = uiState.errorMessage != null) {
        StaticEdgeCard(
          containerColor = colors.red.copy(alpha = 0.1f),
          borderColor = colors.red.copy(alpha = 0.3f),
        ) {
          Text(uiState.errorMessage.orEmpty(), style = MaterialTheme.typography.bodySmall, color = colors.red)
        }
      }

      AnimatedVisibility(visible = uiState.infoMessage != null) {
        StaticEdgeCard(
          containerColor = colors.accentBlue.copy(alpha = 0.1f),
          borderColor = colors.accentBlue.copy(alpha = 0.3f),
        ) {
          Text(uiState.infoMessage.orEmpty(), style = MaterialTheme.typography.bodySmall, color = colors.accentBlue)
        }
      }

      if (selectedTab == 0) {
        StaticEdgeCard(containerColor = colors.surface1) {
          Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Row(
              verticalAlignment = Alignment.CenterVertically,
              horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
              Surface(
                shape = CircleShape,
                color = colors.orange.copy(alpha = 0.15f),
                modifier = Modifier.size(44.dp),
              ) {
                Box(contentAlignment = Alignment.Center) {
                  Icon(Icons.Rounded.CloudQueue, contentDescription = null, tint = colors.orange)
                }
              }
              Column {
                Text("One-Click OAuth", style = MaterialTheme.typography.titleMedium, color = colors.textPrimary)
                Text("Recommended for zero-copy setup", style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
              }
            }
            Text(
              "EdgeBalancer opens Cloudflare's official OAuth screen in Chrome Custom Tabs. Your credentials stay encrypted server-side.",
              style = MaterialTheme.typography.bodyMedium,
              color = colors.textSecondary,
            )
            Button(
              onClick = {
                onStartOAuth { url ->
                  val customTabs = CustomTabsIntent.Builder().setShowTitle(true).build()
                  customTabs.launchUrl(context, Uri.parse(url))
                }
              },
              enabled = !uiState.isBusy,
              modifier = Modifier.fillMaxWidth().height(52.dp).testTag("cf_oauth_button"),
              shape = RoundedCornerShape(14.dp),
            ) {
              Icon(Icons.Rounded.OpenInBrowser, contentDescription = null)
              Spacer(modifier = Modifier.width(8.dp))
              Text("Connect via Cloudflare OAuth")
            }
            if (uiState.cfOAuthPending) {
              OutlinedButton(
                onClick = onRefreshOAuthStatus,
                enabled = !uiState.isBusy,
                modifier = Modifier.fillMaxWidth().height(48.dp),
                shape = RoundedCornerShape(14.dp),
              ) {
                Icon(Icons.Rounded.Refresh, contentDescription = null)
                Spacer(modifier = Modifier.width(8.dp))
                Text("I've Completed Authorization")
              }
            }
          }
        }
      } else {
        StaticEdgeCard(containerColor = colors.surface1) {
          Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Text("Manual API Token", style = MaterialTheme.typography.titleMedium, color = colors.textPrimary)
            Text(
              "Create an API Token in Cloudflare Dashboard with Workers Scripts (Edit), Workers Routes (Edit), and Zone (Read) permissions.",
              style = MaterialTheme.typography.bodySmall,
              color = colors.textSecondary,
            )
            OutlinedTextField(
              value = uiState.cfAccountId,
              onValueChange = onAccountIdChange,
              label = { Text("Cloudflare Account ID (32-char hex)") },
              textStyle = EdgeMonoStyles.code,
              singleLine = true,
              isError = uiState.cfAccountId.isNotBlank() && !accountIdValid,
              supportingText = {
                if (uiState.cfAccountId.isNotBlank() && !accountIdValid) {
                  Text("Must be exactly 32 hexadecimal characters")
                }
              },
              modifier = Modifier.fillMaxWidth().testTag("cf_account_id_input"),
            )
            OutlinedTextField(
              value = uiState.cfApiToken,
              onValueChange = onApiTokenChange,
              label = { Text("Cloudflare API Token (>= 40 chars)") },
              textStyle = EdgeMonoStyles.code,
              singleLine = true,
              visualTransformation = if (showToken) VisualTransformation.None else PasswordVisualTransformation(),
              trailingIcon = {
                IconButton(onClick = { showToken = !showToken }) {
                  Icon(
                    if (showToken) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                    contentDescription = "Toggle token visibility",
                  )
                }
              },
              isError = uiState.cfApiToken.isNotBlank() && !tokenValid,
              supportingText = {
                if (uiState.cfApiToken.isNotBlank() && !tokenValid) {
                  Text("Token must be at least 40 characters")
                }
              },
              modifier = Modifier.fillMaxWidth().testTag("cf_api_token_input"),
            )
            Button(
              onClick = onSaveManual,
              enabled = !uiState.isBusy && accountIdValid && tokenValid,
              modifier = Modifier.fillMaxWidth().height(52.dp).testTag("cf_save_credentials_button"),
              shape = RoundedCornerShape(14.dp),
            ) {
              if (uiState.isBusy) {
                CircularProgressIndicator(modifier = Modifier.size(20.dp), color = Color.White, strokeWidth = 2.dp)
                Spacer(modifier = Modifier.width(8.dp))
              }
              Text("Verify & Save Credentials")
            }
          }
        }
      }
    }
  }
}
