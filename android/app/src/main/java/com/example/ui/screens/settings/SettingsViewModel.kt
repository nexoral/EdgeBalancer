package com.example.ui.screens.settings

import android.app.Activity
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.local.AppPreferences
import com.example.data.local.ThemePreference
import com.example.data.model.*
import com.example.data.remote.CredentialAuthHelper
import com.example.data.repository.AccountRepository
import com.example.data.repository.AuthRepository
import com.example.data.repository.CloudflareRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import javax.inject.Inject

data class SettingsUiState(
  val sessions: List<DeploymentSession> = emptyList(),
  val sessionFilter: String = "all",
  val sessionsNextCursor: String? = null,
  val sessionsHasMore: Boolean = false,
  val isLoadingSessions: Boolean = false,
  val viewingScript: WorkerScriptData? = null,
  val isLoadingScript: Boolean = false,
  val cfCredentials: CloudflareCredentials? = null,
  val totpSetupData: TotpSetupResponse? = null,
  val paymentHistory: List<PaymentHistoryItem> = emptyList(),
  val activePaymentOrder: PaymentOrderResponse? = null,
  val isBusy: Boolean = false,
  val themePreference: ThemePreference = ThemePreference.LIGHT,
  val message: String? = null,
  val errorMessage: String? = null,
)

