package com.example

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.animation.*
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.example.data.local.ThemePreference
import com.example.ui.screens.ai.AiAgentScreen
import com.example.ui.screens.auth.*
import com.example.ui.screens.gateways.GatewaysScreen
import com.example.ui.screens.loadbalancers.LoadBalancersScreen
import com.example.ui.screens.overview.OverviewScreen
import com.example.ui.screens.settings.SettingsScreen
import com.example.ui.theme.EdgeBalancerTheme
import com.example.ui.theme.EdgeTheme
import dagger.hilt.android.AndroidEntryPoint
import kotlinx.serialization.Serializable

@Serializable data object OverviewRoute
@Serializable data object BalancersRoute
@Serializable data object GatewaysRoute
@Serializable data object AiAgentRoute
@Serializable data object SettingsRoute

private data class NavTabItem<T : Any>(
  val route: T,
  val label: String,
  val selectedIcon: ImageVector,
  val unselectedIcon: ImageVector,
  val tag: String,
)

@AndroidEntryPoint
class MainActivity : ComponentActivity() {

  private val authViewModel: AuthViewModel by viewModels()

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()
    handleOAuthRedirect(intent)

    setContent {
      val authState by authViewModel.uiState.collectAsStateWithLifecycle()
      val isDark =
        when (authState.themePreference) {
          ThemePreference.SYSTEM -> isSystemInDarkTheme()
          ThemePreference.LIGHT -> false
          ThemePreference.DARK -> true
        }

      EdgeBalancerTheme(darkTheme = isDark) {
        Surface(
          modifier = Modifier.fillMaxSize(),
          color = EdgeTheme.colors.background,
        ) {
          AnimatedContent(
            targetState = authState.stage,
            transitionSpec = {
              (fadeIn(spring(stiffness = Spring.StiffnessMediumLow)) +
                slideInHorizontally(spring(dampingRatio = Spring.DampingRatioNoBouncy, stiffness = Spring.StiffnessMediumLow)) { it / 12 }) togetherWith
                fadeOut(spring(stiffness = Spring.StiffnessMediumLow))
            },
            label = "auth_stage_transition",
          ) { stage ->
            when (stage) {
              AuthStage.Splash -> SplashGateScreen()
              AuthStage.Login ->
                LoginScreen(
                  uiState = authState,
                  onToggleDpdp = authViewModel::toggleDpdpConsent,
                  onGoogleSignIn = authViewModel::signInWithGoogle,
                  onGitHubSignIn = authViewModel::signInWithGitHub,
                )
              is AuthStage.TwoFactorChallenge ->
                TwoFactorChallengeScreen(
                  stage = stage,
                  uiState = authState,
                  onTotpChange = authViewModel::updateTotpCode,
                  onVerifyTotp = authViewModel::verifyTotpCode,
                  onUsePasskey = authViewModel::verifyWithPasskey,
                  onSwitchMethod = authViewModel::switchChallengeMethod,
                  onBackToLogin = authViewModel::logout,
                )
              is AuthStage.CloudflareOnboarding ->
                CloudflareOnboardingScreen(
                  uiState = authState,
                  onAccountIdChange = authViewModel::updateCloudflareAccountId,
                  onApiTokenChange = authViewModel::updateCloudflareApiToken,
                  onSaveManual = authViewModel::saveManualCloudflareCredentials,
                  onStartOAuth = authViewModel::startCloudflareOAuth,
                  onRefreshOAuthStatus = authViewModel::refreshSessionAfterCloudflare,
                  onLogout = authViewModel::logout,
                )
              is AuthStage.Authenticated ->
                EdgeBalancerMainShell(
                  onSignOut = authViewModel::logout,
                )
            }
          }
        }
      }
    }
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    handleOAuthRedirect(intent)
  }

  private fun handleOAuthRedirect(intent: Intent?) {
    val data = intent?.data ?: return
    if (data.scheme == "edgebalancer" && data.host == "oauth") {
      authViewModel.refreshSessionAfterCloudflare()
    }
  }
}

