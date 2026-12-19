package com.example.ui.screens.auth

import android.app.Activity
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.local.AppPreferences
import com.example.data.local.ThemePreference
import com.example.data.model.PublicStats
import com.example.data.model.User
import com.example.data.remote.CredentialAuthHelper
import com.example.data.remote.SessionEvent
import com.example.data.remote.SessionEventBus
import com.example.data.repository.AccountRepository
import com.example.data.repository.AuthRepository
import com.example.data.repository.CloudflareRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import javax.inject.Inject

sealed interface AuthStage {
  data object Splash : AuthStage
  data object Login : AuthStage
  data class TwoFactorChallenge(
    val methods: List<String>,
    val preferred: String?,
  ) : AuthStage
  data class CloudflareOnboarding(val user: User) : AuthStage
  data class Authenticated(val user: User) : AuthStage
}

data class AuthUiState(
  val stage: AuthStage = AuthStage.Splash,
  val isBusy: Boolean = false,
  val errorMessage: String? = null,
  val infoMessage: String? = null,
  val dpdpAccepted: Boolean = false,
  val publicStats: PublicStats? = null,
  val totpCode: String = "",
  val activeChallengeMethod: String = "totp",
  val cfAccountId: String = "",
  val cfApiToken: String = "",
  val cfOAuthPending: Boolean = false,
  val themePreference: ThemePreference = ThemePreference.LIGHT,
)

