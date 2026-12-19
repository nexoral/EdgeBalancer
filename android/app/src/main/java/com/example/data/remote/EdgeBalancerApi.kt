package com.example.data.remote

import com.example.data.model.*
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import retrofit2.http.*

interface EdgeBalancerApi {

  // ==================== Auth & Profile ====================

  @POST("auth/google")
  suspend fun signInWithGoogle(
    @Body request: GoogleAuthRequest,
  ): ApiEnvelope<GoogleAuthResponseData>

  @GET("auth/me")
  suspend fun getMe(): ApiEnvelope<UserWrapper>

  @GET("user/profile")
  suspend fun getUserProfile(): ApiEnvelope<UserWrapper>

  @POST("auth/logout")
  suspend fun logout(): ApiEnvelope<JsonElement>

  @PUT("auth/phone")
  suspend fun updatePhone(
    @Body request: PhoneUpdateRequest,
  ): ApiEnvelope<PhoneUpdateResponse>

  @POST("auth/2fa/verify")
  suspend fun verifyTotp(
    @Body request: TotpVerifyRequest,
  ): ApiEnvelope<UserWrapper>

  @POST("auth/2fa/setup")
  suspend fun setupTotp(
    @Body request: TotpSetupRequest,
  ): ApiEnvelope<TotpSetupResponse>

  @POST("auth/2fa/confirm")
  suspend fun confirmTotp(
    @Body request: TotpConfirmRequest,
  ): ApiEnvelope<UserWrapper>

  @POST("auth/2fa/remove")
  suspend fun removeTotp(
    @Body request: TotpRemoveRequest,
  ): ApiEnvelope<UserWrapper>

  @POST("auth/2fa/passkey/auth/options")
  suspend fun getPasskeyAuthOptions(): ApiEnvelope<JsonObject>

  @POST("auth/2fa/passkey/auth/verify")
  suspend fun verifyPasskeyAuth(
    @Body request: PasskeyAuthVerifyRequest,
  ): ApiEnvelope<UserWrapper>

  @POST("auth/2fa/passkey/register/options")
  suspend fun getPasskeyRegisterOptions(): ApiEnvelope<JsonObject>

  @POST("auth/2fa/passkey/register/verify")
  suspend fun verifyPasskeyRegister(
    @Body request: PasskeyRegisterVerifyRequest,
  ): ApiEnvelope<UserWrapper>

  @POST("auth/2fa/passkey/remove")
  suspend fun removePasskey(
    @Body request: PasskeyRemoveRequest,
  ): ApiEnvelope<UserWrapper>

  @POST("auth/2fa/rename")
  suspend fun renameSecondFactor(
    @Body request: RenameSecondFactorRequest,
  ): ApiEnvelope<UserWrapper>

  @POST("auth/2fa/preference")
  suspend fun setSecondFactorPreference(
    @Body request: SecondFactorPreferenceRequest,
  ): ApiEnvelope<UserWrapper>

  // ==================== Cloudflare ====================

  @GET("cloudflare/credentials")
  suspend fun getCloudflareCredentials(): ApiEnvelope<CloudflareCredentials>

  @POST("cloudflare/credentials")
  suspend fun saveCloudflareCredentials(
    @Body request: CloudflareCredentialsRequest,
  ): ApiEnvelope<CloudflareCredentials>

  @PUT("cloudflare/credentials")
  suspend fun updateCloudflareCredentials(
    @Body request: CloudflareCredentialsRequest,
  ): ApiEnvelope<CloudflareCredentials>

  @GET("cloudflare/zones")
  suspend fun getCloudflareZones(): ApiEnvelope<CloudflareZonesData>

  @GET("cloudflare/oauth/authorize")
  suspend fun getCloudflareOAuthUrl(): ApiEnvelope<CloudflareOAuthAuthorizeData>

  @POST("cloudflare/oauth/disconnect")
  suspend fun disconnectCloudflareOAuth(): ApiEnvelope<JsonElement>

  // ==================== Load Balancers ====================

  @GET("loadbalancers")
  suspend fun getLoadBalancers(
    @Query("search") search: String? = null,
    @Query("status") status: String? = null,
  ): ApiEnvelope<LoadBalancersListData>

  @GET("loadbalancers/{id}")
  suspend fun getLoadBalancer(
    @Path("id") id: String,
  ): ApiEnvelope<LoadBalancerWrapperData>

  @POST("loadbalancers")
  suspend fun createLoadBalancer(
    @Header("Idempotency-Key") idempotencyKey: String,
    @Header("X-Operation-Id") operationId: String,
    @Body request: CreateUpdateLoadBalancerRequest,
  ): ApiEnvelope<LoadBalancerWrapperData>

  @PUT("loadbalancers/{id}")
  suspend fun updateLoadBalancer(
    @Path("id") id: String,
    @Header("Idempotency-Key") idempotencyKey: String,
    @Header("X-Operation-Id") operationId: String,
    @Body request: CreateUpdateLoadBalancerRequest,
  ): ApiEnvelope<LoadBalancerWrapperData>

  @POST("loadbalancers/validate-hostname")
  suspend fun validateLoadBalancerHostname(
    @Body request: ValidateHostnameRequest,
  ): ApiEnvelope<ValidateHostnameResponse>

