package com.example.data.repository

import android.content.Context
import com.example.data.local.EncryptedCookieJar
import com.example.data.model.*
import com.example.data.remote.CredentialAuthHelper
import com.example.data.remote.EdgeBalancerApi
import com.example.data.remote.safeApiCall
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class AuthRepository @Inject constructor(
  @ApplicationContext private val context: Context,
  private val api: EdgeBalancerApi,
  private val cookieJar: EncryptedCookieJar,
  private val credentialAuthHelper: CredentialAuthHelper,
  private val json: Json,
) {
  private val _currentUser = MutableStateFlow<User?>(null)
  val currentUser: StateFlow<User?> = _currentUser.asStateFlow()

  fun updateCachedUser(user: User?) {
    _currentUser.value = user
  }

  suspend fun checkSession(): Result<User?> {
    val result = safeApiCall(json) { api.getMe() }
    return result.map { wrapper ->
      _currentUser.value = wrapper.user
      wrapper.user
    }
  }

  suspend fun refreshProfile(): Result<User?> {
    val result = safeApiCall(json) { api.getUserProfile() }
    return result.map { wrapper ->
      _currentUser.value = wrapper.user
      wrapper.user
    }
  }

  suspend fun exchangeFirebaseIdToken(idToken: String): Result<GoogleAuthResponseData> {
    val result =
      safeApiCall(json) {
        api.signInWithGoogle(GoogleAuthRequest(idToken = idToken, dpdpConsentVersion = "1.0"))
      }
    result.onSuccess { data ->
      if (!data.twoFactorRequired && data.user != null) {
        _currentUser.value = data.user
      }
    }
    return result
  }

  suspend fun verifyTotp(code: String): Result<User> {
    val result = safeApiCall(json) { api.verifyTotp(TotpVerifyRequest(code = code)) }
    return result.mapCatching { wrapper ->
      val user = wrapper.user ?: throw IllegalStateException("Missing user in response")
      _currentUser.value = user
      user
    }
  }

  suspend fun getPasskeyAuthOptions(): Result<JsonObject> =
    safeApiCall(json) { api.getPasskeyAuthOptions() }

  suspend fun verifyPasskeyAuth(assertion: JsonElement): Result<User> {
    val result =
      safeApiCall(json) { api.verifyPasskeyAuth(PasskeyAuthVerifyRequest(response = assertion)) }
    return result.mapCatching { wrapper ->
      val user = wrapper.user ?: throw IllegalStateException("Missing user in response")
      _currentUser.value = user
      user
    }
  }

  suspend fun setupTotp(deviceName: String): Result<TotpSetupResponse> =
    safeApiCall(json) { api.setupTotp(TotpSetupRequest(name = deviceName)) }

  suspend fun confirmTotp(deviceId: String, code: String): Result<User> {
    val result =
      safeApiCall(json) { api.confirmTotp(TotpConfirmRequest(deviceId = deviceId, code = code)) }
    return result.mapCatching { wrapper ->
      val user = wrapper.user ?: throw IllegalStateException("Missing user")
      _currentUser.value = user
      user
    }
  }

  suspend fun removeTotp(deviceId: String, code: String): Result<User> {
    val result =
      safeApiCall(json) { api.removeTotp(TotpRemoveRequest(deviceId = deviceId, code = code)) }
    return result.mapCatching { wrapper ->
      val user = wrapper.user ?: throw IllegalStateException("Missing user")
      _currentUser.value = user
      user
    }
  }

  suspend fun getPasskeyRegisterOptions(): Result<JsonObject> =
    safeApiCall(json) { api.getPasskeyRegisterOptions() }

  suspend fun verifyPasskeyRegister(attestation: JsonElement, name: String): Result<User> {
    val result =
      safeApiCall(json) {
        api.verifyPasskeyRegister(PasskeyRegisterVerifyRequest(response = attestation, name = name))
      }
    return result.mapCatching { wrapper ->
      val user = wrapper.user ?: throw IllegalStateException("Missing user")
      _currentUser.value = user
      user
    }
  }

  suspend fun removePasskey(passkeyId: String): Result<User> {
    val result = safeApiCall(json) { api.removePasskey(PasskeyRemoveRequest(passkeyId)) }
    return result.mapCatching { wrapper ->
      val user = wrapper.user ?: throw IllegalStateException("Missing user")
      _currentUser.value = user
      user
    }
  }

  suspend fun renameSecondFactor(kind: String, id: String, name: String): Result<User> {
    val result =
      safeApiCall(json) {
        api.renameSecondFactor(RenameSecondFactorRequest(kind = kind, id = id, name = name))
      }
    return result.mapCatching { wrapper ->
      val user = wrapper.user ?: throw IllegalStateException("Missing user")
      _currentUser.value = user
      user
    }
  }

  suspend fun setSecondFactorPreference(method: String?): Result<User> {
    val result =
      safeApiCall(json) {
        api.setSecondFactorPreference(SecondFactorPreferenceRequest(method = method))
      }
    return result.mapCatching { wrapper ->
      val user = wrapper.user ?: throw IllegalStateException("Missing user")
      _currentUser.value = user
      user
    }
  }

  suspend fun updatePhone(phone: String): Result<String?> {
    val result = safeApiCall(json) { api.updatePhone(PhoneUpdateRequest(phone)) }
    return result.map { res ->
      _currentUser.value = _currentUser.value?.copy(phoneNumber = res.phoneNumber ?: phone)
      res.phoneNumber
    }
  }

  suspend fun logout() {
    runCatching { api.logout() }
    cookieJar.clearAll()
    credentialAuthHelper.signOutFirebase(context)
    _currentUser.value = null
  }

  fun clearLocalSession() {
    cookieJar.clearAll()
    _currentUser.value = null
  }
}
