package com.example.di

import com.example.BuildConfig
import com.example.data.local.EncryptedCookieJar
import com.example.data.remote.AuthAndRateLimitInterceptor
import com.example.data.remote.EdgeBalancerApi
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory
import java.util.concurrent.TimeUnit
import javax.inject.Named
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object NetworkModule {

  @Provides
  @Singleton
  fun provideJson(): Json =
    Json {
      ignoreUnknownKeys = true
      encodeDefaults = true
      coerceInputValues = true
      isLenient = true
    }

  @Provides
  @Singleton
  fun provideLoggingInterceptor(): HttpLoggingInterceptor =
    HttpLoggingInterceptor().apply {
      level =
        if (BuildConfig.DEBUG) HttpLoggingInterceptor.Level.BASIC
        else HttpLoggingInterceptor.Level.NONE
    }

  @Provides
  @Singleton
  fun provideOkHttpClient(
    cookieJar: EncryptedCookieJar,
    authAndRateLimitInterceptor: AuthAndRateLimitInterceptor,
    loggingInterceptor: HttpLoggingInterceptor,
  ): OkHttpClient =
    OkHttpClient.Builder()
      .cookieJar(cookieJar)
      .addInterceptor(authAndRateLimitInterceptor)
      .addInterceptor(loggingInterceptor)
      .connectTimeout(30, TimeUnit.SECONDS)
      .readTimeout(90, TimeUnit.SECONDS)
      .writeTimeout(60, TimeUnit.SECONDS)
      .build()

  @Provides
  @Singleton
  @Named("streaming")
  fun provideStreamingOkHttpClient(
    cookieJar: EncryptedCookieJar,
    authAndRateLimitInterceptor: AuthAndRateLimitInterceptor,
  ): OkHttpClient =
    OkHttpClient.Builder()
      .cookieJar(cookieJar)
      .addInterceptor(authAndRateLimitInterceptor)
      .connectTimeout(30, TimeUnit.SECONDS)
      .readTimeout(5, TimeUnit.MINUTES)
      .writeTimeout(60, TimeUnit.SECONDS)
      .build()

  @Provides
  @Singleton
  fun provideRetrofit(
    okHttpClient: OkHttpClient,
    json: Json,
  ): Retrofit {
    val contentType = "application/json".toMediaType()
    val baseUrl = BuildConfig.API_BASE_URL.trim().trimEnd('/') + "/"
    return Retrofit.Builder()
      .baseUrl(baseUrl)
      .client(okHttpClient)
      .addConverterFactory(json.asConverterFactory(contentType))
      .build()
  }

  @Provides
  @Singleton
  fun provideEdgeBalancerApi(retrofit: Retrofit): EdgeBalancerApi =
    retrofit.create(EdgeBalancerApi::class.java)
}
