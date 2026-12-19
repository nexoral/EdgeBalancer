package com.example.data.model

import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNames
import kotlinx.serialization.json.JsonObject

@Serializable
data class ApiEnvelope<T>(
  val success: Boolean = false,
  val data: T? = null,
  val message: String? = null,
  val code: String? = null,
)

@Serializable
data class User(
  val id: String = "",
  val name: String? = null,
  val email: String? = null,
  val phoneNumber: String? = null,
  val username: String? = null,
  val authProvider: String? = null,
  val hasCloudflareCredentials: Boolean = false,
  val cloudflareOAuthConnected: Boolean = false,
  val cloudflareAccountId: String? = null,
  val cloudflareApiToken: String? = null,
  val totpEnabled: Boolean = false,
  val totpDevices: List<TotpDevice> = emptyList(),
  val passkeys: List<PasskeyInfo> = emptyList(),
  val preferredSecondFactor: String? = null,
  val plan: String = "free",
  val planExpiresAt: String? = null,
  val isPro: Boolean = false,
  val isSubscribed: Boolean = false,
  val hasEverSubscribed: Boolean = false,
  val dpdpConsentAt: String? = null,
  val dpdpConsentVersion: String? = null,
) {
  val hasProAccess: Boolean
    get() = isPro || plan.lowercase() in setOf("pro", "pro-annual", "student", "student-annual", "trial")
}

@Serializable
data class TotpDevice(
  val id: String = "",
  val name: String = "Authenticator",
  val createdAt: String? = null,
)

@Serializable
data class PasskeyInfo(
  val id: String = "",
  val name: String = "Passkey",
  val createdAt: String? = null,
)

@Serializable
data class UserWrapper(
  val user: User? = null,
)

@Serializable
data class GoogleAuthRequest(
  val idToken: String,
  val dpdpConsentVersion: String = "1.0",
)

@Serializable
data class GoogleAuthResponseData(
  val user: User? = null,
  val twoFactorRequired: Boolean = false,
  val methods: List<String> = emptyList(),
  val preferred: String? = null,
)

@Serializable
data class PhoneUpdateRequest(
  val phone: String,
)

@Serializable
data class PhoneUpdateResponse(
  val phoneNumber: String? = null,
)

@Serializable
data class TotpVerifyRequest(
  val code: String,
)

@Serializable
data class TotpSetupRequest(
  val name: String,
)

@Serializable
data class TotpSetupResponse(
  val deviceId: String = "",
  val secret: String = "",
  val otpauthUrl: String = "",
  val qrCodeDataUrl: String? = null,
)

@Serializable
data class TotpConfirmRequest(
  val deviceId: String,
  val code: String,
)

@Serializable
data class TotpRemoveRequest(
  val deviceId: String,
  val code: String,
)

@Serializable
data class PasskeyAuthVerifyRequest(
  val response: JsonElement,
)

@Serializable
data class PasskeyRegisterVerifyRequest(
  val response: JsonElement,
  val name: String,
)

@Serializable
data class PasskeyRemoveRequest(
  val passkeyId: String,
)

@Serializable
data class RenameSecondFactorRequest(
  val kind: String,
  val id: String,
  val name: String,
)

@Serializable
data class SecondFactorPreferenceRequest(
  val method: String? = null,
)

// ==================== Cloudflare ====================

@Serializable
data class CloudflareCredentials(
  val accountId: String? = null,
  val apiToken: String? = null,
  val connected: Boolean = false,
  val oauthConnected: Boolean = false,
)

@Serializable
data class CloudflareCredentialsRequest(
  val accountId: String,
  val apiToken: String,
)

@Serializable
data class CloudflareZone(
  val id: String = "",
  val name: String = "",
  val status: String = "active",
)

@Serializable
data class CloudflareZonesData(
  val zones: List<CloudflareZone> = emptyList(),
)

@Serializable
data class CloudflareOAuthAuthorizeData(
  val url: String = "",
)

// ==================== Load Balancers ====================

