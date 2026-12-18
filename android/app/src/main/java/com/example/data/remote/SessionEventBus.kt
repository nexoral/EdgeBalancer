package com.example.data.remote

import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import javax.inject.Inject
import javax.inject.Singleton

sealed interface SessionEvent {
  data object Unauthorized : SessionEvent
  data class RateLimited(val retryAfterSeconds: Int, val message: String) : SessionEvent
}

@Singleton
class SessionEventBus @Inject constructor() {
  private val _events = MutableSharedFlow<SessionEvent>(extraBufferCapacity = 16)
  val events: SharedFlow<SessionEvent> = _events.asSharedFlow()

  fun emit(event: SessionEvent) {
    _events.tryEmit(event)
  }
}
