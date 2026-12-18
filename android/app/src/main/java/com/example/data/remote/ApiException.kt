package com.example.data.remote

import com.example.data.model.ApiEnvelope
import kotlinx.serialization.json.Json
import retrofit2.HttpException
import java.io.IOException

class ApiException(
  val statusCode: Int,
  override val message: String,
  val errorCode: String? = null,
  val retryAfterSeconds: Int? = null,
) : Exception(message)

suspend fun <T> safeApiCall(
  json: Json,
  block: suspend () -> ApiEnvelope<T>,
): Result<T> {
  return try {
    val envelope = block()
    if (envelope.success) {
      @Suppress("UNCHECKED_CAST")
      val data = envelope.data ?: (Unit as T)
      Result.success(data)
    } else {
      Result.failure(
        ApiException(
          statusCode = 400,
          message = envelope.message ?: "Request failed",
          errorCode = envelope.code,
        ),
      )
    }
  } catch (e: HttpException) {
    val code = e.code()
    val rawError = runCatching { e.response()?.errorBody()?.string() }.getOrNull()
    val parsedEnvelope =
      rawError?.let {
        runCatching { json.decodeFromString<ApiEnvelope<kotlinx.serialization.json.JsonElement>>(it) }.getOrNull()
      }
    val retryAfter =
      e.response()?.headers()?.get("Retry-After")?.toIntOrNull()
        ?: if (code == 429) 60 else null
    val friendlyMessage =
      when {
        code == 429 ->
          parsedEnvelope?.message
            ?: "Rate limit reached. Please wait ${retryAfter ?: 60}s before retrying."
        code == 409 && parsedEnvelope?.code == "IDEMPOTENCY_KEY_MISMATCH" ->
          "Request payload changed for an active idempotency key. Please retry."
        code == 409 ->
          parsedEnvelope?.message ?: "A deployment or conflict is already in progress."
        !parsedEnvelope?.message.isNullOrBlank() -> parsedEnvelope.message
        else -> "Server error ($code): ${e.message()}"
      }
    Result.failure(
      ApiException(
        statusCode = code,
        message = friendlyMessage,
        errorCode = parsedEnvelope?.code,
        retryAfterSeconds = retryAfter,
      ),
    )
  } catch (e: IOException) {
    Result.failure(
      ApiException(
        statusCode = -1,
        message = "Network unavailable. Check your connection and try again.",
      ),
    )
  } catch (e: Exception) {
    Result.failure(
      ApiException(
        statusCode = -1,
        message = e.message ?: "Unexpected error occurred",
      ),
    )
  }
}