@Serializable
data class Origin(
  val url: String = "",
  val weight: Int = 1,
  val healthPath: String? = null,
  val geoCities: String? = null,
  val geoSubdivisions: String? = null,
  val geoCountries: String? = null,
  val geoContinents: String? = null,
  val isFallback: Boolean = false,
)

@Serializable
data class OriginHealth(
  val originIndex: Int = 0,
  val url: String = "",
  val healthy: Boolean = true,
  val status: String? = null,
  val statusCode: Int? = null,
  val latencyMs: Long? = null,
  val lastCheckedAt: String? = null,
  val error: String? = null,
)

@Serializable
data class PathRoute(
  val path: String = "/",
  val originIndex: Int = 0,
  val priority: Int = 1,
)

@Serializable
data class GatewayPathRoute(
  val path: String = "/",
  val upstreamIndex: Int = 0,
  val priority: Int = 1,
)

@Serializable
data class PathRateLimit(
  val path: String = "/",
  val requestsPerMinute: Int = 60,
  val priority: Int = 1,
)

@Serializable
data class PlacementConfig(
  val smartPlacement: Boolean? = null,
  val region: String? = null,
)

@Serializable
data class LoadBalancer(
  val id: String = "",
  val name: String = "",
  val scriptName: String? = null,
  val zoneId: String = "",
  val domain: String = "",
  val subdomain: String? = null,
  val fullDomain: String? = null,
  val status: String = "active",
  val pauseMode: String? = null,
  val origins: List<Origin> = emptyList(),
  val originHealth: List<OriginHealth> = emptyList(),
  val strategy: String = "round-robin",
  val weightedEnabled: Boolean = false,
  val exposeRealOrigin: Boolean = false,
  val corsEnabled: Boolean = false,
  val corsOrigins: List<String> = emptyList(),
  val rateLimitEnabled: Boolean = false,
  val rateLimitRequestsPerMinute: Int? = null,
  val pathRoutes: List<PathRoute> = emptyList(),
  val pathRateLimits: List<PathRateLimit> = emptyList(),
  val healthCheckEnabled: Boolean = true,
  val healthCheckIntervalSeconds: Int = 60,
  val placement: PlacementConfig? = null,
  val createdAt: String? = null,
  val updatedAt: String? = null,
) {
  val displayDomain: String
    get() =
      fullDomain?.takeIf { it.isNotBlank() }
        ?: if (!subdomain.isNullOrBlank()) "$subdomain.$domain" else domain

  val isActive: Boolean
    get() = status.equals("active", ignoreCase = true)
}

@Serializable
data class LoadBalancersListData(
  val loadBalancers: List<LoadBalancer> = emptyList(),
)

@Serializable
data class LoadBalancerWrapperData(
  val loadBalancer: LoadBalancer? = null,
)

@Serializable
data class CreateUpdateLoadBalancerRequest(
  val name: String,
  val zoneId: String,
  val domain: String,
  val subdomain: String? = null,
  val origins: List<Origin>,
  val strategy: String,
  val weightedEnabled: Boolean,
  val exposeRealOrigin: Boolean = false,
  val corsEnabled: Boolean = false,
  val corsOrigins: List<String> = emptyList(),
  val rateLimitEnabled: Boolean = false,
  val rateLimitRequestsPerMinute: Int? = null,
  val pathRoutes: List<PathRoute> = emptyList(),
  val pathRateLimits: List<PathRateLimit> = emptyList(),
  val healthCheckEnabled: Boolean = true,
  val healthCheckIntervalSeconds: Int = 60,
  val placement: PlacementConfig? = null,
)

@Serializable
data class ValidateHostnameRequest(
  val domain: String,
  val subdomain: String? = null,
  val zoneId: String? = null,
  val excludeLoadBalancerId: String? = null,
  val gatewayId: String? = null,
)

@Serializable
data class ValidateHostnameResponse(
  val available: Boolean = true,
  val valid: Boolean = true,
  val fullDomain: String? = null,
  val reason: String? = null,
  val message: String? = null,
)

@Serializable
data class PauseRequest(
  val mode: String,
)

@Serializable
data class RestartOriginRequest(
  val originIndex: Int,
)

