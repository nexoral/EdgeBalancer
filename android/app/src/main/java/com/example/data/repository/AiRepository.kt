package com.example.data.repository

import com.example.data.model.*
import com.example.data.remote.AiSseClient
import com.example.data.remote.EdgeBalancerApi
import com.example.data.remote.safeApiCall
import kotlinx.coroutines.flow.Flow
import kotlinx.serialization.json.Json
import java.util.TimeZone
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class AiRepository @Inject constructor(
  private val api: EdgeBalancerApi,
  private val sseClient: AiSseClient,
  private val json: Json,
) {
  fun streamGenerate(
    prompt: String,
    history: List<AiChatMessage>,
    conversationId: String?,
    preferredProvider: String?,
  ): Flow<AiSseEvent> {
    val request =
      AiGenerateRequest(
        prompt = prompt,
        messages = history,
        conversationId = conversationId,
        preferredProvider = preferredProvider?.takeIf { it != "auto" },
        clientContext =
          AiClientContext(
            timezone = TimeZone.getDefault().id,
            viewport = "mobile",
            displayMode = "android",
            sentAt = System.currentTimeMillis(),
          ),
      )
    return sseClient.streamGenerate(request)
  }

  suspend fun getRuns(cursor: String? = null, limit: Int = 20): Result<AiRunsPageData> =
    safeApiCall(json) { api.getAiRuns(cursor = cursor, limit = limit) }

  suspend fun getRunDetail(id: String): Result<AiRunDetail> =
    safeApiCall(json) { api.getAiRunDetail(id) }.mapCatching {
      it.run ?: throw IllegalStateException("AI Run detail not found")
    }
}
