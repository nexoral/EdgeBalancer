package com.example.ui.screens.ai

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.model.*
import com.example.data.repository.AiRepository
import com.example.data.repository.AuthRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import java.util.UUID
import javax.inject.Inject

data class ToolStepState(
  val id: String = UUID.randomUUID().toString(),
  val name: String,
  val args: String = "",
  val completed: Boolean = false,
  val ok: Boolean = true,
  val summary: String = "",
)

data class AiUiMessage(
  val id: String = UUID.randomUUID().toString(),
  val role: String,
  val text: String,
  val toolSteps: List<ToolStepState> = emptyList(),
  val attachedBalancers: List<LoadBalancer> = emptyList(),
  val isStreaming: Boolean = false,
  val isError: Boolean = false,
)

data class AiAgentUiState(
  val messages: List<AiUiMessage> = emptyList(),
  val promptInput: String = "",
  val selectedProvider: String = "auto",
  val conversationId: String? = null,
  val activeModel: String? = null,
  val statusMessage: String? = null,
  val statusProgress: Float? = null,
  val contextTokens: Int = 0,
  val contextBudget: Int = 0,
  val compactionNote: String? = null,
  val isStreaming: Boolean = false,
  val runsHistory: List<AiRunListItem> = emptyList(),
  val runsNextCursor: String? = null,
  val runsHasMore: Boolean = false,
  val isLoadingRuns: Boolean = false,
  val selectedRunDetail: AiRunDetail? = null,
  val errorMessage: String? = null,
)