@Serializable
data class AnalyticsMetrics(
  val id: String? = null,
  val loadBalancerId: String? = null,
  val requests: Long = 0,
  val errors: Long = 0,
  val errorRate: Double = 0.0,
  val period: String? = null,
)

@Serializable
data class BatchAnalyticsData(
  val analytics: Map<String, AnalyticsMetrics> = emptyMap(),
  val items: List<AnalyticsMetrics> = emptyList(),
)

@Serializable
data class OriginIpInfo(
  val hostname: String? = null,
  val ip: String? = null,
  val ips: List<String> = emptyList(),
  val ipv4: List<String> = emptyList(),
  val ipv6: List<String> = emptyList(),
)

// ==================== Gateways ====================

@Serializable
data class Upstream(
  val url: String = "",
  val weight: Int = 1,
)

@Serializable
data class RbacRule(
  val path: String = "/",
  val requiredRoles: List<String> = emptyList(),
)

@Serializable
data class JwtAuthConfig(
  val enabled: Boolean = false,
  val headerName: String = "Authorization",
  val algorithms: List<String> = listOf("RS256"),
  val issuer: String? = null,
  val rbacRules: List<RbacRule> = emptyList(),
  val injectHeaders: Boolean = false,
)

@Serializable
data class HeaderSetRule(
  val name: String = "",
  val value: String = "",
)

@Serializable
data class HeaderMutationSet(
  val set: List<HeaderSetRule> = emptyList(),
  val remove: List<String> = emptyList(),
)

@Serializable
data class HeaderTransforms(
  val request: HeaderMutationSet = HeaderMutationSet(),
  val response: HeaderMutationSet = HeaderMutationSet(),
)

@Serializable
data class CacheConfig(
  val enabled: Boolean = false,
  val ttlSeconds: Int = 60,
  val paths: List<String> = emptyList(),
  val normalizeQuery: Boolean = false,
)

@Serializable
data class CanaryConfig(
  val enabled: Boolean = false,
  val percentage: Int = 10,
  val upstreamIndex: Int = 0,
)

@Serializable
data class IpRule(
  val value: String = "",
  val action: String = "allow",
)

@Serializable
data class MockRoute(
  val path: String = "/health",
  val method: String = "GET",
  val status: Int = 200,
  val body: String = "{}",
  val contentType: String = "application/json",
)

@Serializable
data class BffRoute(
  val path: String = "/",
  val upstreamIndices: List<Int> = emptyList(),
  val priority: Int = 1,
)

@Serializable
data class ShadowConfig(
  val enabled: Boolean = false,
  val percentage: Int = 10,
  val upstreamIndex: Int = 0,
)

@Serializable
data class SchemaRule(
  val path: String = "/",
  val method: String? = null,
  val requiredFields: List<String> = emptyList(),
  val fieldTypes: Map<String, String> = emptyMap(),
)

@Serializable
data class BodyTransform(
  val path: String = "/",
  val phase: String = "request",
  val stripFields: List<String> = emptyList(),
  val renameFields: Map<String, String> = emptyMap(),
)

@Serializable
data class Gateway(
  val id: String = "",
  val name: String = "",
  val scriptName: String? = null,
  val zoneId: String = "",
  val domain: String = "",
  val subdomain: String? = null,
  val fullDomain: String? = null,
  val status: String = "active",
  val pauseMode: String? = null,
  val upstreams: List<Upstream> = emptyList(),
  val pathRoutes: List<GatewayPathRoute> = emptyList(),
  val corsEnabled: Boolean = false,
  val corsOrigins: List<String> = emptyList(),
  val jwtAuth: JwtAuthConfig? = null,
  val headerTransforms: HeaderTransforms? = null,
  val cacheConfig: CacheConfig? = null,
  val canary: CanaryConfig? = null,
  val ipRules: List<IpRule> = emptyList(),
  val mockRoutes: List<MockRoute> = emptyList(),
  val rateLimitEnabled: Boolean = false,
  val rateLimitRequestsPerMinute: Int? = null,
  val rateLimitKeyType: String? = null,
  val pathRateLimits: List<PathRateLimit> = emptyList(),
  val bffRoutes: List<BffRoute> = emptyList(),
  val shadowConfig: ShadowConfig? = null,
  val schemaRules: List<SchemaRule> = emptyList(),
  val bodyTransforms: List<BodyTransform> = emptyList(),
  val placement: PlacementConfig? = null,
  val createdAt: String? = null,
  val updatedAt: String? = null,
) {
  val displayDomain: String
    get() =
      fullDomain?.takeIf { it.isNotBlank() }
        ?: if (!subdomain.isNullOrBlank()) "$subdomain.$domain" else domain

  val isActive: Boolean
    get() = status.equals("active", ignoreCase = true)
}

