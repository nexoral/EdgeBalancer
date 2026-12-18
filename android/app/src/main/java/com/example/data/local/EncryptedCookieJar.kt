package com.example.data.local

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import javax.inject.Inject
import javax.inject.Singleton

@Serializable
private data class StoredCookie(
  val name: String,
  val value: String,
  val expiresAt: Long,
  val domain: String,
  val path: String,
  val secure: Boolean,
  val httpOnly: Boolean,
  val hostOnly: Boolean,
  val persistent: Boolean,
)

@Singleton
class EncryptedCookieJar @Inject constructor(
  @ApplicationContext context: Context,
  private val json: Json,
) : CookieJar {

  private val lock = Any()
  private val prefs: SharedPreferences = createEncryptedPrefs(context)
  private val cookieCache = mutableMapOf<String, MutableList<Cookie>>()

  init {
    loadFromDisk()
  }

  private fun createEncryptedPrefs(context: Context): SharedPreferences {
    return try {
      val masterKey =
        MasterKey.Builder(context)
          .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
          .build()
      EncryptedSharedPreferences.create(
        context,
        "edgebalancer_secure_cookies",
        masterKey,
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
      )
    } catch (_: Exception) {
      // Fallback only if keystore is unavailable in a restricted test environment
      context.getSharedPreferences("edgebalancer_fallback_cookies", Context.MODE_PRIVATE)
    }
  }

  override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
    if (cookies.isEmpty()) return
    synchronized(lock) {
      val now = System.currentTimeMillis()
      val hostKey = url.host
      val existing = cookieCache.getOrPut(hostKey) { mutableListOf() }
      for (incoming in cookies) {
        existing.removeAll { it.name == incoming.name && it.domain == incoming.domain && it.path == incoming.path }
        val isDeleted = incoming.value.isEmpty() || incoming.expiresAt <= now
        if (!isDeleted) {
          existing.add(incoming)
        }
      }
      persistToDisk()
    }
  }

  override fun loadForRequest(url: HttpUrl): List<Cookie> {
    synchronized(lock) {
      val now = System.currentTimeMillis()
      var mutated = false
      val matching = mutableListOf<Cookie>()
      val iterator = cookieCache.entries.iterator()
      while (iterator.hasNext()) {
        val entry = iterator.next()
        val beforeSize = entry.value.size
        entry.value.removeAll { it.expiresAt <= now }
        if (entry.value.size != beforeSize) {
          mutated = true
        }
        for (cookie in entry.value) {
          if (cookie.matches(url)) {
            matching.add(cookie)
          }
        }
        if (entry.value.isEmpty()) {
          iterator.remove()
          mutated = true
        }
      }
      if (mutated) {
        persistToDisk()
      }
      return matching
    }
  }

  fun hasSessionCookie(): Boolean {
    synchronized(lock) {
      val now = System.currentTimeMillis()
      return cookieCache.values.flatten().any {
        it.name == "eb_sid" && it.expiresAt > now && it.value.isNotBlank()
      }
    }
  }

  fun hasTwoFactorCookie(): Boolean {
    synchronized(lock) {
      val now = System.currentTimeMillis()
      return cookieCache.values.flatten().any {
        it.name == "eb_2fa" && it.expiresAt > now && it.value.isNotBlank()
      }
    }
  }

  fun clearAll() {
    synchronized(lock) {
      cookieCache.clear()
      prefs.edit().clear().apply()
    }
  }

  private fun persistToDisk() {
    val allCookies =
      cookieCache.values.flatten().map { c ->
        StoredCookie(
          name = c.name,
          value = c.value,
          expiresAt = c.expiresAt,
          domain = c.domain,
          path = c.path,
          secure = c.secure,
          httpOnly = c.httpOnly,
          hostOnly = c.hostOnly,
          persistent = c.persistent,
        )
      }
    prefs.edit().putString(KEY_COOKIES, json.encodeToString(allCookies)).apply()
  }

  private fun loadFromDisk() {
    val raw = prefs.getString(KEY_COOKIES, null) ?: return
    val now = System.currentTimeMillis()
    val stored =
      runCatching { json.decodeFromString<List<StoredCookie>>(raw) }.getOrDefault(emptyList())
    for (item in stored) {
      if (item.expiresAt <= now) continue
      val builder =
        Cookie.Builder()
          .name(item.name)
          .value(item.value)
          .expiresAt(item.expiresAt)
          .path(item.path)
      if (item.hostOnly) {
        builder.hostOnlyDomain(item.domain)
      } else {
        builder.domain(item.domain)
      }
      if (item.secure) builder.secure()
      if (item.httpOnly) builder.httpOnly()
      val cookie = builder.build()
      cookieCache.getOrPut(item.domain) { mutableListOf() }.add(cookie)
    }
  }

  companion object {
    private const val KEY_COOKIES = "serialized_cookies"
  }
}
