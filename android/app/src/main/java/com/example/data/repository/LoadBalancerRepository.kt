package com.example.data.repository

import com.example.data.model.*
import com.example.data.remote.EdgeBalancerApi
import com.example.data.remote.safeApiCall
import kotlinx.serialization.json.Json
import java.util.UUID
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class LoadBalancerRepository @Inject constructor(
  private val api: EdgeBalancerApi,
  private val json: Json,
) {
  fun newIdempotencyKey(): String = UUID.randomUUID().toString()
  fun newOperationId(): String = UUID.randomUUID().toString()

  suspend fun list(search: String? = null, status: String? = null): Result<List<LoadBalancer>> =
    safeApiCall(json) {
      api.getLoadBalancers(
        search = search?.takeIf { it.isNotBlank() },
        status = status?.takeIf { it.isNotBlank() && it != "all" },
      )
    }.map { it.loadBalancers }

  suspend fun getById(id: String): Result<LoadBalancer> =
    safeApiCall(json) { api.getLoadBalancer(id) }.mapCatching {
      it.loadBalancer ?: throw IllegalStateException("Load Balancer not found")
    }

  suspend fun create(
    request: CreateUpdateLoadBalancerRequest,
    idempotencyKey: String,
    operationId: String,
  ): Result<LoadBalancer> =
    safeApiCall(json) {
      api.createLoadBalancer(
        idempotencyKey = idempotencyKey,
        operationId = operationId,
        request = request,
      )
    }.mapCatching {
      it.loadBalancer ?: throw IllegalStateException("Missing Load Balancer in response")
    }

  suspend fun update(
    id: String,
    request: CreateUpdateLoadBalancerRequest,
    idempotencyKey: String,
    operationId: String,
  ): Result<LoadBalancer> =
    safeApiCall(json) {
      api.updateLoadBalancer(
        id = id,
        idempotencyKey = idempotencyKey,
        operationId = operationId,
        request = request,
      )
    }.mapCatching {
      it.loadBalancer ?: throw IllegalStateException("Missing Load Balancer in response")
    }

  suspend fun validateHostname(
    domain: String,
    subdomain: String?,
    zoneId: String?,
    excludeId: String? = null,
  ): Result<ValidateHostnameResponse> =
    safeApiCall(json) {
      api.validateLoadBalancerHostname(
        ValidateHostnameRequest(
          domain = domain,
          subdomain = subdomain?.takeIf { it.isNotBlank() },
          zoneId = zoneId,
          excludeLoadBalancerId = excludeId,
        ),
      )
    }

  suspend fun delete(id: String): Result<Unit> =
    safeApiCall(json) { api.deleteLoadBalancer(id) }.map { }

  suspend fun cancelOperation(operationId: String): Result<Unit> =
    safeApiCall(json) { api.cancelLoadBalancerOperation(operationId) }.map { }

  suspend fun pause(id: String, mode: String): Result<LoadBalancer> =
    safeApiCall(json) { api.pauseLoadBalancer(id, PauseRequest(mode)) }.mapCatching {
      it.loadBalancer ?: throw IllegalStateException("Missing Load Balancer")
    }

  suspend fun resume(id: String): Result<LoadBalancer> =
    safeApiCall(json) { api.resumeLoadBalancer(id) }.mapCatching {
      it.loadBalancer ?: throw IllegalStateException("Missing Load Balancer")
    }

  suspend fun getAnalytics(id: String, period: String = "24h"): Result<AnalyticsMetrics> =
    safeApiCall(json) { api.getLoadBalancerAnalytics(id, period) }

  suspend fun getAllAnalytics(period: String = "24h"): Result<Map<String, AnalyticsMetrics>> =
    safeApiCall(json) { api.getAllLoadBalancerAnalytics(period) }.map { data ->
      if (data.analytics.isNotEmpty()) {
        data.analytics
      } else {
        data.items.mapNotNull { item ->
          val key = item.loadBalancerId ?: item.id
          key?.let { it to item }
        }.toMap()
      }
    }

  suspend fun getOriginIp(id: String, hostname: String): Result<OriginIpInfo> =
    safeApiCall(json) { api.getOriginIp(id, hostname) }

  suspend fun restartOriginHealth(id: String, originIndex: Int): Result<Unit> =
    safeApiCall(json) { api.restartOriginHealth(id, RestartOriginRequest(originIndex)) }.map { }
}