@Serializable
data class GatewaysListData(
  val gateways: List<Gateway> = emptyList(),
)

@Serializable
data class GatewayWrapperData(
  val gateway: Gateway? = null,
)

@Serializable
data class CreateUpdateGatewayRequest(
  val name: String,
  val zoneId: String,
  val domain: String,
  val subdomain: String? = null,
  val upstreams: List<Upstream>,
  val pathRoutes: List<GatewayPathRoute> = emptyList(),
  val corsEnabled: Boolean = false,
  val corsOrigins: List<String> = emptyList(),
  val jwtAuth: JwtAuthConfig? = null,
  val headerTransforms: HeaderTransforms? = null,
  val cacheConfig: CacheConfig? = null,
  val canary: CanaryConfig? = null,
  val ipRules: List<IpRule> = emptyList(),
  val mockRoutes: List<MockRoute> = emptyList(),
  val rateLimitEnabled: Boolean = false,
  val rateLimitRequestsPerMinute: Int? = null,
  val rateLimitKeyType: String? = null,
  val pathRateLimits: List<PathRateLimit> = emptyList(),
  val bffRoutes: List<BffRoute> = emptyList(),
  val shadowConfig: ShadowConfig? = null,
  val schemaRules: List<SchemaRule> = emptyList(),
  val bodyTransforms: List<BodyTransform> = emptyList(),
  val placement: PlacementConfig? = null,
)

// ==================== AI Agent ====================

@Serializable
data class AiChatMessage(
  val role: String,
  val content: String,
)

@Serializable
data class AiClientContext(
  val timezone: String,
  val viewport: String = "mobile",
  val displayMode: String = "android",
  val sentAt: Long = System.currentTimeMillis(),
)

@Serializable
data class AiGenerateRequest(
  val prompt: String,
  val messages: List<AiChatMessage> = emptyList(),
  val conversationId: String? = null,
  val preferredProvider: String? = null,
  val clientContext: AiClientContext,
)

sealed interface AiSseEvent {
  data class RunStart(val runId: String) : AiSseEvent
  data class ModelActive(val model: String) : AiSseEvent
  data class ModelSwitch(val from: String, val to: String, val reason: String) : AiSseEvent
  data class Status(val message: String, val progress: Float?) : AiSseEvent
  data class ToolStart(val name: String, val args: String) : AiSseEvent
  data class ToolResult(val name: String, val ok: Boolean, val summary: String) : AiSseEvent
  data class CompactionStart(val tokensBefore: Int) : AiSseEvent
  data class CompactionResult(val ok: Boolean, val tokensBefore: Int, val tokensAfter: Int, val tokensSaved: Int) : AiSseEvent
  data class ContextUsage(val tokens: Int, val tokenBudget: Int) : AiSseEvent
  data class Token(val text: String) : AiSseEvent
  data class Done(val outcome: String, val message: String, val loadBalancers: List<LoadBalancer>) : AiSseEvent
  data class Error(val message: String) : AiSseEvent
}

@Serializable
data class AiRunListItem(
  @OptIn(ExperimentalSerializationApi::class)
  @JsonNames("_id", "id")
  val id: String = "",
  val prompt: String? = null,
  val outcome: String? = null,
  val status: String? = null,
  val modelsUsed: List<String> = emptyList(),
  val durationMs: Long? = null,
  val createdAt: String? = null,
  val resumable: Boolean = false,
)

@Serializable
data class AiRunsPageData(
  val runs: List<AiRunListItem> = emptyList(),
  val nextCursor: String? = null,
  val hasMore: Boolean = false,
)

