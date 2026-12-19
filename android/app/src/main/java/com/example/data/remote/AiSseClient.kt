package com.example.data.remote

import com.example.BuildConfig
import com.example.data.model.AiGenerateRequest
import com.example.data.model.AiSseEvent
import com.example.data.model.ApiEnvelope
import com.example.data.model.LoadBalancer
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.flowOn
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.floatOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.Call
import okhttp3.Callback
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import java.io.IOException
import javax.inject.Inject
import javax.inject.Named
import javax.inject.Singleton

@Singleton
class AiSseClient @Inject constructor(
  @Named("streaming") private val okHttpClient: OkHttpClient,
  private val json: Json,
) {
  fun streamGenerate(requestPayload: AiGenerateRequest): Flow<AiSseEvent> =
    callbackFlow {
      val baseUrl = BuildConfig.API_BASE_URL.trim().trimEnd('/')
      val bodyJson = json.encodeToString(requestPayload)
      val request =
        Request.Builder()
          .url("$baseUrl/ai/generate")
          .post(bodyJson.toRequestBody("application/json; charset=utf-8".toMediaType()))
          .header("Accept", "text/event-stream")
          .header("Cache-Control", "no-cache")
          .build()

      val call = okHttpClient.newCall(request)
      call.enqueue(
        object : Callback {
          override fun onFailure(call: Call, e: IOException) {
            if (!call.isCanceled()) {
              trySend(AiSseEvent.Error(e.message ?: "Connection failed while streaming AI run"))
            }
            close()
          }

          override fun onResponse(call: Call, response: Response) {
            response.use { res ->
              if (!res.isSuccessful) {
                val errBody = runCatching { res.body?.string() }.getOrNull()
                val msg =
                  errBody?.let {
                    runCatching {
                      json.decodeFromString<ApiEnvelope<JsonElement>>(it).message
                    }.getOrNull()
                  } ?: "AI generation failed (HTTP ${res.code})"
                trySend(AiSseEvent.Error(msg))
                close()
                return
              }

              val source = res.body?.source()
              if (source == null) {
                trySend(AiSseEvent.Error("Empty SSE response body"))
                close()
                return
              }

              var currentEvent = "message"
              val dataBuffer = StringBuilder()

              try {
                while (!source.exhausted() && !call.isCanceled()) {
                  val line = source.readUtf8Line() ?: break
                  when {
                    line.isEmpty() -> {
                      if (dataBuffer.isNotEmpty()) {
                        val payload = dataBuffer.toString().trimEnd('\n')
                        dataBuffer.clear()
                        parseSseEvent(currentEvent, payload)?.let { trySend(it) }
                        currentEvent = "message"
                      }
                    }
                    line.startsWith(":") -> Unit
                    line.startsWith("event:") -> {
                      currentEvent = line.removePrefix("event:").trim()
                    }
                    line.startsWith("data:") -> {
                      if (dataBuffer.isNotEmpty()) dataBuffer.append('\n')
                      dataBuffer.append(line.removePrefix("data:").trimStart())
                    }
                  }
                }
                if (dataBuffer.isNotEmpty()) {
                  parseSseEvent(currentEvent, dataBuffer.toString().trimEnd('\n'))?.let {
                    trySend(it)
                  }
                }
              } catch (e: Exception) {
                if (!call.isCanceled()) {
                  trySend(AiSseEvent.Error(e.message ?: "Stream interrupted"))
                }
              } finally {
                close()
              }
            }
          }
        },
      )

      awaitClose {
        call.cancel()
      }
    }.flowOn(Dispatchers.IO)

  private fun parseSseEvent(eventType: String, rawData: String): AiSseEvent? {
    if (rawData.isBlank() || rawData == "[DONE]") return null
    val obj: JsonObject =
      runCatching { json.parseToJsonElement(rawData).jsonObject }.getOrNull() ?: return null

    fun str(key: String): String = obj[key]?.jsonPrimitive?.contentOrNull.orEmpty()
    fun int(key: String): Int = obj[key]?.jsonPrimitive?.intOrNull ?: 0
    fun bool(key: String): Boolean = obj[key]?.jsonPrimitive?.booleanOrNull ?: false

    return when (eventType) {
      "run_start" -> AiSseEvent.RunStart(str("runId"))
      "model_active" -> AiSseEvent.ModelActive(str("model"))
      "model_switch" ->
        AiSseEvent.ModelSwitch(
          from = str("from"),
          to = str("to"),
          reason = str("reason"),
        )
      "status" ->
        AiSseEvent.Status(
          message = str("message"),
          progress = obj["progress"]?.jsonPrimitive?.floatOrNull,
        )
      "tool_start" ->
        AiSseEvent.ToolStart(
          name = str("name"),
          args = obj["args"]?.toString().orEmpty(),
        )
      "tool_result" ->
        AiSseEvent.ToolResult(
          name = str("name"),
          ok = bool("ok"),
          summary = str("summary"),
        )
      "compaction_start" -> AiSseEvent.CompactionStart(int("tokensBefore"))
      "compaction_result" ->
        AiSseEvent.CompactionResult(
          ok = bool("ok"),
          tokensBefore = int("tokensBefore"),
          tokensAfter = int("tokensAfter"),
          tokensSaved = int("tokensSaved"),
        )
      "context_usage" ->
        AiSseEvent.ContextUsage(
          tokens = int("tokens"),
          tokenBudget = int("tokenBudget").coerceAtLeast(1),
        )
      "token" -> AiSseEvent.Token(obj["text"]?.jsonPrimitive?.contentOrNull.orEmpty())
      "done" -> {
        val lbs =
          obj["loadBalancers"]?.let { el ->
            runCatching {
              el.jsonArray.map { json.decodeFromJsonElement<LoadBalancer>(it) }
            }.getOrDefault(emptyList())
          } ?: emptyList()
        AiSseEvent.Done(
          outcome = str("outcome"),
          message = str("message"),
          loadBalancers = lbs,
        )
      }
      "error" -> AiSseEvent.Error(str("message").ifBlank { "AI generation error" })
      else -> null
    }
  }
}
