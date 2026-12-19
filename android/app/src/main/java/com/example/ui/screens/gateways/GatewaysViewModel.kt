package com.example.ui.screens.gateways

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.model.*
import com.example.data.repository.AuthRepository
import com.example.data.repository.CloudflareRepository
import com.example.data.repository.GatewayRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import javax.inject.Inject

data class GatewaysUiState(
  val isLoading: Boolean = true,
  val isRefreshing: Boolean = false,
  val items: List<Gateway> = emptyList(),
  val searchQuery: String = "",
  val statusFilter: String = "all",
  val selectedGateway: Gateway? = null,
  val zones: List<CloudflareZone> = emptyList(),
  val isValidatingHostname: Boolean = false,
  val hostnameValidation: ValidateHostnameResponse? = null,
  val isDeploying: Boolean = false,
  val activeOperationId: String? = null,
  val isDetailBusy: Boolean = false,
  val errorMessage: String? = null,
  val actionMessage: String? = null,
) {
  val filteredItems: List<Gateway>
    get() {
      val q = searchQuery.trim().lowercase()
      return items.filter { gw ->
        val matchesStatus =
          when (statusFilter) {
            "active" -> gw.isActive
            "paused" -> !gw.isActive
            else -> true
          }
        val matchesQuery =
          q.isEmpty() ||
            gw.name.lowercase().contains(q) ||
            gw.displayDomain.lowercase().contains(q)
        matchesStatus && matchesQuery
      }
    }
}

@HiltViewModel
class GatewaysViewModel @Inject constructor(
  private val repository: GatewayRepository,
  private val cloudflareRepository: CloudflareRepository,
  private val authRepository: AuthRepository,
) : ViewModel() {

  private val _uiState = MutableStateFlow(GatewaysUiState())
  val uiState: StateFlow<GatewaysUiState> = _uiState.asStateFlow()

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
  }

  fun updateStatusFilter(status: String) {
    _uiState.update { it.copy(statusFilter = status) }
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
      _uiState.update {
        it.copy(
          isLoading = initial && it.items.isEmpty(),
          isRefreshing = !initial,
          errorMessage = null,
        )
      }
      repository
        .list()
        .onSuccess { list ->
          _uiState.update {
            it.copy(isLoading = false, isRefreshing = false, items = list)
          }
        }
        .onFailure { err ->
          _uiState.update {
            it.copy(isLoading = false, isRefreshing = false, errorMessage = err.message)
          }
        }
    }
  }

  fun openDetail(gateway: Gateway) {
    _uiState.update { it.copy(selectedGateway = gateway) }
    viewModelScope.launch {
      repository.getById(gateway.id).onSuccess { fresh ->
        _uiState.update { it.copy(selectedGateway = fresh) }
      }
    }
  }

  fun closeDetail() {
    _uiState.update { it.copy(selectedGateway = null) }
  }

  fun pauseGateway(id: String, mode: String) {
    viewModelScope.launch {
      _uiState.update { it.copy(isDetailBusy = true) }
      repository
        .pause(id, mode)
        .onSuccess { updated ->
          _uiState.update {
            it.copy(
              isDetailBusy = false,
              selectedGateway = if (it.selectedGateway?.id == id) updated else it.selectedGateway,
              items = it.items.map { item -> if (item.id == id) updated else item },
              actionMessage = "Gateway paused ($mode).",
            )
          }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isDetailBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun resumeGateway(id: String) {
    viewModelScope.launch {
      _uiState.update { it.copy(isDetailBusy = true) }
      repository
        .resume(id)
        .onSuccess { updated ->
          _uiState.update {
            it.copy(
              isDetailBusy = false,
              selectedGateway = if (it.selectedGateway?.id == id) updated else it.selectedGateway,
              items = it.items.map { item -> if (item.id == id) updated else item },
              actionMessage = "Gateway resumed.",
            )
          }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isDetailBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun deleteGateway(id: String) {
    viewModelScope.launch {
      _uiState.update { it.copy(isDetailBusy = true) }
      repository
        .delete(id)
        .onSuccess {
          _uiState.update {
            it.copy(
              isDetailBusy = false,
              selectedGateway = null,
              items = it.items.filterNot { item -> item.id == id },
              actionMessage = "Gateway deleted.",
            )
          }
        }
        .onFailure { err ->
          _uiState.update { it.copy(isDetailBusy = false, errorMessage = err.message) }
        }
    }
  }

  fun validateHostname(domain: String, subdomain: String?, zoneId: String?, gatewayId: String?) {
    if (domain.isBlank()) return
    viewModelScope.launch {
      _uiState.update { it.copy(isValidatingHostname = true, hostnameValidation = null) }
      repository
        .validateHostname(domain, subdomain, zoneId, gatewayId)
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

  fun deployGateway(
    editingId: String?,
    request: CreateUpdateGatewayRequest,
    onSuccess: () -> Unit,
  ) {
    val operationId = repository.newOperationId()
    val idempotencyKey = repository.newIdempotencyKey()
    deployJob?.cancel()
    deployJob =
      viewModelScope.launch {
        _uiState.update {
          it.copy(isDeploying = true, activeOperationId = operationId, errorMessage = null)
        }
        val res =
          if (editingId == null) {
            repository.create(request, idempotencyKey, operationId)
          } else {
            repository.update(editingId, request, idempotencyKey, operationId)
          }

        res
          .onSuccess { saved ->
            _uiState.update {
              it.copy(
                isDeploying = false,
                activeOperationId = null,
                selectedGateway = if (it.selectedGateway?.id == saved.id) saved else it.selectedGateway,
                actionMessage = if (editingId == null) "Deployed ${saved.displayDomain}" else "Updated ${saved.displayDomain}",
              )
            }
            loadAll(initial = false)
            onSuccess()
          }
          .onFailure { err ->
            _uiState.update {
              it.copy(isDeploying = false, activeOperationId = null, errorMessage = err.message)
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
        it.copy(isDeploying = false, activeOperationId = null, actionMessage = "Deployment cancelled.")
      }
    }
  }

  fun clearMessages() {
    _uiState.update { it.copy(errorMessage = null, actionMessage = null) }
  }
}