@HiltViewModel
class AuthViewModel @Inject constructor(
  private val authRepository: AuthRepository,
  private val cloudflareRepository: CloudflareRepository,
  private val accountRepository: AccountRepository,
  private val credentialAuthHelper: CredentialAuthHelper,
  private val sessionEventBus: SessionEventBus,
  private val appPreferences: AppPreferences,
) : ViewModel() {

  private val _uiState = MutableStateFlow(AuthUiState())
  val uiState: StateFlow<AuthUiState> = _uiState.asStateFlow()

  val currentUser: StateFlow<User?> = authRepository.currentUser

  init {
    observeSessionEvents()
    observePreferences()
    observeUserChanges()
    checkExistingSession()
    loadPublicStats()
  }

  private fun observePreferences() {
    viewModelScope.launch {
      appPreferences.themePreference.collect { pref ->
        _uiState.update { it.copy(themePreference = pref) }
      }
    }
  }

  private fun observeSessionEvents() {
    viewModelScope.launch {
      sessionEventBus.events.collect { event ->
        when (event) {
          SessionEvent.Unauthorized -> {
            authRepository.clearLocalSession()
            _uiState.update {
              it.copy(
                stage = AuthStage.Login,
                isBusy = false,
                errorMessage = "Your session expired. Please sign in again.",
              )
            }
          }
          is SessionEvent.RateLimited -> {
            _uiState.update { it.copy(errorMessage = event.message) }
          }
        }
      }
    }
  }

  private fun observeUserChanges() {
    viewModelScope.launch {
      authRepository.currentUser.collect { user ->
        val currentStage = _uiState.value.stage
        if (user != null && currentStage is AuthStage.Authenticated) {
          _uiState.update { it.copy(stage = AuthStage.Authenticated(user)) }
        } else if (user != null && currentStage is AuthStage.CloudflareOnboarding && user.hasCloudflareCredentials) {
          _uiState.update { it.copy(stage = AuthStage.Authenticated(user), cfOAuthPending = false) }
        }
      }
    }
  }

  fun checkExistingSession() {
    viewModelScope.launch {
      _uiState.update { it.copy(stage = AuthStage.Splash, errorMessage = null) }
      val result = authRepository.checkSession()
      result
        .onSuccess { user ->
          if (user != null) {
            routeAuthenticatedUser(user)
          } else {
            _uiState.update { it.copy(stage = AuthStage.Login) }
          }
        }
        .onFailure {
          _uiState.update { it.copy(stage = AuthStage.Login) }
        }
    }
  }

  private fun loadPublicStats() {
    viewModelScope.launch {
      accountRepository.getPublicStats().onSuccess { stats ->
        _uiState.update { it.copy(publicStats = stats) }
      }
    }
  }

  private fun routeAuthenticatedUser(user: User) {
    val nextStage =
      if (user.hasCloudflareCredentials || user.cloudflareOAuthConnected) {
        AuthStage.Authenticated(user)
      } else {
        AuthStage.CloudflareOnboarding(user)
      }
    _uiState.update {
      it.copy(
        stage = nextStage,
        isBusy = false,
        errorMessage = null,
        totpCode = "",
        cfOAuthPending = false,
      )
    }
  }

  fun toggleDpdpConsent(accepted: Boolean) {
    _uiState.update { it.copy(dpdpAccepted = accepted, errorMessage = null) }
  }

  fun signInWithGoogle(activity: Activity) {
    if (!_uiState.value.dpdpAccepted) {
      _uiState.update { it.copy(errorMessage = "Please accept the DPDP privacy consent before signing in.") }
      return
    }
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true, errorMessage = null) }
      val tokenResult = credentialAuthHelper.signInWithGoogle(activity)
      tokenResult
        .onSuccess { idToken -> completeOAuthExchange(idToken) }
        .onFailure { err ->
          _uiState.update {
            it.copy(
              isBusy = false,
              errorMessage = err.message ?: "Google Sign-In cancelled or failed.",
            )
          }
        }
    }
  }

  fun signInWithGitHub(activity: Activity) {
    if (!_uiState.value.dpdpAccepted) {
      _uiState.update { it.copy(errorMessage = "Please accept the DPDP privacy consent before signing in.") }
      return
    }
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true, errorMessage = null) }
      val tokenResult = credentialAuthHelper.signInWithGitHub(activity)
      tokenResult
        .onSuccess { idToken -> completeOAuthExchange(idToken) }
        .onFailure { err ->
          _uiState.update {
            it.copy(
              isBusy = false,
              errorMessage = err.message ?: "GitHub Sign-In cancelled or failed.",
            )
          }
        }
    }
  }

  private suspend fun completeOAuthExchange(idToken: String) {
    authRepository
      .exchangeFirebaseIdToken(idToken)
      .onSuccess { res ->
        if (res.twoFactorRequired) {
          val methods = res.methods.ifEmpty { listOf("totp") }
          val preferred = res.preferred?.takeIf { it in methods } ?: methods.first()
          _uiState.update {
            it.copy(
              stage = AuthStage.TwoFactorChallenge(methods = methods, preferred = res.preferred),
              activeChallengeMethod = preferred,
              isBusy = false,
              errorMessage = null,
            )
          }
        } else if (res.user != null) {
          routeAuthenticatedUser(res.user)
        } else {
          _uiState.update { it.copy(isBusy = false, errorMessage = "Invalid login response.") }
        }
      }
      .onFailure { err ->
        _uiState.update { it.copy(isBusy = false, errorMessage = err.message) }
      }
  }

  fun updateTotpCode(code: String) {
    _uiState.update { it.copy(totpCode = code, errorMessage = null) }
  }

  fun switchChallengeMethod(method: String) {
    _uiState.update { it.copy(activeChallengeMethod = method, errorMessage = null) }
  }

  fun verifyTotpCode() {
    val code = _uiState.value.totpCode.trim()
    if (code.length != 6) {
      _uiState.update { it.copy(errorMessage = "Enter the 6-digit authenticator code.") }
      return
    }
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true, errorMessage = null) }
      authRepository
        .verifyTotp(code)
        .onSuccess { user -> routeAuthenticatedUser(user) }
        .onFailure { err ->
          _uiState.update { it.copy(isBusy = false, errorMessage = err.message ?: "Invalid 2FA code.") }
        }
    }
  }

  fun verifyWithPasskey(activity: Activity) {
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true, errorMessage = null) }
      authRepository
        .getPasskeyAuthOptions()
        .onSuccess { options ->
          val assertionResult = credentialAuthHelper.authenticateWithPasskey(activity, options.toString())
          assertionResult
            .onSuccess { assertion ->
              authRepository
                .verifyPasskeyAuth(assertion)
                .onSuccess { user -> routeAuthenticatedUser(user) }
                .onFailure { err ->
                  _uiState.update { it.copy(isBusy = false, errorMessage = err.message) }
                }
            }
            .onFailure { err ->
              _uiState.update {
                it.copy(isBusy = false, errorMessage = err.message ?: "Passkey prompt cancelled.")
              }
            }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun updateCloudflareAccountId(value: String) {
    _uiState.update { it.copy(cfAccountId = value, errorMessage = null) }
  }

  fun updateCloudflareApiToken(value: String) {
    _uiState.update { it.copy(cfApiToken = value, errorMessage = null) }
  }

  fun saveManualCloudflareCredentials() {
    val accountId = _uiState.value.cfAccountId.trim()
    val apiToken = _uiState.value.cfApiToken.trim()
    val hexRegex = Regex("^[a-fA-F0-9]{32}$")
    if (!hexRegex.matches(accountId)) {
      _uiState.update { it.copy(errorMessage = "Cloudflare Account ID must be a 32-character hex string.") }
      return
    }
    if (apiToken.length < 40) {
      _uiState.update { it.copy(errorMessage = "Cloudflare API Token must be at least 40 characters.") }
      return
    }
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true, errorMessage = null) }
      cloudflareRepository
        .saveCredentials(accountId = accountId, apiToken = apiToken, isUpdate = false)
        .onSuccess {
          refreshSessionAfterCloudflare()
        }
        .onFailure { err ->
          _uiState.update { it.copy(isBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun startCloudflareOAuth(onOpenUrl: (String) -> Unit) {
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true, errorMessage = null) }
      cloudflareRepository
        .getOAuthAuthorizeUrl()
        .onSuccess { url ->
          _uiState.update { it.copy(isBusy = false, cfOAuthPending = true) }
          onOpenUrl(url)
        }
        .onFailure { err ->
          _uiState.update { it.copy(isBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun refreshSessionAfterCloudflare() {
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true, errorMessage = null) }
      authRepository
        .checkSession()
        .onSuccess { user ->
          if (user != null && (user.hasCloudflareCredentials || user.cloudflareOAuthConnected)) {
            routeAuthenticatedUser(user)
          } else {
            _uiState.update {
              it.copy(
                isBusy = false,
                infoMessage = "Cloudflare connection not detected yet. Complete authorization in browser.",
              )
            }
          }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun logout() {
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true) }
      authRepository.logout()
      _uiState.update {
        AuthUiState(
          stage = AuthStage.Login,
          themePreference = it.themePreference,
          publicStats = it.publicStats,
        )
      }
    }
  }

  fun clearMessages() {
    _uiState.update { it.copy(errorMessage = null, infoMessage = null) }
  }
}