@Composable
private fun EdgeBalancerMainShell(
  onSignOut: () -> Unit,
) {
  val colors = EdgeTheme.colors
  val navController = rememberNavController()
  val navBackStackEntry by navController.currentBackStackEntryAsState()
  val currentDestination = navBackStackEntry?.destination

  var createLbTrigger by remember { mutableStateOf(false) }
  var createGwTrigger by remember { mutableStateOf(false) }
  var openBillingTrigger by remember { mutableStateOf(false) }

  val tabs =
    remember {
      listOf(
        NavTabItem(OverviewRoute, "Overview", Icons.Rounded.Dashboard, Icons.Outlined.Dashboard, "nav_overview"),
        NavTabItem(BalancersRoute, "Balancers", Icons.Rounded.Hub, Icons.Outlined.Hub, "nav_balancers"),
        NavTabItem(GatewaysRoute, "Gateways", Icons.Rounded.Security, Icons.Outlined.Security, "nav_gateways"),
        NavTabItem(AiAgentRoute, "AI Agent", Icons.Rounded.AutoAwesome, Icons.Outlined.AutoAwesome, "nav_ai"),
        NavTabItem(SettingsRoute, "Settings", Icons.Rounded.Tune, Icons.Outlined.Tune, "nav_settings"),
      )
    }

  fun navigateToTab(route: Any) {
    navController.navigate(route) {
      popUpTo(navController.graph.findStartDestination().id) { saveState = true }
      launchSingleTop = true
      restoreState = true
    }
  }

  BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
    val useRail = maxWidth >= 600.dp

    Row(modifier = Modifier.fillMaxSize()) {
      if (useRail) {
        NavigationRail(
          containerColor = colors.surface1,
          windowInsets = WindowInsets.safeDrawing.only(WindowInsetsSides.Vertical + WindowInsetsSides.Start),
        ) {
          Spacer(modifier = Modifier.height(12.dp))
          tabs.forEach { tab ->
            val selected = currentDestination?.hasRoute(tab.route::class) == true
            NavigationRailItem(
              selected = selected,
              onClick = { navigateToTab(tab.route) },
              icon = {
                Icon(
                  imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
                  contentDescription = tab.label,
                )
              },
              label = { Text(tab.label) },
              modifier = Modifier.testTag(tab.tag),
            )
          }
        }
      }

      Scaffold(
        modifier = Modifier.weight(1f),
        containerColor = colors.background,
        contentWindowInsets = WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal),
        bottomBar = {
          if (!useRail) {
            NavigationBar(
              containerColor = colors.surface1,
              windowInsets = WindowInsets.navigationBars,
            ) {
              tabs.forEach { tab ->
                val selected = currentDestination?.hasRoute(tab.route::class) == true
                NavigationBarItem(
                  selected = selected,
                  onClick = { navigateToTab(tab.route) },
                  icon = {
                    Icon(
                      imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
                      contentDescription = tab.label,
                    )
                  },
                  label = { Text(tab.label, maxLines = 1) },
                  modifier = Modifier.testTag(tab.tag),
                )
              }
            }
          }
        },
      ) { innerPadding ->
        NavHost(
          navController = navController,
          startDestination = OverviewRoute,
          modifier = Modifier.fillMaxSize().padding(innerPadding),
          enterTransition = {
            fadeIn(spring(stiffness = Spring.StiffnessMediumLow)) +
              slideInHorizontally(spring(dampingRatio = Spring.DampingRatioNoBouncy, stiffness = Spring.StiffnessMediumLow)) { it / 18 }
          },
          exitTransition = { fadeOut(spring(stiffness = Spring.StiffnessMediumLow)) },
        ) {
          composable<OverviewRoute> {
            OverviewScreen(
              onNavigateToBalancers = { navigateToTab(BalancersRoute) },
              onNavigateToGateways = { navigateToTab(GatewaysRoute) },
              onNavigateToAi = { navigateToTab(AiAgentRoute) },
              onCreateLoadBalancer = {
                createLbTrigger = true
                navigateToTab(BalancersRoute)
              },
              onCreateGateway = {
                createGwTrigger = true
                navigateToTab(GatewaysRoute)
              },
            )
          }
          composable<BalancersRoute> {
            LoadBalancersScreen(
              openCreateTrigger = createLbTrigger,
              onConsumeCreateTrigger = { createLbTrigger = false },
            )
          }
          composable<GatewaysRoute> {
            GatewaysScreen(
              openCreateTrigger = createGwTrigger,
              onConsumeCreateTrigger = { createGwTrigger = false },
            )
          }
          composable<AiAgentRoute> {
            AiAgentScreen(
              onNavigateToUpgrade = {
                openBillingTrigger = true
                navigateToTab(SettingsRoute)
              },
              onOpenLoadBalancers = { navigateToTab(BalancersRoute) },
            )
          }
          composable<SettingsRoute> {
            SettingsScreen(
              openBillingTrigger = openBillingTrigger,
              onConsumeBillingTrigger = { openBillingTrigger = false },
              onSignOut = onSignOut,
            )
          }
        }
      }
    }
  }
}
