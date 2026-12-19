package com.example.data.remote

import com.example.data.local.EncryptedCookieJar
import okhttp3.Interceptor
import okhttp3.Response
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class AuthAndRateLimitInterceptor @Inject constructor(
  private val cookieJar: EncryptedCookieJar,
  private val sessionEventBus: SessionEventBus,
) : Interceptor {

  override fun intercept(chain: Interceptor.Chain): Response {
    val request =
      chain
        .request()
        .newBuilder()
        .header("Accept", "application/json")
        .build()

    val response = chain.proceed(request)
    val path = request.url.encodedPath

    val isAuthChallengeRoute =
      path.endsWith("/auth/google") ||
        path.endsWith("/auth/2fa/verify") ||
        path.endsWith("/auth/2fa/passkey/auth/options") ||
        path.endsWith("/auth/2fa/passkey/auth/verify") ||
        path.endsWith("/auth/me")

    if (response.code == 401 && !isAuthChallengeRoute) {
      cookieJar.clearAll()
      sessionEventBus.emit(SessionEvent.Unauthorized)
    } else if (response.code == 429) {
      val retryAfter = response.header("Retry-After")?.toIntOrNull() ?: 60
      sessionEventBus.emit(
        SessionEvent.RateLimited(
          retryAfterSeconds = retryAfter,
          message = "Too many requests. Retry in ${retryAfter}s.",
        ),
      )
    }

    return response
  }
}
