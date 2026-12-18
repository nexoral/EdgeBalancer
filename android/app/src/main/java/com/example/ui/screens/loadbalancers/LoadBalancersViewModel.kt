package com.example.ui.screens.loadbalancers

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.model.*
import com.example.data.repository.AuthRepository
import com.example.data.repository.CloudflareRepository
import com.example.data.repository.LoadBalancerRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import javax.inject.Inject

data class LoadBalancersUiState(
  val isLoading: Boolean = true,
  val isRefreshing: Boolean = false,
  val items: List<LoadBalancer> = emptyList(),
  val analyticsMap: Map<String, AnalyticsMetrics> = emptyMap(),
  val searchQuery: String = "",
  val statusFilter: String = "all",
  val selectedBalancer: LoadBalancer? = null,
  val selectedAnalytics: AnalyticsMetrics? = null,
  val selectedAnalyticsPeriod: String = "24h",
  val originIpInfo: OriginIpInfo? = null,
  val isDetailBusy: Boolean = false,
  val zones: List<CloudflareZone> = emptyList(),
  val hostnameValidation: ValidateHostnameResponse? = null,
  val isValidatingHostname: Boolean = false,
  val isDeploying: Boolean = false,
  val activeOperationId: String? = null,
  val activeIdempotencyKey: String? = null,
  val errorMessage: String? = null,
  val actionMessage: String? = null,
)

