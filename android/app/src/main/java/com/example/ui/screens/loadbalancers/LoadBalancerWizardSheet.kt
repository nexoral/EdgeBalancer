package com.example.ui.screens.loadbalancers

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.data.model.*
import com.example.ui.components.*
import com.example.ui.theme.EdgeMonoStyles
import com.example.ui.theme.EdgeTheme
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LoadBalancerWizardSheet(
  editing: LoadBalancer?,
  zones: List<CloudflareZone>,
  isPro: Boolean,
  isValidatingHostname: Boolean,
  hostnameValidation: ValidateHostnameResponse?,
  isDeploying: Boolean,
  onValidateHostname: (domain: String, subdomain: String?, zoneId: String?) -> Unit,
  onDeploy: (CreateUpdateLoadBalancerRequest) -> Unit,
  onCancelDeployment: () -> Unit,
  onDismiss: () -> Unit,
) {
  val colors = EdgeTheme.colors
  val scope = rememberCoroutineScope()
  val pagerState = rememberPagerState(pageCount = { 5 })

  var name by remember(editing) { mutableStateOf(editing?.name ?: "") }
  var selectedZoneId by remember(editing, zones) {
    mutableStateOf(editing?.zoneId?.takeIf { it.isNotBlank() } ?: zones.firstOrNull()?.id.orEmpty())
  }
  var domain by remember(editing, zones) {
    mutableStateOf(editing?.domain?.takeIf { it.isNotBlank() } ?: zones.firstOrNull()?.name.orEmpty())
  }
  var subdomain by remember(editing) { mutableStateOf(editing?.subdomain ?: "") }

  var origins by remember(editing) {
    mutableStateOf(
      editing?.origins?.takeIf { it.isNotEmpty() }
        ?: listOf(Origin(url = "https://origin1.example.com", weight = 50, healthPath = "/health")),
    )
  }

  var strategy by remember(editing) { mutableStateOf(editing?.strategy ?: "round-robin") }
  var weightedEnabled by remember(editing) { mutableStateOf(editing?.weightedEnabled ?: false) }
  var exposeRealOrigin by remember(editing) { mutableStateOf(editing?.exposeRealOrigin ?: false) }
  var healthCheckEnabled by remember(editing) { mutableStateOf(editing?.healthCheckEnabled ?: true) }
  var healthInterval by remember(editing) { mutableStateOf((editing?.healthCheckIntervalSeconds ?: 60).toString()) }

  var corsEnabled by remember(editing) { mutableStateOf(editing?.corsEnabled ?: false) }
  var corsOriginsText by remember(editing) { mutableStateOf(editing?.corsOrigins?.joinToString(", ") ?: "") }
  var rateLimitEnabled by remember(editing) { mutableStateOf(editing?.rateLimitEnabled ?: false) }
  var rateLimitRpm by remember(editing) { mutableStateOf((editing?.rateLimitRequestsPerMinute ?: 120).toString()) }
  var pathRoutes by remember(editing) { mutableStateOf(editing?.pathRoutes ?: emptyList()) }
  var pathRateLimits by remember(editing) { mutableStateOf(editing?.pathRateLimits ?: emptyList()) }

  var smartPlacement by remember(editing) { mutableStateOf(editing?.placement?.smartPlacement ?: true) }
  var region by remember(editing) { mutableStateOf(editing?.placement?.region ?: "") }

  var validationError by remember { mutableStateOf<String?>(null) }

  val stepTitles = listOf("Identity", "Origins", "Strategy", "Security", "Deploy")

  fun validateAll(): String? {
    if (!Regex("^[a-z0-9-]{3,50}$").matches(name.trim())) {
      return "Name must be 3–50 lowercase letters, numbers, or hyphens."
    }
    if (selectedZoneId.trim().length != 32) {
      return "Select or enter a valid 32-character Cloudflare Zone ID."
    }
    if (domain.trim().length < 3) {
      return "Domain must be at least 3 characters."
    }
    if (origins.isEmpty()) {
      return "Add at least one origin server."
    }
    if (origins.count { it.isFallback } > 1) {
      return "At most 1 fallback origin is allowed."
    }
    origins.forEachIndexed { idx, o ->
      if (!o.url.startsWith("http://") && !o.url.startsWith("https://")) {
        return "Origin #${idx + 1} URL must start with http:// or https://"
      }
      if (o.weight !in 1..100) {
        return "Origin #${idx + 1} weight must be between 1 and 100."
      }
      if (strategy == "geo-steering" && !o.isFallback) {
        val hasGeo =
          !o.geoCountries.isNullOrBlank() ||
            !o.geoContinents.isNullOrBlank() ||
            !o.geoCities.isNullOrBlank() ||
            !o.geoSubdivisions.isNullOrBlank()
        if (!hasGeo) {
          return "Geo-steering requires at least one geo field on Origin #${idx + 1}."
        }
      }
    }
    val interval = healthInterval.toIntOrNull() ?: 60
    if (interval !in 5..3600) {
      return "Health check interval must be 5–3600 seconds."
    }
    return null
  }

  Dialog(
    onDismissRequest = { if (!isDeploying) onDismiss() },
    properties = DialogProperties(usePlatformDefaultWidth = false),
  ) {
    Surface(
      modifier = Modifier.fillMaxSize(),
      color = colors.background,
    ) {
      Box(modifier = Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing)) {
        Column(modifier = Modifier.fillMaxSize()) {
          // Top Header
          Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
          ) {
            IconButton(onClick = { if (!isDeploying) onDismiss() }) {
              Icon(Icons.Rounded.Close, contentDescription = "Close wizard", tint = colors.textPrimary)
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
              Text(
                text = if (editing == null) "Deploy Load Balancer" else "Edit ${editing.name}",
                style = MaterialTheme.typography.titleMedium,
                color = colors.textPrimary,
              )
              Text(
                text = "Step ${pagerState.currentPage + 1} of 5 • ${stepTitles[pagerState.currentPage]}",
                style = MaterialTheme.typography.labelSmall,
                color = colors.textSecondary,
              )
            }
            Spacer(modifier = Modifier.width(48.dp))
          }

          LinearProgressIndicator(
            progress = { (pagerState.currentPage + 1) / 5f },
            modifier = Modifier.fillMaxWidth().height(3.dp),
            color = colors.accentBlue,
            trackColor = colors.surface3,
          )

          AnimatedVisibility(visible = validationError != null) {
            StaticEdgeCard(
              modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
              containerColor = colors.red.copy(alpha = 0.1f),
              borderColor = colors.red.copy(alpha = 0.3f),
            ) {
              Text(validationError.orEmpty(), style = MaterialTheme.typography.bodySmall, color = colors.red)
            }
          }

          HorizontalPager(
            state = pagerState,
            modifier = Modifier.weight(1f),
          ) { page ->
            Column(
              modifier =
                Modifier
                  .fillMaxSize()
                  .verticalScroll(rememberScrollState())
                  .padding(16.dp),
              verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
              when (page) {
                // Step 1: Identity & Hostname
                0 -> {
                  Text("Worker Identity & Hostname", style = MaterialTheme.typography.titleLarge, color = colors.textPrimary)
                  OutlinedTextField(
                    value = name,
                    onValueChange = { if (editing == null) name = it.lowercase() },
                    enabled = editing == null,
                    label = { Text("Balancer Name (3-50 lowercase a-z, 0-9, -)") },
                    textStyle = EdgeMonoStyles.code,
                    singleLine = true,
                    supportingText = {
                      if (editing != null) Text("Name is locked after creation")
                    },
                    modifier = Modifier.fillMaxWidth().testTag("lb_wizard_name"),
                  )

                  if (zones.isNotEmpty()) {
                    Text("Cloudflare Zone", style = MaterialTheme.typography.labelLarge, color = colors.textPrimary)
                    zones.forEach { zone ->
                      EdgeCard(
                        onClick = {
                          selectedZoneId = zone.id
                          domain = zone.name
                        },
                        containerColor = if (selectedZoneId == zone.id) colors.accentBlue.copy(alpha = 0.1f) else colors.surface1,
                        borderColor = if (selectedZoneId == zone.id) colors.accentBlue else colors.border,
                      ) {
                        Row(
                          modifier = Modifier.fillMaxWidth(),
                          horizontalArrangement = Arrangement.SpaceBetween,
                          verticalAlignment = Alignment.CenterVertically,
                        ) {
                          Column {
                            Text(zone.name, style = EdgeMonoStyles.domain, color = colors.textPrimary)
                            Text(zone.id, style = EdgeMonoStyles.badge, color = colors.textTertiary)
                          }
                          if (selectedZoneId == zone.id) {
                            Icon(Icons.Rounded.CheckCircle, contentDescription = null, tint = colors.accentBlue)
                          }
                        }
                      }
                    }
                  } else {
                    OutlinedTextField(
                      value = selectedZoneId,
                      onValueChange = { selectedZoneId = it },
                      label = { Text("Zone ID (32 chars)") },
                      textStyle = EdgeMonoStyles.code,
                      singleLine = true,
                      modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                      value = domain,
                      onValueChange = { domain = it },
                      label = { Text("Domain (e.g., example.com)") },
                      textStyle = EdgeMonoStyles.code,
                      singleLine = true,
                      modifier = Modifier.fillMaxWidth(),
                    )
                  }

                  OutlinedTextField(
                    value = subdomain,
                    onValueChange = { subdomain = it },
                    label = { Text("Subdomain (optional, e.g., api)") },
                    textStyle = EdgeMonoStyles.code,
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                  )

                  OutlinedButton(
                    onClick = { onValidateHostname(domain, subdomain.ifBlank { null }, selectedZoneId) },
                    enabled = !isValidatingHostname && domain.isNotBlank(),
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                  ) {
                    if (isValidatingHostname) {
                      CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
                      Spacer(modifier = Modifier.width(8.dp))
                    } else {
                      Icon(Icons.Rounded.Verified, contentDescription = null)
                      Spacer(modifier = Modifier.width(8.dp))
                    }
                    Text("Validate Hostname Availability")
                  }

                  hostnameValidation?.let { res ->
                    val ok = res.available && res.valid
                    StaticEdgeCard(
                      containerColor = (if (ok) colors.green else colors.red).copy(alpha = 0.1f),
                      borderColor = (if (ok) colors.green else colors.red).copy(alpha = 0.35f),
                    ) {
                      Text(
                        text = res.message ?: res.reason ?: if (ok) "Hostname is available!" else "Hostname conflict",
                        style = MaterialTheme.typography.bodySmall,
                        color = if (ok) colors.green else colors.red,
                      )
                    }
                  }
                }

                // Step 2: Origins & Geo/Weights
                1 -> {
                  Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                  ) {
                    Text("Origin Servers", style = MaterialTheme.typography.titleLarge, color = colors.textPrimary)
                    FilledTonalButton(
                      onClick = {
                        origins = origins + Origin(url = "https://origin${origins.size + 1}.example.com", weight = 50, healthPath = "/health")
                      },
                      modifier = Modifier.height(48.dp),
                    ) {
                      Icon(Icons.Rounded.Add, contentDescription = null)
                      Spacer(modifier = Modifier.width(4.dp))
                      Text("Add Origin")
                    }
                  }

                  origins.forEachIndexed { idx, origin ->
                    StaticEdgeCard(containerColor = colors.surface1) {
                      Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                      ) {
                        Text("Origin #${idx + 1}", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                        if (origins.size > 1) {
                          IconButton(onClick = { origins = origins.filterIndexed { i, _ -> i != idx } }) {
                            Icon(Icons.Rounded.DeleteOutline, contentDescription = "Remove origin", tint = colors.red)
                          }
                        }
                      }
                      OutlinedTextField(
                        value = origin.url,
                        onValueChange = { v -> origins = origins.toMutableList().also { it[idx] = origin.copy(url = v) } },
                        label = { Text("Origin URL (https://...)") },
                        textStyle = EdgeMonoStyles.code,
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                      )
                      Spacer(modifier = Modifier.height(8.dp))
                      Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        OutlinedTextField(
                          value = origin.weight.toString(),
                          onValueChange = { v ->
                            val w = v.filter { it.isDigit() }.toIntOrNull()?.coerceIn(1, 100) ?: 1
                            origins = origins.toMutableList().also { it[idx] = origin.copy(weight = w) }
                          },
                          label = { Text("Weight (1-100)") },
                          keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                          singleLine = true,
                          modifier = Modifier.weight(1f),
                        )
                        OutlinedTextField(
                          value = origin.healthPath ?: "",
                          onValueChange = { v -> origins = origins.toMutableList().also { it[idx] = origin.copy(healthPath = v.ifBlank { null }) } },
                          label = { Text("Health Path") },
                          textStyle = EdgeMonoStyles.code,
                          singleLine = true,
                          modifier = Modifier.weight(1f),
                        )
                      }
                      Spacer(modifier = Modifier.height(8.dp))
                      Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                      ) {
                        Text("Fallback Origin (max 1)", style = MaterialTheme.typography.bodyMedium, color = colors.textSecondary)
                        Switch(
                          checked = origin.isFallback,
                          onCheckedChange = { checked ->
                            origins = origins.toMutableList().also { it[idx] = origin.copy(isFallback = checked) }
                          },
                        )
                      }
                      if (strategy == "geo-steering" || !origin.geoCountries.isNullOrBlank() || !origin.geoContinents.isNullOrBlank()) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                          OutlinedTextField(
                            value = origin.geoCountries ?: "",
                            onValueChange = { v ->
                              origins = origins.toMutableList().also { it[idx] = origin.copy(geoCountries = v.uppercase().take(2).ifBlank { null }) }
                            },
                            label = { Text("Country (US, IN)") },
                            singleLine = true,
                            modifier = Modifier.weight(1f),
                          )
                          OutlinedTextField(
                            value = origin.geoContinents ?: "",
                            onValueChange = { v ->
                              origins = origins.toMutableList().also { it[idx] = origin.copy(geoContinents = v.uppercase().take(2).ifBlank { null }) }
                            },
                            label = { Text("Continent (NA, EU)") },
                            singleLine = true,
                            modifier = Modifier.weight(1f),
                          )
                        }
                      }
                    }
                  }
                }

                // Step 3: Strategy & Health Checks
                2 -> {
                  Text("Routing Strategy", style = MaterialTheme.typography.titleLarge, color = colors.textPrimary)
                  val strategies =
                    listOf(
                      "round-robin" to "Distributes requests sequentially across healthy origins",
                      "weighted-round-robin" to "Routes traffic proportionally by origin weights",
                      "ip-hash" to "Deterministic client IP affinity hashing",
                      "cookie-sticky" to "Session stickiness using edge cookie",
                      "weighted-cookie-sticky" to "Weighted origin selection with cookie affinity",
                      "failover" to "Routes to primary origin and fails over on health failures",
                      "geo-steering" to "Routes traffic by continent, country, subdivision, or city",
                    )
                  strategies.forEach { (key, desc) ->
                    EdgeCard(
                      onClick = {
                        strategy = key
                        if (key == "weighted-round-robin" || key == "weighted-cookie-sticky") {
                          weightedEnabled = true
                        }
                      },
                      containerColor = if (strategy == key) colors.accentBlue.copy(alpha = 0.1f) else colors.surface1,
                      borderColor = if (strategy == key) colors.accentBlue else colors.border,
                    ) {
                      Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                      ) {
                        Column(modifier = Modifier.weight(1f)) {
                          Text(key, style = EdgeMonoStyles.domain, color = colors.textPrimary)
                          Text(desc, style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
                        }
                        if (strategy == key) {
                          Icon(Icons.Rounded.CheckCircle, contentDescription = null, tint = colors.accentBlue)
                        }
                      }
                    }
                  }

                  StaticEdgeCard(containerColor = colors.surface1) {
                    Row(
                      modifier = Modifier.fillMaxWidth(),
                      horizontalArrangement = Arrangement.SpaceBetween,
                      verticalAlignment = Alignment.CenterVertically,
                    ) {
                      Text("Weighted Routing Enabled", style = MaterialTheme.typography.bodyMedium, color = colors.textPrimary)
                      Switch(checked = weightedEnabled, onCheckedChange = { weightedEnabled = it })
                    }
                    Row(
                      modifier = Modifier.fillMaxWidth(),
                      horizontalArrangement = Arrangement.SpaceBetween,
                      verticalAlignment = Alignment.CenterVertically,
                    ) {
                      Text("Expose Real Origin Header", style = MaterialTheme.typography.bodyMedium, color = colors.textPrimary)
                      Switch(checked = exposeRealOrigin, onCheckedChange = { exposeRealOrigin = it })
                    }
                    Row(
                      modifier = Modifier.fillMaxWidth(),
                      horizontalArrangement = Arrangement.SpaceBetween,
                      verticalAlignment = Alignment.CenterVertically,
                    ) {
                      Text("Active Health Checks", style = MaterialTheme.typography.bodyMedium, color = colors.textPrimary)
                      Switch(checked = healthCheckEnabled, onCheckedChange = { healthCheckEnabled = it })
                    }
                    if (healthCheckEnabled) {
                      Spacer(modifier = Modifier.height(8.dp))
                      OutlinedTextField(
                        value = healthInterval,
                        onValueChange = { healthInterval = it.filter { ch -> ch.isDigit() } },
                        label = { Text("Health Probe Interval (5–3600s)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                      )
                    }
                  }
                }

                // Step 4: Security, CORS, Rate Limits & Path Routes
                3 -> {
                  Text("Security & Path Routing", style = MaterialTheme.typography.titleLarge, color = colors.textPrimary)
                  StaticEdgeCard(containerColor = colors.surface1) {
                    Row(
                      modifier = Modifier.fillMaxWidth(),
                      horizontalArrangement = Arrangement.SpaceBetween,
                      verticalAlignment = Alignment.CenterVertically,
                    ) {
                      Text("CORS Headers", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                      Switch(checked = corsEnabled, onCheckedChange = { corsEnabled = it })
                    }
                    if (corsEnabled) {
                      Spacer(modifier = Modifier.height(8.dp))
                      OutlinedTextField(
                        value = corsOriginsText,
                        onValueChange = { corsOriginsText = it },
                        label = { Text("Allowed Origins (comma-separated)") },
                        placeholder = { Text("https://app.example.com") },
                        textStyle = EdgeMonoStyles.code,
                        modifier = Modifier.fillMaxWidth(),
                      )
                    }
                  }

                  StaticEdgeCard(containerColor = colors.surface1) {
                    Row(
                      modifier = Modifier.fillMaxWidth(),
                      horizontalArrangement = Arrangement.SpaceBetween,
                      verticalAlignment = Alignment.CenterVertically,
                    ) {
                      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("Rate Limiting", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                        if (!isPro) ProUpgradeBadge()
                      }
                      Switch(
                        checked = rateLimitEnabled,
                        enabled = isPro,
                        onCheckedChange = { rateLimitEnabled = it },
                      )
                    }
                    if (rateLimitEnabled && isPro) {
                      Spacer(modifier = Modifier.height(8.dp))
                      OutlinedTextField(
                        value = rateLimitRpm,
                        onValueChange = { rateLimitRpm = it.filter { ch -> ch.isDigit() } },
                        label = { Text("Requests / Minute (1–100000)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                      )
                    }
                  }

                  StaticEdgeCard(containerColor = colors.surface1) {
                    Row(
                      modifier = Modifier.fillMaxWidth(),
                      horizontalArrangement = Arrangement.SpaceBetween,
                      verticalAlignment = Alignment.CenterVertically,
                    ) {
                      Text("Path Routes (${pathRoutes.size})", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                      TextButton(
                        onClick = {
                          val nextPriority = (pathRoutes.maxOfOrNull { it.priority } ?: 0) + 1
                          pathRoutes = pathRoutes + PathRoute(path = "/api", originIndex = 0, priority = nextPriority)
                        },
                        modifier = Modifier.height(48.dp),
                      ) {
                        Text("Add Route")
                      }
                    }
                    pathRoutes.forEachIndexed { idx, route ->
                      Row(
                        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                      ) {
                        OutlinedTextField(
                          value = route.path,
                          onValueChange = { v ->
                            pathRoutes = pathRoutes.toMutableList().also { it[idx] = route.copy(path = v) }
                          },
                          label = { Text("Path") },
                          textStyle = EdgeMonoStyles.code,
                          modifier = Modifier.weight(1.4f),
                        )
                        OutlinedTextField(
                          value = route.originIndex.toString(),
                          onValueChange = { v ->
                            val oi = v.filter { it.isDigit() }.toIntOrNull() ?: 0
                            pathRoutes = pathRoutes.toMutableList().also { it[idx] = route.copy(originIndex = oi) }
                          },
                          label = { Text("Origin #") },
                          keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                          modifier = Modifier.weight(0.7f),
                        )
                        IconButton(onClick = { pathRoutes = pathRoutes.filterIndexed { i, _ -> i != idx } }) {
                          Icon(Icons.Rounded.Close, contentDescription = "Remove route", tint = colors.red)
                        }
                      }
                    }
                  }
                }

                // Step 5: Placement & Deploy
                4 -> {
                  Text("Worker Placement & Review", style = MaterialTheme.typography.titleLarge, color = colors.textPrimary)
                  StaticEdgeCard(containerColor = colors.surface1) {
                    Row(
                      modifier = Modifier.fillMaxWidth(),
                      horizontalArrangement = Arrangement.SpaceBetween,
                      verticalAlignment = Alignment.CenterVertically,
                    ) {
                      Column(modifier = Modifier.weight(1f)) {
                        Text("Cloudflare Smart Placement", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                        Text("Automatically places Worker compute closer to origin infrastructure.", style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
                      }
                      Switch(checked = smartPlacement, onCheckedChange = { smartPlacement = it })
                    }
                    Spacer(modifier = Modifier.height(10.dp))
                    OutlinedTextField(
                      value = region,
                      onValueChange = { region = it },
                      label = { Text("Preferred Region (optional, e.g., aws:us-east-1)") },
                      textStyle = EdgeMonoStyles.code,
                      singleLine = true,
                      modifier = Modifier.fillMaxWidth(),
                    )
                  }

                  StaticEdgeCard(containerColor = colors.surface2) {
                    Text("Deployment Summary", style = MaterialTheme.typography.titleMedium, color = colors.textPrimary)
                    Spacer(modifier = Modifier.height(8.dp))
                    val host = if (subdomain.isNotBlank()) "${subdomain.trim()}.${domain.trim()}" else domain.trim()
                    Text("Name: $name", style = EdgeMonoStyles.code, color = colors.textPrimary)
                    Text("Hostname: $host", style = EdgeMonoStyles.code, color = colors.accentBlue)
                    Text("Strategy: $strategy", style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
                    Text("Origins: ${origins.size} • Path Routes: ${pathRoutes.size}", style = MaterialTheme.typography.bodySmall, color = colors.textSecondary)
                  }
                }
              }
            }
          }

          // Bottom Navigation Buttons
          Surface(
            color = colors.surface1,
            tonalElevation = 2.dp,
            modifier = Modifier.fillMaxWidth(),
          ) {
            Row(
              modifier = Modifier.fillMaxWidth().padding(16.dp),
              horizontalArrangement = Arrangement.SpaceBetween,
              verticalAlignment = Alignment.CenterVertically,
            ) {
              OutlinedButton(
                onClick = {
                  if (pagerState.currentPage > 0) {
                    scope.launch { pagerState.animateScrollToPage(pagerState.currentPage - 1) }
                  } else {
                    onDismiss()
                  }
                },
                modifier = Modifier.height(48.dp),
                shape = RoundedCornerShape(14.dp),
              ) {
                Text(if (pagerState.currentPage > 0) "Back" else "Cancel")
              }

              if (pagerState.currentPage < 4) {
                Button(
                  onClick = {
                    validationError = null
                    scope.launch { pagerState.animateScrollToPage(pagerState.currentPage + 1) }
                  },
                  modifier = Modifier.height(48.dp),
                  shape = RoundedCornerShape(14.dp),
                ) {
                  Text("Next")
                  Spacer(modifier = Modifier.width(6.dp))
                  Icon(Icons.AutoMirrored.Rounded.ArrowForward, contentDescription = null, modifier = Modifier.size(18.dp))
                }
              } else {
                Button(
                  onClick = {
                    val err = validateAll()
                    if (err != null) {
                      validationError = err
                    } else {
                      validationError = null
                      val parsedCors =
                        corsOriginsText
                          .split(",")
                          .map { it.trim() }
                          .filter { it.isNotEmpty() }
                      onDeploy(
                        CreateUpdateLoadBalancerRequest(
                          name = name.trim(),
                          zoneId = selectedZoneId.trim(),
                          domain = domain.trim(),
                          subdomain = subdomain.trim().ifBlank { null },
                          origins = origins,
                          strategy = strategy,
                          weightedEnabled = weightedEnabled,
                          exposeRealOrigin = exposeRealOrigin,
                          corsEnabled = corsEnabled,
                          corsOrigins = parsedCors,
                          rateLimitEnabled = rateLimitEnabled && isPro,
                          rateLimitRequestsPerMinute = if (rateLimitEnabled && isPro) rateLimitRpm.toIntOrNull() else null,
                          pathRoutes = pathRoutes,
                          pathRateLimits = pathRateLimits,
                          healthCheckEnabled = healthCheckEnabled,
                          healthCheckIntervalSeconds = healthInterval.toIntOrNull()?.coerceIn(5, 3600) ?: 60,
                          placement = PlacementConfig(smartPlacement = smartPlacement, region = region.trim().ifBlank { null }),
                        ),
                      )
                    }
                  },
                  enabled = !isDeploying,
                  modifier = Modifier.height(48.dp).testTag("lb_deploy_button"),
                  shape = RoundedCornerShape(14.dp),
                ) {
                  Icon(Icons.Rounded.RocketLaunch, contentDescription = null, modifier = Modifier.size(18.dp))
                  Spacer(modifier = Modifier.width(8.dp))
                  Text(if (editing == null) "Deploy Worker" else "Update Worker")
                }
              }
            }
          }
        }

        // Cancellable Deployment Progress Overlay
        if (isDeploying) {
          Box(
            modifier =
              Modifier
                .fillMaxSize()
                .background(colors.background.copy(alpha = 0.88f)),
            contentAlignment = Alignment.Center,
          ) {
            StaticEdgeCard(
              modifier = Modifier.padding(24.dp).widthIn(max = 380.dp),
              containerColor = colors.surface1,
            ) {
              Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(14.dp),
                modifier = Modifier.fillMaxWidth(),
              ) {
                CircularProgressIndicator(color = colors.accentBlue)
                Text("Deploying Cloudflare Worker...", style = MaterialTheme.typography.titleMedium, color = colors.textPrimary)
                Text(
                  "Compiling script, configuring routes, and propagating to Cloudflare edge.",
                  style = MaterialTheme.typography.bodySmall,
                  color = colors.textSecondary,
                )
                OutlinedButton(
                  onClick = onCancelDeployment,
                  modifier = Modifier.fillMaxWidth().height(48.dp).testTag("cancel_deployment_button"),
                  shape = RoundedCornerShape(12.dp),
                  colors = ButtonDefaults.outlinedButtonColors(contentColor = colors.red),
                ) {
                  Icon(Icons.Rounded.Cancel, contentDescription = null)
                  Spacer(modifier = Modifier.width(8.dp))
                  Text("Cancel Deployment")
                }
              }
            }
          }
        }
      }
    }
  }
}
