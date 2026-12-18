package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Security
import com.example.data.local.ThemePreference
import com.example.data.model.DeploymentSession
import com.example.data.model.Gateway
import com.example.data.model.User
import com.example.ui.components.EmptyStatePanel
import com.example.ui.components.PauseModeBottomSheet
import com.example.ui.screens.auth.AuthUiState
import com.example.ui.screens.auth.LoginScreen
import com.example.ui.screens.gateways.GatewaysUiState
import com.example.ui.screens.settings.SettingsUiState
import com.example.ui.theme.EdgeBalancerTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class EdgeBalancerFeatureTests {

  @get:Rule
  val composeRule = createComposeRule()

  @Test
  fun `gateway ui state filters by status and search query`() {
    val activeGw =
      Gateway(
        id = "gw-1",
        name = "edge-auth-gw",
        domain = "nexoral.in",
        subdomain = "auth",
        status = "active",
      )
    val pausedGw =
      Gateway(
        id = "gw-2",
        name = "billing-gw",
        domain = "nexoral.in",
        subdomain = "pay",
        status = "paused",
      )

    val allState = GatewaysUiState(items = listOf(activeGw, pausedGw))
    assertEquals(2, allState.filteredItems.size)

    val activeOnly = allState.copy(statusFilter = "active")
    assertEquals(listOf("gw-1"), activeOnly.filteredItems.map { it.id })

    val pausedOnly = allState.copy(statusFilter = "paused")
    assertEquals(listOf("gw-2"), pausedOnly.filteredItems.map { it.id })

    val domainSearch = allState.copy(searchQuery = "auth.nexoral")
    assertEquals(listOf("gw-1"), domainSearch.filteredItems.map { it.id })
  }

  @Test
  fun `user pro access and session display helpers resolve correctly`() {
    val freeUser = User(id = "u1", plan = "free", isPro = false)
    val proUser = User(id = "u2", plan = "pro-annual", isPro = false)
    assertFalse(freeUser.hasProAccess)
    assertTrue(proUser.hasProAccess)

    val session =
      DeploymentSession(
        id = "sess-123",
        resourceType = "gateway",
        name = "core-api-gw",
        fullDomain = "api.nexoral.in",
        active = true,
      )
    assertEquals("core-api-gw", session.displayTitle)
    assertEquals("Gateway", session.displayKind)
  }

  @Test
  fun `empty state panel renders and invokes action callback`() {
    var clicked = false
    composeRule.setContent {
      EdgeBalancerTheme(darkTheme = false) {
        EmptyStatePanel(
          icon = Icons.Rounded.Security,
          title = "No API Gateways yet",
          subtitle = "Deploy your first Cloudflare Worker Gateway.",
          actionLabel = "Create API Gateway",
          onAction = { clicked = true },
        )
      }
    }
    composeRule.waitForIdle()
    composeRule.onNodeWithText("No API Gateways yet").assertIsDisplayed()
    composeRule.onNodeWithText("Create API Gateway").performClick()
    assertTrue(clicked)
  }

  @Test
  fun `pause mode bottom sheet emits selected mode`() {
    var selectedMode: String? = null
    composeRule.setContent {
      EdgeBalancerTheme(darkTheme = true) {
        PauseModeBottomSheet(
          resourceName = "core-gw",
          onDismiss = {},
          onSelectMode = { selectedMode = it },
        )
      }
    }
    composeRule.waitForIdle()
    composeRule.onNodeWithText("Keep Domain (503 Maintenance)").performClick()
    assertEquals("keep-domain", selectedMode)
  }

  @Test
  fun `default theme preference is light mode across viewmodels`() {
    assertEquals(ThemePreference.LIGHT, AuthUiState().themePreference)
    assertEquals(ThemePreference.LIGHT, SettingsUiState().themePreference)
  }

  @Test
  fun `login screen displays wordmark and auth buttons without api endpoint button`() {
    composeRule.setContent {
      EdgeBalancerTheme(darkTheme = false) {
        LoginScreen(
          uiState = AuthUiState(),
          onToggleDpdp = {},
          onGoogleSignIn = {},
          onGitHubSignIn = {},
        )
      }
    }
    composeRule.waitForIdle()
    composeRule.onNodeWithContentDescription("EdgeBalancer logo mark").assertIsDisplayed()
    composeRule.onNodeWithText("edge/balancer").assertIsDisplayed()
    composeRule.onNodeWithText("Continue with Google").assertIsDisplayed()
    composeRule.onNodeWithText("Continue with GitHub").assertIsDisplayed()
    composeRule.onNodeWithText("Configure API Endpoint").assertDoesNotExist()
  }
}