@HiltViewModel
class SettingsViewModel @Inject constructor(
  private val authRepository: AuthRepository,
  private val cloudflareRepository: CloudflareRepository,
  private val accountRepository: AccountRepository,
  private val credentialAuthHelper: CredentialAuthHelper,
  private val appPreferences: AppPreferences,
) : ViewModel() {

  private val _uiState = MutableStateFlow(SettingsUiState())
  val uiState: StateFlow<SettingsUiState> = _uiState.asStateFlow()

  val user: StateFlow<User?> = authRepository.currentUser

  init {
    viewModelScope.launch {
      appPreferences.themePreference.collect { pref ->
        _uiState.update { it.copy(themePreference = pref) }
      }
    }
    loadInitial()
  }

  fun loadInitial() {
    loadSessions(refresh = true)
    loadCloudflareCredentials()
    loadPaymentHistory()
    viewModelScope.launch { authRepository.refreshProfile() }
  }

  fun setSessionFilter(filter: String) {
    _uiState.update { it.copy(sessionFilter = filter) }
    loadSessions(refresh = true)
  }

  fun loadSessions(refresh: Boolean = true) {
    viewModelScope.launch {
      val cursor = if (refresh) null else _uiState.value.sessionsNextCursor
      val filter = _uiState.value.sessionFilter
      _uiState.update { it.copy(isLoadingSessions = true) }
      accountRepository
        .getSessions(cursor = cursor, limit = 20, filter = filter)
        .onSuccess { page ->
          _uiState.update {
            it.copy(
              isLoadingSessions = false,
              sessions = if (refresh) page.sessions else it.sessions + page.sessions,
              sessionsNextCursor = page.nextCursor,
              sessionsHasMore = page.hasMore,
            )
          }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isLoadingSessions = false, errorMessage = err.message) }
        }
    }
  }

  fun openSessionScript(sessionId: String) {
    viewModelScope.launch {
      _uiState.update { it.copy(isLoadingScript = true) }
      accountRepository
        .getSessionScript(sessionId)
        .onSuccess { script ->
          _uiState.update { it.copy(isLoadingScript = false, viewingScript = script) }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isLoadingScript = false, errorMessage = err.message) }
        }
    }
  }

  fun closeScriptViewer() {
    _uiState.update { it.copy(viewingScript = null) }
  }

  private fun loadCloudflareCredentials() {
    viewModelScope.launch {
      cloudflareRepository.getCredentials().onSuccess { creds ->
        _uiState.update { it.copy(cfCredentials = creds) }
      }
    }
  }

  fun updateCloudflareCredentials(accountId: String, apiToken: String) {
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true, errorMessage = null) }
      cloudflareRepository
        .saveCredentials(accountId = accountId, apiToken = apiToken, isUpdate = true)
        .onSuccess { creds ->
          authRepository.refreshProfile()
          _uiState.update {
            it.copy(isBusy = false, cfCredentials = creds, message = "Cloudflare credentials updated.")
          }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun disconnectCloudflareOAuth() {
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true) }
      cloudflareRepository
        .disconnectOAuth()
        .onSuccess {
          authRepository.refreshProfile()
          loadCloudflareCredentials()
          _uiState.update { it.copy(isBusy = false, message = "Cloudflare OAuth disconnected.") }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun startTotpSetup(deviceName: String) {
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true, errorMessage = null) }
      authRepository
        .setupTotp(deviceName.ifBlank { "Android Device" })
        .onSuccess { data ->
          _uiState.update { it.copy(isBusy = false, totpSetupData = data) }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun confirmTotpSetup(code: String) {
    val deviceId = _uiState.value.totpSetupData?.deviceId ?: return
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true, errorMessage = null) }
      authRepository
        .confirmTotp(deviceId, code)
        .onSuccess {
          _uiState.update {
            it.copy(isBusy = false, totpSetupData = null, message = "Authenticator device enrolled.")
          }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun cancelTotpSetup() {
    _uiState.update { it.copy(totpSetupData = null) }
  }

  fun removeTotpDevice(deviceId: String, code: String) {
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true, errorMessage = null) }
      authRepository
        .removeTotp(deviceId, code)
        .onSuccess {
          _uiState.update { it.copy(isBusy = false, message = "Authenticator device removed.") }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun registerPasskey(activity: Activity, name: String) {
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true, errorMessage = null) }
      authRepository
        .getPasskeyRegisterOptions()
        .onSuccess { options ->
          val regResult = credentialAuthHelper.registerPasskey(activity, options.toString())
          regResult
            .onSuccess { attestation ->
              authRepository
                .verifyPasskeyRegister(attestation, name.ifBlank { "Android Passkey" })
                .onSuccess {
                  _uiState.update { it.copy(isBusy = false, message = "Passkey registered!") }
                }
                .onFailure { err ->
                  _uiState.update { it.copy(isBusy = false, errorMessage = err.message) }
                }
            }
            .onFailure { err ->
              _uiState.update { it.copy(isBusy = false, errorMessage = err.message ?: "Passkey creation cancelled.") }
            }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun removePasskey(passkeyId: String) {
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true) }
      authRepository
        .removePasskey(passkeyId)
        .onSuccess { _uiState.update { it.copy(isBusy = false, message = "Passkey removed.") } }
        .onFailure { err -> _uiState.update { it.copy(isBusy = false, errorMessage = err.message) } }
    }
  }

  fun renameSecondFactor(kind: String, id: String, newName: String) {
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true) }
      authRepository
        .renameSecondFactor(kind, id, newName)
        .onSuccess { _uiState.update { it.copy(isBusy = false, message = "Renamed.") } }
        .onFailure { err -> _uiState.update { it.copy(isBusy = false, errorMessage = err.message) } }
    }
  }

  fun setPreferredSecondFactor(method: String?) {
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true) }
      authRepository
        .setSecondFactorPreference(method)
        .onSuccess { _uiState.update { it.copy(isBusy = false, message = "Preferred 2FA updated.") } }
        .onFailure { err -> _uiState.update { it.copy(isBusy = false, errorMessage = err.message) } }
    }
  }

  fun updatePhone(phone: String) {
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true) }
      authRepository
        .updatePhone(phone.trim())
        .onSuccess { _uiState.update { it.copy(isBusy = false, message = "Phone number saved.") } }
        .onFailure { err -> _uiState.update { it.copy(isBusy = false, errorMessage = err.message) } }
    }
  }

  fun loadPaymentHistory() {
    viewModelScope.launch {
      accountRepository.getPaymentHistory().onSuccess { page ->
        _uiState.update { it.copy(paymentHistory = page.items) }
      }
    }
  }

  fun initiateUpgrade(planType: String, phone: String, isUpgrade: Boolean, onOpenCheckout: (String) -> Unit) {
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true, errorMessage = null) }
      val result =
        if (isUpgrade) accountRepository.upgradePayment(planType, phone)
        else accountRepository.createPayment(planType, phone)
      result
        .onSuccess { order ->
          _uiState.update { it.copy(isBusy = false, activePaymentOrder = order) }
          order.checkoutUrl?.takeIf { it.isNotBlank() }?.let(onOpenCheckout)
        }
        .onFailure { err ->
          _uiState.update { it.copy(isBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun verifyActiveOrder() {
    val orderId = _uiState.value.activePaymentOrder?.orderId ?: return
    viewModelScope.launch {
      _uiState.update { it.copy(isBusy = true) }
      accountRepository
        .verifyPayment(orderId)
        .onSuccess { res ->
          res.user?.let { authRepository.updateCachedUser(it) } ?: authRepository.refreshProfile()
          loadPaymentHistory()
          _uiState.update {
            it.copy(
              isBusy = false,
              activePaymentOrder = null,
              message = "Payment verified (${res.status ?: "complete"}).",
            )
          }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun setThemePreference(pref: ThemePreference) {
    viewModelScope.launch { appPreferences.setThemePreference(pref) }
  }

  fun clearMessages() {
    _uiState.update { it.copy(message = null, errorMessage = null) }
  }
}
