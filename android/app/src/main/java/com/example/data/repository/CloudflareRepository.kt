package com.example.data.repository

import com.example.data.model.CloudflareCredentials
import com.example.data.model.CloudflareCredentialsRequest
import com.example.data.model.CloudflareZone
import com.example.data.remote.EdgeBalancerApi
import com.example.data.remote.safeApiCall
import kotlinx.serialization.json.Json
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class CloudflareRepository @Inject constructor(
  private val api: EdgeBalancerApi,
  private val json: Json,
) {
  suspend fun getCredentials(): Result<CloudflareCredentials> =
    safeApiCall(json) { api.getCloudflareCredentials() }

  suspend fun saveCredentials(
    accountId: String,
    apiToken: String,
    isUpdate: Boolean = false,
  ): Result<CloudflareCredentials> =
    safeApiCall(json) {
      val req = CloudflareCredentialsRequest(accountId = accountId.trim(), apiToken = apiToken.trim())
      if (isUpdate) api.updateCloudflareCredentials(req) else api.saveCloudflareCredentials(req)
    }

  suspend fun getZones(): Result<List<CloudflareZone>> =
    safeApiCall(json) { api.getCloudflareZones() }.map { it.zones }

  suspend fun getOAuthAuthorizeUrl(): Result<String> =
    safeApiCall(json) { api.getCloudflareOAuthUrl() }.map { it.url }

  suspend fun disconnectOAuth(): Result<Unit> =
    safeApiCall(json) { api.disconnectCloudflareOAuth() }.map { }
}