@HiltViewModel
class AiAgentViewModel @Inject constructor(
  private val aiRepository: AiRepository,
  private val authRepository: AuthRepository,
) : ViewModel() {

  private val _uiState = MutableStateFlow(AiAgentUiState())
  val uiState: StateFlow<AiAgentUiState> = _uiState.asStateFlow()

  val user = authRepository.currentUser
  private var streamJob: Job? = null

  fun updatePrompt(value: String) {
    _uiState.update { it.copy(promptInput = value) }
  }

  fun selectProvider(provider: String) {
    _uiState.update { it.copy(selectedProvider = provider) }
  }

  fun startNewConversation() {
    streamJob?.cancel()
    _uiState.update {
      it.copy(
        messages = emptyList(),
        conversationId = null,
        activeModel = null,
        statusMessage = null,
        contextTokens = 0,
        contextBudget = 0,
        compactionNote = null,
        isStreaming = false,
        errorMessage = null,
      )
    }
  }

  fun sendPrompt(overridePrompt: String? = null) {
    val prompt = (overridePrompt ?: _uiState.value.promptInput).trim()
    if (prompt.isEmpty() || _uiState.value.isStreaming) return

    val priorHistory =
      _uiState.value.messages
        .filter { !it.isError && it.text.isNotBlank() }
        .map { AiChatMessage(role = it.role, content = it.text) }

    val userMsg = AiUiMessage(role = "user", text = prompt)
    val assistantId = UUID.randomUUID().toString()
    val assistantPlaceholder = AiUiMessage(id = assistantId, role = "assistant", text = "", isStreaming = true)

    _uiState.update {
      it.copy(
        messages = it.messages + userMsg + assistantPlaceholder,
        promptInput = if (overridePrompt == null) "" else it.promptInput,
        isStreaming = true,
        statusMessage = "Connecting to EdgeBalancer AI...",
        compactionNote = null,
        errorMessage = null,
      )
    }

    streamJob?.cancel()
    streamJob =
      viewModelScope.launch {
        aiRepository
          .streamGenerate(
            prompt = prompt,
            history = priorHistory,
            conversationId = _uiState.value.conversationId,
            preferredProvider = _uiState.value.selectedProvider,
          )
          .collect { event ->
            handleSseEvent(assistantId, event)
          }
        // Ensure streaming flag is cleared on flow completion
        _uiState.update { state ->
          state.copy(
            isStreaming = false,
            statusMessage = null,
            messages =
              state.messages.map { m ->
                if (m.id == assistantId) m.copy(isStreaming = false) else m
              },
          )
        }
      }
  }

  private fun handleSseEvent(assistantId: String, event: AiSseEvent) {
    when (event) {
      is AiSseEvent.RunStart -> {
        _uiState.update { it.copy(conversationId = event.runId) }
      }
      is AiSseEvent.ModelActive -> {
        _uiState.update { it.copy(activeModel = event.model) }
      }
      is AiSseEvent.ModelSwitch -> {
        _uiState.update {
          it.copy(
            activeModel = event.to,
            statusMessage = "Switched model -> ${event.to} (${event.reason})",
          )
        }
      }
      is AiSseEvent.Status -> {
        _uiState.update {
          it.copy(statusMessage = event.message, statusProgress = event.progress)
        }
      }
      is AiSseEvent.ToolStart -> {
        _uiState.update { state ->
          state.copy(
            messages =
              state.messages.map { msg ->
                if (msg.id == assistantId) {
                  msg.copy(
                    toolSteps =
                      msg.toolSteps +
                        ToolStepState(name = event.name, args = event.args, completed = false),
                  )
                } else {
                  msg
                }
              },
          )
        }
      }
      is AiSseEvent.ToolResult -> {
        _uiState.update { state ->
          state.copy(
            messages =
              state.messages.map { msg ->
                if (msg.id == assistantId) {
                  val idx = msg.toolSteps.indexOfLast { it.name == event.name && !it.completed }
                  val updatedSteps =
                    if (idx >= 0) {
                      msg.toolSteps.toMutableList().also { list ->
                        list[idx] =
                          list[idx].copy(
                            completed = true,
                            ok = event.ok,
                            summary = event.summary,
                          )
                      }
                    } else {
                      msg.toolSteps +
                        ToolStepState(
                          name = event.name,
                          completed = true,
                          ok = event.ok,
                          summary = event.summary,
                        )
                    }
                  msg.copy(toolSteps = updatedSteps)
                } else {
                  msg
                }
              },
          )
        }
      }
      is AiSseEvent.CompactionStart -> {
        _uiState.update { it.copy(compactionNote = "Compacting context (${event.tokensBefore} tokens)...") }
      }
      is AiSseEvent.CompactionResult -> {
        _uiState.update {
          it.copy(
            compactionNote =
              if (event.ok) "Context compacted: saved ${event.tokensSaved} tokens"
              else "Compaction skipped",
          )
        }
      }
      is AiSseEvent.ContextUsage -> {
        _uiState.update {
          it.copy(contextTokens = event.tokens, contextBudget = event.tokenBudget)
        }
      }
      is AiSseEvent.Token -> {
        _uiState.update { state ->
          state.copy(
            messages =
              state.messages.map { msg ->
                if (msg.id == assistantId) msg.copy(text = msg.text + event.text) else msg
              },
          )
        }
      }
      is AiSseEvent.Done -> {
        _uiState.update { state ->
          state.copy(
            isStreaming = false,
            statusMessage = null,
            messages =
              state.messages.map { msg ->
                if (msg.id == assistantId) {
                  val finalText = msg.text.ifBlank { event.message }
                  msg.copy(
                    text = finalText,
                    attachedBalancers = event.loadBalancers,
                    isStreaming = false,
                  )
                } else {
                  msg
                }
              },
          )
        }
      }
      is AiSseEvent.Error -> {
        _uiState.update { state ->
          state.copy(
            isStreaming = false,
            statusMessage = null,
            errorMessage = event.message,
            messages =
              state.messages.map { msg ->
                if (msg.id == assistantId) {
                  msg.copy(
                    text = msg.text.ifBlank { event.message },
                    isStreaming = false,
                    isError = true,
                  )
                } else {
                  msg
                }
              },
          )
        }
      }
    }
  }

  fun stopStreaming() {
    streamJob?.cancel()
    _uiState.update { state ->
      state.copy(
        isStreaming = false,
        statusMessage = null,
        messages = state.messages.map { it.copy(isStreaming = false) },
      )
    }
  }

  fun loadRunsHistory(refresh: Boolean = true) {
    viewModelScope.launch {
      val cursor = if (refresh) null else _uiState.value.runsNextCursor
      _uiState.update { it.copy(isLoadingRuns = true) }
      aiRepository
        .getRuns(cursor = cursor, limit = 20)
        .onSuccess { page ->
          _uiState.update {
            it.copy(
              isLoadingRuns = false,
              runsHistory = if (refresh) page.runs else it.runsHistory + page.runs,
              runsNextCursor = page.nextCursor,
              runsHasMore = page.hasMore,
            )
          }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isLoadingRuns = false, errorMessage = err.message) }
        }
    }
  }

  fun openRunDetail(runId: String) {
    viewModelScope.launch {
      aiRepository
        .getRunDetail(runId)
        .onSuccess { detail -> _uiState.update { it.copy(selectedRunDetail = detail) } }
        .onFailure { err -> _uiState.update { it.copy(errorMessage = err.message) } }
    }
  }

  fun closeRunDetail() {
    _uiState.update { it.copy(selectedRunDetail = null) }
  }

  fun resumeRun(detail: AiRunDetail) {
    val mappedMessages =
      detail.turns.map { turn ->
        AiUiMessage(role = turn.role, text = turn.content)
      }
    _uiState.update {
      it.copy(
        conversationId = detail.id,
        messages = mappedMessages,
        selectedRunDetail = null,
        activeModel = detail.modelsUsed.lastOrNull(),
      )
    }
  }

  fun clearError() {
    _uiState.update { it.copy(errorMessage = null) }
  }
}
