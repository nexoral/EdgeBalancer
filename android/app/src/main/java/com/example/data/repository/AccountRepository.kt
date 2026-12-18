package com.example.data.repository

import com.example.data.model.*
import com.example.data.remote.EdgeBalancerApi
import com.example.data.remote.safeApiCall
import kotlinx.serialization.json.Json
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class AccountRepository @Inject constructor(
  private val api: EdgeBalancerApi,
  private val json: Json,
) {
  suspend fun getSessions(
    cursor: String? = null,
    limit: Int = 20,
    filter: String = "all",
  ): Result<SessionsPageData> =
    safeApiCall(json) { api.getSessions(cursor = cursor, limit = limit, filter = filter) }

  suspend fun getSessionScript(sessionId: String): Result<WorkerScriptData> =
    safeApiCall(json) { api.getSessionScript(sessionId) }

  suspend fun createPayment(planType: String, phone: String): Result<PaymentOrderResponse> =
    safeApiCall(json) { api.createPayment(CreatePaymentRequest(planType = planType, phone = phone)) }

  suspend fun upgradePayment(toPlan: String, phone: String): Result<PaymentOrderResponse> =
    safeApiCall(json) { api.upgradePayment(UpgradePaymentRequest(toPlan = toPlan, phone = phone)) }

  suspend fun verifyPayment(orderId: String): Result<PaymentOrderResponse> =
    safeApiCall(json) { api.verifyPayment(VerifyPaymentRequest(orderId = orderId)) }

  suspend fun getPaymentHistory(
    cursor: String? = null,
    limit: Int = 20,
  ): Result<PaymentHistoryPageData> =
    safeApiCall(json) { api.getPaymentHistory(cursor = cursor, limit = limit) }

  suspend fun getPublicStats(): Result<PublicStats> =
    safeApiCall(json) { api.getPublicStats() }
}