  @DELETE("loadbalancers/{id}")
  suspend fun deleteLoadBalancer(
    @Path("id") id: String,
  ): ApiEnvelope<JsonElement>

  @POST("loadbalancers/operations/{operationId}/cancel")
  suspend fun cancelLoadBalancerOperation(
    @Path("operationId") operationId: String,
  ): ApiEnvelope<JsonElement>

  @POST("loadbalancers/{id}/pause")
  suspend fun pauseLoadBalancer(
    @Path("id") id: String,
    @Body request: PauseRequest,
  ): ApiEnvelope<LoadBalancerWrapperData>

  @POST("loadbalancers/{id}/resume")
  suspend fun resumeLoadBalancer(
    @Path("id") id: String,
  ): ApiEnvelope<LoadBalancerWrapperData>

  @GET("loadbalancers/{id}/analytics")
  suspend fun getLoadBalancerAnalytics(
    @Path("id") id: String,
    @Query("period") period: String = "24h",
  ): ApiEnvelope<AnalyticsMetrics>

  @GET("loadbalancers/analytics")
  suspend fun getAllLoadBalancerAnalytics(
    @Query("period") period: String = "24h",
  ): ApiEnvelope<BatchAnalyticsData>

  @GET("loadbalancers/{id}/origin-ip")
  suspend fun getOriginIp(
    @Path("id") id: String,
    @Query("hostname") hostname: String,
  ): ApiEnvelope<OriginIpInfo>

  @POST("loadbalancers/{id}/health/restart-origin")
  suspend fun restartOriginHealth(
    @Path("id") id: String,
    @Body request: RestartOriginRequest,
  ): ApiEnvelope<JsonElement>

  // ==================== API Gateways ====================

  @GET("gateways")
  suspend fun getGateways(): ApiEnvelope<GatewaysListData>

  @GET("gateways/{id}")
  suspend fun getGateway(
    @Path("id") id: String,
  ): ApiEnvelope<GatewayWrapperData>

  @POST("gateways")
  suspend fun createGateway(
    @Header("Idempotency-Key") idempotencyKey: String,
    @Header("X-Operation-Id") operationId: String,
    @Body request: CreateUpdateGatewayRequest,
  ): ApiEnvelope<GatewayWrapperData>

  @PUT("gateways/{id}")
  suspend fun updateGateway(
    @Path("id") id: String,
    @Header("Idempotency-Key") idempotencyKey: String,
    @Header("X-Operation-Id") operationId: String,
    @Body request: CreateUpdateGatewayRequest,
  ): ApiEnvelope<GatewayWrapperData>

  @DELETE("gateways/{id}")
  suspend fun deleteGateway(
    @Path("id") id: String,
  ): ApiEnvelope<JsonElement>

  @POST("gateways/validate-hostname")
  suspend fun validateGatewayHostname(
    @Body request: ValidateHostnameRequest,
  ): ApiEnvelope<ValidateHostnameResponse>

  @POST("gateways/operations/{operationId}/cancel")
  suspend fun cancelGatewayOperation(
    @Path("operationId") operationId: String,
  ): ApiEnvelope<JsonElement>

  @POST("gateways/{id}/pause")
  suspend fun pauseGateway(
    @Path("id") id: String,
    @Body request: PauseRequest,
  ): ApiEnvelope<GatewayWrapperData>

  @POST("gateways/{id}/resume")
  suspend fun resumeGateway(
    @Path("id") id: String,
  ): ApiEnvelope<GatewayWrapperData>

  // ==================== AI Agent Runs ====================

  @GET("ai/runs")
  suspend fun getAiRuns(
    @Query("cursor") cursor: String? = null,
    @Query("limit") limit: Int = 20,
  ): ApiEnvelope<AiRunsPageData>

  @GET("ai/runs/{id}")
  suspend fun getAiRunDetail(
    @Path("id") id: String,
  ): ApiEnvelope<AiRunDetailWrapper>

  // ==================== Sessions & Worker Scripts ====================

  @GET("sessions")
  suspend fun getSessions(
    @Query("cursor") cursor: String? = null,
    @Query("limit") limit: Int = 20,
    @Query("filter") filter: String = "all",
  ): ApiEnvelope<SessionsPageData>

  @GET("sessions/{id}/script")
  suspend fun getSessionScript(
    @Path("id") id: String,
  ): ApiEnvelope<WorkerScriptData>

  // ==================== Payments ====================

  @POST("payments")
  suspend fun createPayment(
    @Body request: CreatePaymentRequest,
  ): ApiEnvelope<PaymentOrderResponse>

  @POST("payments/upgrade")
  suspend fun upgradePayment(
    @Body request: UpgradePaymentRequest,
  ): ApiEnvelope<PaymentOrderResponse>

  @POST("payments/verify")
  suspend fun verifyPayment(
    @Body request: VerifyPaymentRequest,
  ): ApiEnvelope<PaymentOrderResponse>

  @GET("payments/history")
  suspend fun getPaymentHistory(
    @Query("cursor") cursor: String? = null,
    @Query("limit") limit: Int = 20,
  ): ApiEnvelope<PaymentHistoryPageData>

  // ==================== Public Stats ====================

  @GET("stats/public")
  suspend fun getPublicStats(): ApiEnvelope<PublicStats>
}
