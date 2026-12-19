package com.example.data.local

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import javax.inject.Inject
import javax.inject.Singleton

private val Context.dataStore by preferencesDataStore(name = "edgebalancer_prefs")

enum class ThemePreference(val label: String) {
  LIGHT("Light"),
  DARK("Dark"),
  SYSTEM("System"),
}

@Singleton
class AppPreferences @Inject constructor(
  @ApplicationContext private val context: Context,
) {
  private val themeKey = stringPreferencesKey("theme_mode")

  val themePreference: Flow<ThemePreference> =
    context.dataStore.data.map { prefs ->
      val raw = prefs[themeKey] ?: ThemePreference.LIGHT.name
      runCatching { ThemePreference.valueOf(raw) }.getOrDefault(ThemePreference.LIGHT)
    }

  suspend fun setThemePreference(preference: ThemePreference) {
    context.dataStore.edit { prefs ->
      prefs[themeKey] = preference.name
    }
  }
}
