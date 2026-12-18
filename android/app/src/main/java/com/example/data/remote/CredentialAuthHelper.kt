package com.example.data.remote

import android.app.Activity
import android.content.Context
import android.content.MutableContextWrapper
import androidx.credentials.CreatePublicKeyCredentialRequest
import androidx.credentials.CreatePublicKeyCredentialResponse
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetPublicKeyCredentialOption
import androidx.credentials.PublicKeyCredential
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.OAuthProvider
import kotlinx.coroutines.tasks.await
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class CredentialAuthHelper @Inject constructor(
  private val json: Json,
) {
  fun isFirebaseConfigured(context: Context): Boolean =
    FirebaseApp.getApps(context).isNotEmpty()

  private fun getDefaultWebClientId(context: Context): String? {
    val resId = context.resources.getIdentifier("default_web_client_id", "string", context.packageName)
    return if (resId != 0) context.getString(resId).takeIf { it.isNotBlank() } else null
  }

  suspend fun signInWithGoogle(activity: Activity): Result<String> {
    if (!isFirebaseConfigured(activity)) {
      return Result.failure(
        IllegalStateException(
          "Firebase is not configured (missing google-services.json with default_web_client_id).",
        ),
      )
    }
    val webClientId =
      getDefaultWebClientId(activity)
        ?: return Result.failure(
          IllegalStateException(
            "Missing default_web_client_id in google-services.json for Google Sign-In.",
          ),
        )

    return try {
      val credentialManager = CredentialManager.create(activity)
      val googleIdOption =
        GetGoogleIdOption.Builder()
          .setFilterByAuthorizedAccounts(false)
          .setServerClientId(webClientId)
          .setAutoSelectEnabled(false)
          .build()

      val request = GetCredentialRequest.Builder().addCredentialOption(googleIdOption).build()
      val response = credentialManager.getCredential(MutableContextWrapper(activity), request)
      val googleCredential = GoogleIdTokenCredential.createFrom(response.credential.data)
      val firebaseCredential = GoogleAuthProvider.getCredential(googleCredential.idToken, null)
      val authResult = FirebaseAuth.getInstance().signInWithCredential(firebaseCredential).await()
      val firebaseIdToken =
        authResult.user?.getIdToken(false)?.await()?.token
          ?: return Result.failure(IllegalStateException("Failed to retrieve Firebase ID token"))
      Result.success(firebaseIdToken)
    } catch (e: Exception) {
      Result.failure(e)
    }
  }

  suspend fun signInWithGitHub(activity: Activity): Result<String> {
    if (!isFirebaseConfigured(activity)) {
      return Result.failure(
        IllegalStateException(
          "Firebase is not configured (missing google-services.json for GitHub OAuth).",
        ),
      )
    }
    return try {
      val auth = FirebaseAuth.getInstance()
      val provider =
        OAuthProvider.newBuilder("github.com")
          .setScopes(listOf("user:email", "read:user"))
          .build()
      val authResult = auth.startActivityForSignInWithProvider(activity, provider).await()
      val firebaseIdToken =
        authResult.user?.getIdToken(false)?.await()?.token
          ?: return Result.failure(IllegalStateException("Failed to retrieve Firebase ID token"))
      Result.success(firebaseIdToken)
    } catch (e: Exception) {
      Result.failure(e)
    }
  }

  suspend fun authenticateWithPasskey(
    activity: Activity,
    optionsJson: String,
  ): Result<JsonElement> {
    return try {
      val credentialManager = CredentialManager.create(activity)
      val option = GetPublicKeyCredentialOption(requestJson = optionsJson)
      val request = GetCredentialRequest(listOf(option))
      val result = credentialManager.getCredential(MutableContextWrapper(activity), request)
      val credential =
        result.credential as? PublicKeyCredential
          ?: return Result.failure(IllegalStateException("Unexpected credential type returned"))
      val assertionElement = json.parseToJsonElement(credential.authenticationResponseJson)
      Result.success(assertionElement)
    } catch (e: Exception) {
      Result.failure(e)
    }
  }

  suspend fun registerPasskey(
    activity: Activity,
    optionsJson: String,
  ): Result<JsonElement> {
    return try {
      val credentialManager = CredentialManager.create(activity)
      val request = CreatePublicKeyCredentialRequest(requestJson = optionsJson)
      val result =
        credentialManager.createCredential(MutableContextWrapper(activity), request)
          as? CreatePublicKeyCredentialResponse
          ?: return Result.failure(IllegalStateException("Unexpected passkey registration response"))
      val attestationElement = json.parseToJsonElement(result.registrationResponseJson)
      Result.success(attestationElement)
    } catch (e: Exception) {
      Result.failure(e)
    }
  }

  fun signOutFirebase(context: Context) {
    if (isFirebaseConfigured(context)) {
      runCatching { FirebaseAuth.getInstance().signOut() }
    }
  }
}