@HiltViewModel
class LoadBalancersViewModel @Inject constructor(
  private val repository: LoadBalancerRepository,
  private val cloudflareRepository: CloudflareRepository,
  private val authRepository: AuthRepository,
) : ViewModel() {

  private val _uiState = MutableStateFlow(LoadBalancersUiState())
  val uiState: StateFlow<LoadBalancersUiState> = _uiState.asStateFlow()

  val user = authRepository.currentUser
  private var deployJob: Job? = null

  init {
    loadAll(initial = true)
    loadZones()
  }

  fun refresh() {
    loadAll(initial = false)
    loadZones()
  }

  fun updateSearch(query: String) {
    _uiState.update { it.copy(searchQuery = query) }
    loadAll(initial = false)
  }

  fun updateStatusFilter(status: String) {
    _uiState.update { it.copy(statusFilter = status) }
    loadAll(initial = false)
  }

  private fun loadZones() {
    viewModelScope.launch {
      cloudflareRepository.getZones().onSuccess { zones ->
        _uiState.update { it.copy(zones = zones) }
      }
    }
  }

  private fun loadAll(initial: Boolean) {
    viewModelScope.launch {
      val search = _uiState.value.searchQuery
      val status = _uiState.value.statusFilter
      _uiState.update {
        it.copy(
          isLoading = initial && it.items.isEmpty(),
          isRefreshing = !initial,
          errorMessage = null,
        )
      }

      val listDeferred = async { repository.list(search = search, status = status) }
      val analyticsDeferred = async { repository.getAllAnalytics("24h") }

      val listResult = listDeferred.await()
      val analyticsResult = analyticsDeferred.await()

      listResult
        .onSuccess { list ->
          _uiState.update {
            it.copy(
              isLoading = false,
              isRefreshing = false,
              items = list,
              analyticsMap = analyticsResult.getOrDefault(it.analyticsMap),
            )
          }
        }
        .onFailure { err ->
          _uiState.update {
            it.copy(
              isLoading = false,
              isRefreshing = false,
              errorMessage = err.message,
            )
          }
        }
    }
  }

  fun openDetail(lb: LoadBalancer) {
    _uiState.update {
      it.copy(
        selectedBalancer = lb,
        selectedAnalytics = it.analyticsMap[lb.id],
        selectedAnalyticsPeriod = "24h",
        originIpInfo = null,
      )
    }
    viewModelScope.launch {
      repository.getById(lb.id).onSuccess { fresh ->
        _uiState.update { it.copy(selectedBalancer = fresh) }
      }
      loadDetailAnalytics(lb.id, "24h")
    }
  }

  fun closeDetail() {
    _uiState.update {
      it.copy(selectedBalancer = null, selectedAnalytics = null, originIpInfo = null)
    }
  }

  fun loadDetailAnalytics(id: String, period: String) {
    _uiState.update { it.copy(selectedAnalyticsPeriod = period) }
    viewModelScope.launch {
      repository.getAnalytics(id, period).onSuccess { metrics ->
        _uiState.update { it.copy(selectedAnalytics = metrics) }
      }
    }
  }

  fun restartOriginProbe(lbId: String, originIndex: Int) {
    viewModelScope.launch {
      _uiState.update { it.copy(isDetailBusy = true) }
      repository
        .restartOriginHealth(lbId, originIndex)
        .onSuccess {
          val refreshed = repository.getById(lbId).getOrNull()
          _uiState.update {
            it.copy(
              isDetailBusy = false,
              selectedBalancer = refreshed ?: it.selectedBalancer,
              actionMessage = "Health probe triggered for origin #${originIndex + 1}.",
            )
          }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isDetailBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun resolveOriginIp(lbId: String, originUrl: String) {
    val host = runCatching { java.net.URI(originUrl).host }.getOrNull() ?: originUrl
    viewModelScope.launch {
      _uiState.update { it.copy(isDetailBusy = true) }
      repository
        .getOriginIp(lbId, host)
        .onSuccess { info ->
          _uiState.update { it.copy(isDetailBusy = false, originIpInfo = info) }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isDetailBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun pauseBalancer(id: String, mode: String) {
    viewModelScope.launch {
      _uiState.update { it.copy(isDetailBusy = true) }
      repository
        .pause(id, mode)
        .onSuccess { updated ->
          _uiState.update {
            it.copy(
              isDetailBusy = false,
              selectedBalancer = if (it.selectedBalancer?.id == id) updated else it.selectedBalancer,
              items = it.items.map { item -> if (item.id == id) updated else item },
              actionMessage = "Load Balancer paused ($mode).",
            )
          }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isDetailBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun resumeBalancer(id: String) {
    viewModelScope.launch {
      _uiState.update { it.copy(isDetailBusy = true) }
      repository
        .resume(id)
        .onSuccess { updated ->
          _uiState.update {
            it.copy(
              isDetailBusy = false,
              selectedBalancer = if (it.selectedBalancer?.id == id) updated else it.selectedBalancer,
              items = it.items.map { item -> if (item.id == id) updated else item },
              actionMessage = "Load Balancer resumed.",
            )
          }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isDetailBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun deleteBalancer(id: String) {
    viewModelScope.launch {
      _uiState.update { it.copy(isDetailBusy = true) }
      repository
        .delete(id)
        .onSuccess {
          _uiState.update {
            it.copy(
              isDetailBusy = false,
              selectedBalancer = null,
              items = it.items.filterNot { item -> item.id == id },
              actionMessage = "Load Balancer deleted.",
            )
          }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isDetailBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun validateHostname(
    domain: String,
    subdomain: String?,
    zoneId: String?,
    excludeId: String?,
  ) {
    if (domain.isBlank()) return
    viewModelScope.launch {
      _uiState.update { it.copy(isValidatingHostname = true, hostnameValidation = null) }
      repository
        .validateHostname(domain, subdomain, zoneId, excludeId)
        .onSuccess { res ->
          _uiState.update { it.copy(isValidatingHostname = false, hostnameValidation = res) }
        }
        .onFailure { err ->
          _uiState.update {
            it.copy(
              isValidatingHostname = false,
              hostnameValidation = ValidateHostnameResponse(available = false, valid = false, message = err.message),
            )
          }
        }
    }
  }

  fun clearHostnameValidation() {
    _uiState.update { it.copy(hostnameValidation = null) }
  }

  fun deployBalancer(
    editingId: String?,
    request: CreateUpdateLoadBalancerRequest,
    onSuccess: () -> Unit,
  ) {
    val operationId = repository.newOperationId()
    val idempotencyKey = repository.newIdempotencyKey()

    deployJob?.cancel()
    deployJob =
      viewModelScope.launch {
        _uiState.update {
          it.copy(
            isDeploying = true,
            activeOperationId = operationId,
            activeIdempotencyKey = idempotencyKey,
            errorMessage = null,
          )
        }
        val result =
          if (editingId == null) {
            repository.create(request, idempotencyKey, operationId)
          } else {
            repository.update(editingId, request, idempotencyKey, operationId)
          }

        result
          .onSuccess { saved ->
            _uiState.update {
              it.copy(
                isDeploying = false,
                activeOperationId = null,
                activeIdempotencyKey = null,
                selectedBalancer = if (it.selectedBalancer?.id == saved.id) saved else it.selectedBalancer,
                actionMessage = if (editingId == null) "Deployed ${saved.displayDomain}" else "Updated ${saved.displayDomain}",
              )
            }
            loadAll(initial = false)
            onSuccess()
          }
          .onFailure { err ->
            _uiState.update {
              it.copy(
                isDeploying = false,
                activeOperationId = null,
                errorMessage = err.message,
              )
            }
          }
      }
  }

  fun cancelDeployment() {
    val opId = _uiState.value.activeOperationId ?: return
    viewModelScope.launch {
      repository.cancelOperation(opId)
      deployJob?.cancel()
      _uiState.update {
        it.copy(
          isDeploying = false,
          activeOperationId = null,
          actionMessage = "Deployment cancellation requested.",
        )
      }
    }
  }

  fun clearMessages() {
    _uiState.update { it.copy(errorMessage = null, actionMessage = null) }
  }
}