@Serializable
data class AiToolCallRecord(
  val name: String = "",
  val ok: Boolean = true,
  val summary: String? = null,
  val args: JsonObject? = null,
)

@Serializable
data class AiRunTurn(
  val role: String = "assistant",
  val content: String = "",
  val timestamp: String? = null,
)

@Serializable
data class AiRunDetail(
  @OptIn(ExperimentalSerializationApi::class)
  @JsonNames("_id", "id")
  val id: String = "",
  val prompt: String? = null,
  val outcome: String? = null,
  val turns: List<AiRunTurn> = emptyList(),
  val modelsUsed: List<String> = emptyList(),
  val toolCalls: List<AiToolCallRecord> = emptyList(),
  val durationMs: Long? = null,
  val resumable: Boolean = false,
  val createdAt: String? = null,
)

@Serializable
data class AiRunDetailWrapper(
  val run: AiRunDetail? = null,
)

// ==================== Sessions & Worker Scripts ====================

@Serializable
data class DeploymentSession(
  @OptIn(ExperimentalSerializationApi::class)
  @JsonNames("_id", "id")
  val id: String = "",
  val resourceType: String? = null,
  val type: String? = null,
  val resourceId: String? = null,
  val loadBalancerId: String? = null,
  val name: String? = null,
  val loadBalancerName: String? = null,
  val scriptName: String? = null,
  val domain: String? = null,
  val subdomain: String? = null,
  val fullDomain: String? = null,
  val strategy: String? = null,
  val actionType: String? = null,
  val status: String = "active",
  @OptIn(ExperimentalSerializationApi::class)
  @JsonNames("isActive", "active")
  val active: Boolean = true,
  val action: String? = null,
  val createdAt: String? = null,
  val updatedAt: String? = null,
) {
  val displayTitle: String
    get() = loadBalancerName ?: name ?: scriptName ?: fullDomain ?: domain ?: id.take(12)

  val displayKind: String
    get() = (actionType ?: resourceType ?: type ?: "worker").replaceFirstChar { it.uppercase() }
}

@Serializable
data class SessionsPageData(
  val sessions: List<DeploymentSession> = emptyList(),
  val nextCursor: String? = null,
  val hasMore: Boolean = false,
)

@Serializable
data class WorkerScriptData(
  val script: String = "",
  val code: String? = null,
  val scriptName: String? = null,
) {
  val sourceCode: String
    get() = script.ifBlank { code.orEmpty() }
}

// ==================== Payments ====================

@Serializable
data class CreatePaymentRequest(
  val planType: String,
  val phone: String,
)

@Serializable
data class UpgradePaymentRequest(
  val toPlan: String,
  val phone: String,
)

@Serializable
data class VerifyPaymentRequest(
  val orderId: String,
)

@Serializable
data class PaymentOrderResponse(
  val orderId: String = "",
  val paymentSessionId: String? = null,
  val checkoutUrl: String? = null,
  val amount: Double? = null,
  val currency: String? = null,
  val status: String? = null,
  val user: User? = null,
)

@Serializable
data class PaymentHistoryItem(
  val id: String = "",
  val orderId: String? = null,
  val planType: String? = null,
  val plan: String? = null,
  val amount: Double? = null,
  val currency: String = "INR",
  val status: String = "pending",
  val createdAt: String? = null,
)

@Serializable
data class PaymentHistoryPageData(
  val payments: List<PaymentHistoryItem> = emptyList(),
  val history: List<PaymentHistoryItem> = emptyList(),
  val nextCursor: String? = null,
  val hasMore: Boolean = false,
) {
  val items: List<PaymentHistoryItem>
    get() = payments.ifEmpty { history }
}

// ==================== Public Stats ====================

@Serializable
data class PublicStats(
  val users: Long = 0,
  val loadBalancers: Long = 0,
  val gateways: Long = 0,
  val origins: Long = 0,
  val upstreams: Long = 0,
  val activeBalancers: Long = 0,
  val activeGateways: Long = 0,
  val aiRuns: Long = 0,
  val scriptsDeployed: Long = 0,
)
