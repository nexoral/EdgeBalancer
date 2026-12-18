package com.example.data.repository

import com.example.data.model.*
import com.example.data.remote.EdgeBalancerApi
import com.example.data.remote.safeApiCall
import kotlinx.serialization.json.Json
import java.util.UUID
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class GatewayRepository @Inject constructor(
  private val api: EdgeBalancerApi,
  private val json: Json,
) {
  fun newIdempotencyKey(): String = UUID.randomUUID().toString()
  fun newOperationId(): String = UUID.randomUUID().toString()

  suspend fun list(): Result<List<Gateway>> =
    safeApiCall(json) { api.getGateways() }.map { it.gateways }

  suspend fun getById(id: String): Result<Gateway> =
    safeApiCall(json) { api.getGateway(id) }.mapCatching {
      it.gateway ?: throw IllegalStateException("Gateway not found")
    }

  suspend fun create(
    request: CreateUpdateGatewayRequest,
    idempotencyKey: String,
    operationId: String,
  ): Result<Gateway> =
    safeApiCall(json) {
      api.createGateway(
        idempotencyKey = idempotencyKey,
        operationId = operationId,
        request = request,
      )
    }.mapCatching {
      it.gateway ?: throw IllegalStateException("Missing Gateway in response")
    }

  suspend fun update(
    id: String,
    request: CreateUpdateGatewayRequest,
    idempotencyKey: String,
    operationId: String,
  ): Result<Gateway> =
    safeApiCall(json) {
      api.updateGateway(
        id = id,
        idempotencyKey = idempotencyKey,
        operationId = operationId,
        request = request,
      )
    }.mapCatching {
      it.gateway ?: throw IllegalStateException("Missing Gateway in response")
    }

  suspend fun delete(id: String): Result<Unit> =
    safeApiCall(json) { api.deleteGateway(id) }.map { }

  suspend fun validateHostname(
    domain: String,
    subdomain: String?,
    zoneId: String?,
    gatewayId: String? = null,
  ): Result<ValidateHostnameResponse> =
    safeApiCall(json) {
      api.validateGatewayHostname(
        ValidateHostnameRequest(
          domain = domain,
          subdomain = subdomain?.takeIf { it.isNotBlank() },
          zoneId = zoneId,
          gatewayId = gatewayId,
        ),
      )
    }

  suspend fun cancelOperation(operationId: String): Result<Unit> =
    safeApiCall(json) { api.cancelGatewayOperation(operationId) }.map { }

  suspend fun pause(id: String, mode: String): Result<Gateway> =
    safeApiCall(json) { api.pauseGateway(id, PauseRequest(mode)) }.mapCatching {
      it.gateway ?: throw IllegalStateException("Missing Gateway")
    }

  suspend fun resume(id: String): Result<Gateway> =
    safeApiCall(json) { api.resumeGateway(id) }.mapCatching {
      it.gateway ?: throw IllegalStateException("Missing Gateway")
    }
}
