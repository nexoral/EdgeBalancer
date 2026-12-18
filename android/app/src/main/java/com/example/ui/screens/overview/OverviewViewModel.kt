package com.example.ui.screens.overview

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.model.AnalyticsMetrics
import com.example.data.model.DeploymentSession
import com.example.data.model.Gateway
import com.example.data.model.LoadBalancer
import com.example.data.repository.AccountRepository
import com.example.data.repository.AuthRepository
import com.example.data.repository.GatewayRepository
import com.example.data.repository.LoadBalancerRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import javax.inject.Inject

data class OverviewUiState(
  val isLoading: Boolean = true,
  val isRefreshing: Boolean = false,
  val loadBalancers: List<LoadBalancer> = emptyList(),
  val gateways: List<Gateway> = emptyList(),
  val recentSessions: List<DeploymentSession> = emptyList(),
  val totalRequests24h: Long = 0,
  val totalErrors24h: Long = 0,
  val errorRate24h: Double = 0.0,
  val errorMessage: String? = null,
)

@HiltViewModel
class OverviewViewModel @Inject constructor(
  private val authRepository: AuthRepository,
  private val loadBalancerRepository: LoadBalancerRepository,
  private val gatewayRepository: GatewayRepository,
  private val accountRepository: AccountRepository,
) : ViewModel() {

  private val _uiState = MutableStateFlow(OverviewUiState())
  val uiState: StateFlow<OverviewUiState> = _uiState.asStateFlow()

  val user = authRepository.currentUser

  init {
    loadDashboard(initial = true)
  }

  fun refresh() {
    loadDashboard(initial = false)
  }

  private fun loadDashboard(initial: Boolean) {
    viewModelScope.launch {
      _uiState.update {
        it.copy(
          isLoading = initial && it.loadBalancers.isEmpty(),
          isRefreshing = !initial,
          errorMessage = null,
        )
      }
      val lbsDeferred = async { loadBalancerRepository.list() }
      val gatewaysDeferred = async { gatewayRepository.list() }
      val analyticsDeferred = async { loadBalancerRepository.getAllAnalytics("24h") }
      val sessionsDeferred = async { accountRepository.getSessions(limit = 5, filter = "all") }

      val lbs = lbsDeferred.await().getOrElse { emptyList() }
      val gateways = gatewaysDeferred.await().getOrElse { emptyList() }
      val analyticsMap: Map<String, AnalyticsMetrics> = analyticsDeferred.await().getOrElse { emptyMap() }
      val sessions = sessionsDeferred.await().getOrNull()?.sessions ?: emptyList()

      val totalReq = analyticsMap.values.sumOf { it.requests }
      val totalErr = analyticsMap.values.sumOf { it.errors }
      val rate = if (totalReq > 0) (totalErr.toDouble() / totalReq.toDouble()) * 100.0 else 0.0

      _uiState.update {
        it.copy(
          isLoading = false,
          isRefreshing = false,
          loadBalancers = lbs,
          gateways = gateways,
          recentSessions = sessions,
          totalRequests24h = totalReq,
          totalErrors24h = totalErr,
          errorRate24h = rate,
        )
      }
    }
  }
}
