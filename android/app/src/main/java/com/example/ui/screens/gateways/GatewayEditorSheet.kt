package com.example.ui.screens.gateways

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

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun GatewayEditorSheet(
  editing: Gateway?,
  zones: List<CloudflareZone>,
  isPro: Boolean,
  isValidatingHostname: Boolean,
  hostnameValidation: ValidateHostnameResponse?,
  isDeploying: Boolean,
  onValidateHostname: (domain: String, subdomain: String?, zoneId: String?) -> Unit,
  onDeploy: (CreateUpdateGatewayRequest) -> Unit,
  onCancelDeployment: () -> Unit,
  onDismiss: () -> Unit,
) {
  val colors = EdgeTheme.colors
  val scope = rememberCoroutineScope()
  val pagerState = rememberPagerState(pageCount = { 4 })

  var name by remember(editing) { mutableStateOf(editing?.name ?: "") }
  var selectedZoneId by remember(editing, zones) {
    mutableStateOf(editing?.zoneId?.takeIf { it.isNotBlank() } ?: zones.firstOrNull()?.id.orEmpty())
  }
  var domain by remember(editing, zones) {
    mutableStateOf(editing?.domain?.takeIf { it.isNotBlank() } ?: zones.firstOrNull()?.name.orEmpty())
  }
  var subdomain by remember(editing) { mutableStateOf(editing?.subdomain ?: "") }

  var upstreams by remember(editing) {
    mutableStateOf(
      editing?.upstreams?.takeIf { it.isNotEmpty() }
        ?: listOf(Upstream(url = "https://api-v1.example.com", weight = 100)),
    )
  }
  var pathRoutes by remember(editing) { mutableStateOf(editing?.pathRoutes ?: emptyList()) }

  // Security & Auth
  var jwtEnabled by remember(editing) { mutableStateOf(editing?.jwtAuth?.enabled ?: false) }
  var jwtHeader by remember(editing) { mutableStateOf(editing?.jwtAuth?.headerName ?: "Authorization") }
  var jwtIssuer by remember(editing) { mutableStateOf(editing?.jwtAuth?.issuer ?: "") }
  var jwtAlgorithms by remember(editing) { mutableStateOf(editing?.jwtAuth?.algorithms?.joinToString(", ") ?: "RS256") }
  var jwtInjectHeaders by remember(editing) { mutableStateOf(editing?.jwtAuth?.injectHeaders ?: false) }
  var corsEnabled by remember(editing) { mutableStateOf(editing?.corsEnabled ?: false) }
  var corsOrigins by remember(editing) { mutableStateOf(editing?.corsOrigins?.joinToString(", ") ?: "") }
  var ipRules by remember(editing) { mutableStateOf(editing?.ipRules ?: emptyList()) }
  var reqSetHeaders by remember(editing) { mutableStateOf(editing?.headerTransforms?.request?.set ?: emptyList()) }
  var resSetHeaders by remember(editing) { mutableStateOf(editing?.headerTransforms?.response?.set ?: emptyList()) }

  // Performance, Canary & Pro Edge
  var cacheEnabled by remember(editing) { mutableStateOf(editing?.cacheConfig?.enabled ?: false) }
  var cacheTtl by remember(editing) { mutableStateOf((editing?.cacheConfig?.ttlSeconds ?: 60).toString()) }
  var cachePaths by remember(editing) { mutableStateOf(editing?.cacheConfig?.paths?.joinToString(", ") ?: "/v1/public") }
  var cacheNormalizeQuery by remember(editing) { mutableStateOf(editing?.cacheConfig?.normalizeQuery ?: false) }
  var canaryEnabled by remember(editing) { mutableStateOf(editing?.canary?.enabled ?: false) }
  var canaryPercent by remember(editing) { mutableStateOf((editing?.canary?.percentage ?: 10).toString()) }
  var canaryUpstreamIndex by remember(editing) {
    mutableIntStateOf(editing?.canary?.upstreamIndex ?: 0)
  }
  var shadowEnabled by remember(editing) { mutableStateOf(editing?.shadowConfig?.enabled ?: false) }
  var shadowPercent by remember(editing) { mutableStateOf((editing?.shadowConfig?.percentage ?: 10).toString()) }
  var shadowUpstreamIndex by remember(editing) {
    mutableIntStateOf(editing?.shadowConfig?.upstreamIndex ?: 0)
  }
  var rateLimitEnabled by remember(editing) { mutableStateOf(editing?.rateLimitEnabled ?: false) }
  var rateLimitRpm by remember(editing) { mutableStateOf((editing?.rateLimitRequestsPerMinute ?: 120).toString()) }
  var rateLimitKeyType by remember(editing) { mutableStateOf(editing?.rateLimitKeyType ?: "ip") }
  var mockRoutes by remember(editing) { mutableStateOf(editing?.mockRoutes ?: emptyList()) }
  var smartPlacement by remember(editing) { mutableStateOf(editing?.placement?.smartPlacement ?: true) }

  var validationError by remember { mutableStateOf<String?>(null) }

  val sectionTitles = listOf("Identity & Upstreams", "JWT & Security", "Cache, Canary & Limits", "Mocks & Deploy")

  fun validateAll(): String? {
    if (!Regex("^[a-z0-9-]{3,50}$").matches(name.trim())) {
      return "Name must be 3–50 lowercase letters, numbers, or hyphens."
    }
    if (selectedZoneId.trim().length != 32) {
      return "Select or enter a valid 32-character Cloudflare Zone ID."
    }
    if (upstreams.isEmpty() || upstreams.any { !it.url.startsWith("http://") && !it.url.startsWith("https://") }) {
      return "All upstreams must start with http:// or https://"
    }
    return null
  }

  Dialog(
    onDismissRequest = { if (!isDeploying) onDismiss() },
    properties = DialogProperties(usePlatformDefaultWidth = false),
  ) {
    Surface(modifier = Modifier.fillMaxSize(), color = colors.background) {
      Box(modifier = Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing)) {
        Column(modifier = Modifier.fillMaxSize()) {
          Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
          ) {
            IconButton(onClick = { if (!isDeploying) onDismiss() }) {
              Icon(Icons.Rounded.Close, contentDescription = "Close editor", tint = colors.textPrimary)
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
              Text(
                text = if (editing == null) "Deploy API Gateway" else "Edit ${editing.name}",
                style = MaterialTheme.typography.titleMedium,
                color = colors.textPrimary,
              )
              Text(
                text = "${pagerState.currentPage + 1}/4 • ${sectionTitles[pagerState.currentPage]}",
                style = MaterialTheme.typography.labelSmall,
                color = colors.textSecondary,
              )
            }
            Spacer(modifier = Modifier.width(48.dp))
          }

          LinearProgressIndicator(
            progress = { (pagerState.currentPage + 1) / 4f },
            modifier = Modifier.fillMaxWidth().height(3.dp),
            color = colors.violet,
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

          HorizontalPager(state = pagerState, modifier = Modifier.weight(1f)) { page ->
            Column(
              modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
              verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
              when (page) {
                0 -> {
                  OutlinedTextField(
                    value = name,
                    onValueChange = { if (editing == null) name = it.lowercase() },
                    enabled = editing == null,
                    label = { Text("Gateway Name (3-50 lowercase)") },
                    textStyle = EdgeMonoStyles.code,
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("gw_editor_name"),
                  )
                  if (zones.isNotEmpty()) {
                    Text("Cloudflare Zone", style = MaterialTheme.typography.labelLarge, color = colors.textPrimary)
                    zones.forEach { zone ->
                      EdgeCard(
                        onClick = {
                          selectedZoneId = zone.id
                          domain = zone.name
                        },
                        containerColor = if (selectedZoneId == zone.id) colors.violet.copy(alpha = 0.1f) else colors.surface1,
                        borderColor = if (selectedZoneId == zone.id) colors.violet else colors.border,
                      ) {
                        Row(
                          modifier = Modifier.fillMaxWidth(),
                          horizontalArrangement = Arrangement.SpaceBetween,
                          verticalAlignment = Alignment.CenterVertically,
                        ) {
                          Text(zone.name, style = EdgeMonoStyles.domain, color = colors.textPrimary)
                          if (selectedZoneId == zone.id) {
                            Icon(Icons.Rounded.CheckCircle, contentDescription = null, tint = colors.violet)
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
                      label = { Text("Domain") },
                      textStyle = EdgeMonoStyles.code,
                      singleLine = true,
                      modifier = Modifier.fillMaxWidth(),
                    )
                  }
                  OutlinedTextField(
                    value = subdomain,
                    onValueChange = { subdomain = it },
                    label = { Text("Subdomain (e.g., api)") },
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
                    Text(if (isValidatingHostname) "Validating..." else "Validate Hostname")
                  }
                  hostnameValidation?.let { res ->
                    val ok = res.available && res.valid
                    Text(
                      text = res.message ?: res.reason ?: if (ok) "Hostname available" else "Conflict detected",
                      style = MaterialTheme.typography.bodySmall,
                      color = if (ok) colors.green else colors.red,
                    )
                  }

                  Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                  ) {
                    Text("Upstreams (${upstreams.size})", style = MaterialTheme.typography.titleMedium, color = colors.textPrimary)
                    TextButton(
                      onClick = {
                        upstreams = upstreams + Upstream(url = "https://api-v${upstreams.size + 1}.example.com", weight = 50)
                      },
                      modifier = Modifier.height(48.dp),
                    ) { Text("Add Upstream") }
                  }

                  upstreams.forEachIndexed { idx, up ->
                    StaticEdgeCard(containerColor = colors.surface1) {
                      Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                      ) {
                        Text("Upstream #$idx", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                        if (upstreams.size > 1) {
                          IconButton(onClick = { upstreams = upstreams.filterIndexed { i, _ -> i != idx } }) {
                            Icon(Icons.Rounded.DeleteOutline, contentDescription = "Remove upstream", tint = colors.red)
                          }
                        }
                      }
                      OutlinedTextField(
                        value = up.url,
                        onValueChange = { v -> upstreams = upstreams.toMutableList().also { it[idx] = up.copy(url = v) } },
                        label = { Text("Upstream URL") },
                        textStyle = EdgeMonoStyles.code,
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                      )
                      Spacer(modifier = Modifier.height(8.dp))
                      OutlinedTextField(
                        value = up.weight.toString(),
                        onValueChange = { v ->
                          val w = v.filter { it.isDigit() }.toIntOrNull()?.coerceIn(1, 100) ?: 1
                          upstreams = upstreams.toMutableList().also { it[idx] = up.copy(weight = w) }
                        },
                        label = { Text("Traffic Weight (1–100)") },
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
                          val nextPri = (pathRoutes.maxOfOrNull { it.priority } ?: 0) + 1
                          pathRoutes = pathRoutes + GatewayPathRoute(path = "/v1", upstreamIndex = 0, priority = nextPri)
                        },
                        modifier = Modifier.height(48.dp),
                      ) { Text("Add Route") }
                    }
                    pathRoutes.forEachIndexed { idx, route ->
                      Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                      ) {
                        OutlinedTextField(
                          value = route.path,
                          onValueChange = { v -> pathRoutes = pathRoutes.toMutableList().also { it[idx] = route.copy(path = v) } },
                          label = { Text("Path") },
                          textStyle = EdgeMonoStyles.code,
                          modifier = Modifier.weight(1.4f),
                        )
                        OutlinedTextField(
                          value = route.upstreamIndex.toString(),
                          onValueChange = { v ->
                            val ui = v.filter { it.isDigit() }.toIntOrNull() ?: 0
                            pathRoutes = pathRoutes.toMutableList().also { it[idx] = route.copy(upstreamIndex = ui) }
                          },
                          label = { Text("Upstream #") },
                          modifier = Modifier.weight(0.7f),
                        )
                        IconButton(onClick = { pathRoutes = pathRoutes.filterIndexed { i, _ -> i != idx } }) {
                          Icon(Icons.Rounded.Close, contentDescription = "Remove route", tint = colors.red)
                        }
                      }
                    }
                  }
                }

                1 -> {
                  StaticEdgeCard(containerColor = colors.surface1) {
                    Row(
                      modifier = Modifier.fillMaxWidth(),
                      horizontalArrangement = Arrangement.SpaceBetween,
                      verticalAlignment = Alignment.CenterVertically,
                    ) {
                      Text("JWT Verification", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                      Switch(checked = jwtEnabled, onCheckedChange = { jwtEnabled = it })
                    }
                    if (jwtEnabled) {
                      Spacer(modifier = Modifier.height(8.dp))
                      OutlinedTextField(
                        value = jwtHeader,
                        onValueChange = { jwtHeader = it },
                        label = { Text("Token Header Name") },
                        textStyle = EdgeMonoStyles.code,
                        modifier = Modifier.fillMaxWidth(),
                      )
                      Spacer(modifier = Modifier.height(8.dp))
                      OutlinedTextField(
                        value = jwtAlgorithms,
                        onValueChange = { jwtAlgorithms = it },
                        label = { Text("Algorithms (e.g., RS256, HS256)") },
                        textStyle = EdgeMonoStyles.code,
                        modifier = Modifier.fillMaxWidth(),
                      )
                      Spacer(modifier = Modifier.height(8.dp))
                      OutlinedTextField(
                        value = jwtIssuer,
                        onValueChange = { jwtIssuer = it },
                        label = { Text("Issuer (optional)") },
                        textStyle = EdgeMonoStyles.code,
                        modifier = Modifier.fillMaxWidth(),
                      )
                      Spacer(modifier = Modifier.height(8.dp))
                      Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                      ) {
                        Text("Inject Claims as Headers", style = MaterialTheme.typography.bodyMedium, color = colors.textSecondary)
                        Switch(checked = jwtInjectHeaders, onCheckedChange = { jwtInjectHeaders = it })
                      }
                    }
                  }

                  StaticEdgeCard(containerColor = colors.surface1) {
                    Row(
                      modifier = Modifier.fillMaxWidth(),
                      horizontalArrangement = Arrangement.SpaceBetween,
                      verticalAlignment = Alignment.CenterVertically,
                    ) {
                      Text("CORS Policy", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                      Switch(checked = corsEnabled, onCheckedChange = { corsEnabled = it })
                    }
                    if (corsEnabled) {
                      Spacer(modifier = Modifier.height(8.dp))
                      OutlinedTextField(
                        value = corsOrigins,
                        onValueChange = { corsOrigins = it },
                        label = { Text("Allowed Origins (comma-separated)") },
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
                      Text("IP Access Rules (${ipRules.size})", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                      TextButton(
                        onClick = { ipRules = ipRules + IpRule(value = "0.0.0.0/0", action = "allow") },
                        modifier = Modifier.height(48.dp),
                      ) { Text("Add IP Rule") }
                    }
                    ipRules.forEachIndexed { idx, rule ->
                      Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                      ) {
                        OutlinedTextField(
                          value = rule.value,
                          onValueChange = { v -> ipRules = ipRules.toMutableList().also { it[idx] = rule.copy(value = v) } },
                          label = { Text("CIDR / IP") },
                          textStyle = EdgeMonoStyles.code,
                          modifier = Modifier.weight(1.2f),
                        )
                        FilterChip(
                          selected = rule.action == "allow",
                          onClick = {
                            val next = if (rule.action == "allow") "deny" else "allow"
                            ipRules = ipRules.toMutableList().also { it[idx] = rule.copy(action = next) }
                          },
                          label = { Text(rule.action.uppercase()) },
                        )
                        IconButton(onClick = { ipRules = ipRules.filterIndexed { i, _ -> i != idx } }) {
                          Icon(Icons.Rounded.Close, contentDescription = "Remove IP rule", tint = colors.red)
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
                      Text("Header Transforms", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                      Row {
                        TextButton(
                          onClick = { reqSetHeaders = reqSetHeaders + HeaderSetRule(name = "X-Edge-Gateway", value = "active") },
                          modifier = Modifier.height(48.dp),
                        ) { Text("+ Req") }
                        TextButton(
                          onClick = { resSetHeaders = resSetHeaders + HeaderSetRule(name = "X-Powered-By", value = "EdgeBalancer") },
                          modifier = Modifier.height(48.dp),
                        ) { Text("+ Res") }
                      }
                    }
                    reqSetHeaders.forEachIndexed { idx, rule ->
                      Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(
                          value = rule.name,
                          onValueChange = { v -> reqSetHeaders = reqSetHeaders.toMutableList().also { it[idx] = rule.copy(name = v) } },
                          label = { Text("Req Header") },
                          textStyle = EdgeMonoStyles.code,
                          modifier = Modifier.weight(1f),
                        )
                        OutlinedTextField(
                          value = rule.value,
                          onValueChange = { v -> reqSetHeaders = reqSetHeaders.toMutableList().also { it[idx] = rule.copy(value = v) } },
                          label = { Text("Value") },
                          textStyle = EdgeMonoStyles.code,
                          modifier = Modifier.weight(1f),
                        )
                        IconButton(onClick = { reqSetHeaders = reqSetHeaders.filterIndexed { i, _ -> i != idx } }) {
                          Icon(Icons.Rounded.Close, contentDescription = "Remove request header", tint = colors.red)
                        }
                      }
                    }
                    resSetHeaders.forEachIndexed { idx, rule ->
                      Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(
                          value = rule.name,
                          onValueChange = { v -> resSetHeaders = resSetHeaders.toMutableList().also { it[idx] = rule.copy(name = v) } },
                          label = { Text("Res Header") },
                          textStyle = EdgeMonoStyles.code,
                          modifier = Modifier.weight(1f),
                        )
                        OutlinedTextField(
                          value = rule.value,
                          onValueChange = { v -> resSetHeaders = resSetHeaders.toMutableList().also { it[idx] = rule.copy(value = v) } },
                          label = { Text("Value") },
                          textStyle = EdgeMonoStyles.code,
                          modifier = Modifier.weight(1f),
                        )
                        IconButton(onClick = { resSetHeaders = resSetHeaders.filterIndexed { i, _ -> i != idx } }) {
                          Icon(Icons.Rounded.Close, contentDescription = "Remove response header", tint = colors.red)
                        }
                      }
                    }
                  }
                }

                2 -> {
                  StaticEdgeCard(containerColor = colors.surface1) {
                    Row(
                      modifier = Modifier.fillMaxWidth(),
                      horizontalArrangement = Arrangement.SpaceBetween,
                      verticalAlignment = Alignment.CenterVertically,
                    ) {
                      Text("Response Caching", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                      Switch(checked = cacheEnabled, onCheckedChange = { cacheEnabled = it })
                    }
                    if (cacheEnabled) {
                      Spacer(modifier = Modifier.height(8.dp))
                      OutlinedTextField(
                        value = cacheTtl,
                        onValueChange = { cacheTtl = it.filter { c -> c.isDigit() } },
                        label = { Text("Cache TTL (seconds)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth(),
                      )
                      Spacer(modifier = Modifier.height(8.dp))
                      OutlinedTextField(
                        value = cachePaths,
                        onValueChange = { cachePaths = it },
                        label = { Text("Cache Paths (comma-separated)") },
                        textStyle = EdgeMonoStyles.code,
                        modifier = Modifier.fillMaxWidth(),
                      )
                      Spacer(modifier = Modifier.height(8.dp))
                      Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                      ) {
                        Text("Normalize Query String", style = MaterialTheme.typography.bodyMedium, color = colors.textSecondary)
                        Switch(checked = cacheNormalizeQuery, onCheckedChange = { cacheNormalizeQuery = it })
                      }
                    }
                  }

                  StaticEdgeCard(containerColor = colors.surface1) {
                    Row(
                      modifier = Modifier.fillMaxWidth(),
                      horizontalArrangement = Arrangement.SpaceBetween,
                      verticalAlignment = Alignment.CenterVertically,
                    ) {
                      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("Canary Traffic Split", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                        if (!isPro) ProUpgradeBadge()
                      }
                      Switch(checked = canaryEnabled, enabled = isPro, onCheckedChange = { canaryEnabled = it })
                    }
                    if (canaryEnabled && isPro) {
                      Spacer(modifier = Modifier.height(8.dp))
                      OutlinedTextField(
                        value = canaryPercent,
                        onValueChange = { canaryPercent = it.filter { c -> c.isDigit() } },
                        label = { Text("Canary Percentage (0–100)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth(),
                      )
                      if (upstreams.size > 1) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Text("Target Canary Upstream", style = MaterialTheme.typography.labelSmall, color = colors.textSecondary)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                          upstreams.indices.forEach { uIdx ->
                            FilterChip(
                              selected = canaryUpstreamIndex.coerceIn(0, upstreams.lastIndex) == uIdx,
                              onClick = { canaryUpstreamIndex = uIdx },
                              label = { Text("Upstream #$uIdx") },
                            )
                          }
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
                      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("Traffic Shadowing", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                        if (!isPro) ProUpgradeBadge()
                      }
                      Switch(checked = shadowEnabled, enabled = isPro, onCheckedChange = { shadowEnabled = it })
                    }
                    if (shadowEnabled && isPro) {
                      Spacer(modifier = Modifier.height(8.dp))
                      OutlinedTextField(
                        value = shadowPercent,
                        onValueChange = { shadowPercent = it.filter { c -> c.isDigit() } },
                        label = { Text("Shadow Percentage (0–100)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth(),
                      )
                      if (upstreams.size > 1) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Text("Target Shadow Upstream", style = MaterialTheme.typography.labelSmall, color = colors.textSecondary)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                          upstreams.indices.forEach { uIdx ->
                            FilterChip(
                              selected = shadowUpstreamIndex.coerceIn(0, upstreams.lastIndex) == uIdx,
                              onClick = { shadowUpstreamIndex = uIdx },
                              label = { Text("Upstream #$uIdx") },
                            )
                          }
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
                      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("Rate Limiting", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                        if (!isPro) ProUpgradeBadge()
                      }
                      Switch(checked = rateLimitEnabled, enabled = isPro, onCheckedChange = { rateLimitEnabled = it })
                    }
                    if (rateLimitEnabled && isPro) {
                      Spacer(modifier = Modifier.height(8.dp))
                      OutlinedTextField(
                        value = rateLimitRpm,
                        onValueChange = { rateLimitRpm = it.filter { c -> c.isDigit() } },
                        label = { Text("Requests / Minute") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth(),
                      )
                      Spacer(modifier = Modifier.height(8.dp))
                      FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("ip", "header", "jwt").forEach { key ->
                          FilterChip(
                            selected = rateLimitKeyType == key,
                            onClick = { rateLimitKeyType = key },
                            label = { Text(key.uppercase()) },
                          )
                        }
                      }
                    }
                  }
                }

                3 -> {
                  StaticEdgeCard(containerColor = colors.surface1) {
                    Row(
                      modifier = Modifier.fillMaxWidth(),
                      horizontalArrangement = Arrangement.SpaceBetween,
                      verticalAlignment = Alignment.CenterVertically,
                    ) {
                      Text("Mock Routes (${mockRoutes.size})", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                      TextButton(
                        onClick = {
                          mockRoutes = mockRoutes + MockRoute(path = "/status", method = "GET", status = 200, body = "{\"ok\":true}")
                        },
                        modifier = Modifier.height(48.dp),
                      ) { Text("Add Mock") }
                    }
                    mockRoutes.forEachIndexed { idx, mock ->
                      Column(verticalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(vertical = 4.dp)) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                          OutlinedTextField(
                            value = mock.path,
                            onValueChange = { v -> mockRoutes = mockRoutes.toMutableList().also { it[idx] = mock.copy(path = v) } },
                            label = { Text("Path") },
                            textStyle = EdgeMonoStyles.code,
                            modifier = Modifier.weight(1.3f),
                          )
                          OutlinedTextField(
                            value = mock.status.toString(),
                            onValueChange = { v ->
                              val st = v.filter { it.isDigit() }.toIntOrNull()?.coerceIn(200, 599) ?: 200
                              mockRoutes = mockRoutes.toMutableList().also { it[idx] = mock.copy(status = st) }
                            },
                            label = { Text("Status") },
                            modifier = Modifier.weight(0.7f),
                          )
                          IconButton(onClick = { mockRoutes = mockRoutes.filterIndexed { i, _ -> i != idx } }) {
                            Icon(Icons.Rounded.Close, contentDescription = "Remove mock", tint = colors.red)
                          }
                        }
                        OutlinedTextField(
                          value = mock.body,
                          onValueChange = { v -> mockRoutes = mockRoutes.toMutableList().also { it[idx] = mock.copy(body = v) } },
                          label = { Text("JSON Response Body") },
                          textStyle = EdgeMonoStyles.code,
                          modifier = Modifier.fillMaxWidth(),
                        )
                      }
                    }
                  }

                  StaticEdgeCard(containerColor = colors.surface1) {
                    Row(
                      modifier = Modifier.fillMaxWidth(),
                      horizontalArrangement = Arrangement.SpaceBetween,
                      verticalAlignment = Alignment.CenterVertically,
                    ) {
                      Text("Cloudflare Smart Placement", style = MaterialTheme.typography.titleSmall, color = colors.textPrimary)
                      Switch(checked = smartPlacement, onCheckedChange = { smartPlacement = it })
                    }
                  }
                }
              }
            }
          }

          Surface(color = colors.surface1, tonalElevation = 2.dp, modifier = Modifier.fillMaxWidth()) {
            Row(
              modifier = Modifier.fillMaxWidth().padding(16.dp),
              horizontalArrangement = Arrangement.SpaceBetween,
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
              ) { Text(if (pagerState.currentPage > 0) "Back" else "Cancel") }

              if (pagerState.currentPage < 3) {
                Button(
                  onClick = { scope.launch { pagerState.animateScrollToPage(pagerState.currentPage + 1) } },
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
                      val cleanReqHeaders = reqSetHeaders.filter { it.name.isNotBlank() }
                      val cleanResHeaders = resSetHeaders.filter { it.name.isNotBlank() }
                      val transforms =
                        if (cleanReqHeaders.isNotEmpty() || cleanResHeaders.isNotEmpty()) {
                          HeaderTransforms(
                            request = HeaderMutationSet(set = cleanReqHeaders),
                            response = HeaderMutationSet(set = cleanResHeaders),
                          )
                        } else {
                          null
                        }
                      onDeploy(
                        CreateUpdateGatewayRequest(
                          name = name.trim(),
                          zoneId = selectedZoneId.trim(),
                          domain = domain.trim(),
                          subdomain = subdomain.trim().ifBlank { null },
                          upstreams = upstreams,
                          pathRoutes = pathRoutes,
                          corsEnabled = corsEnabled,
                          corsOrigins = corsOrigins.split(",").map { it.trim() }.filter { it.isNotEmpty() },
                          jwtAuth =
                            if (jwtEnabled) {
                              JwtAuthConfig(
                                enabled = true,
                                headerName = jwtHeader.trim().ifBlank { "Authorization" },
                                algorithms = jwtAlgorithms.split(",").map { it.trim() }.filter { it.isNotEmpty() },
                                issuer = jwtIssuer.trim().ifBlank { null },
                                injectHeaders = jwtInjectHeaders,
                              )
                            } else {
                              null
                            },
                          headerTransforms = transforms,
                          cacheConfig =
                            if (cacheEnabled) {
                              CacheConfig(
                                enabled = true,
                                ttlSeconds = cacheTtl.toIntOrNull() ?: 60,
                                paths = cachePaths.split(",").map { it.trim() }.filter { it.isNotEmpty() },
                                normalizeQuery = cacheNormalizeQuery,
                              )
                            } else {
                              null
                            },
                          canary =
                            if (canaryEnabled && isPro) {
                              CanaryConfig(
                                enabled = true,
                                percentage = canaryPercent.toIntOrNull()?.coerceIn(0, 100) ?: 10,
                                upstreamIndex = canaryUpstreamIndex.coerceIn(0, (upstreams.size - 1).coerceAtLeast(0)),
                              )
                            } else {
                              null
                            },
                          shadowConfig =
                            if (shadowEnabled && isPro) {
                              ShadowConfig(
                                enabled = true,
                                percentage = shadowPercent.toIntOrNull()?.coerceIn(0, 100) ?: 10,
                                upstreamIndex = shadowUpstreamIndex.coerceIn(0, (upstreams.size - 1).coerceAtLeast(0)),
                              )
                            } else {
                              null
                            },
                          ipRules = ipRules,
                          mockRoutes = mockRoutes,
                          rateLimitEnabled = rateLimitEnabled && isPro,
                          rateLimitRequestsPerMinute = if (rateLimitEnabled && isPro) rateLimitRpm.toIntOrNull() else null,
                          rateLimitKeyType = if (rateLimitEnabled && isPro) rateLimitKeyType else null,
                          placement = PlacementConfig(smartPlacement = smartPlacement),
                        ),
                      )
                    }
                  },
                  enabled = !isDeploying,
                  modifier = Modifier.height(48.dp).testTag("gw_deploy_button"),
                  shape = RoundedCornerShape(14.dp),
                ) {
                  Icon(Icons.Rounded.RocketLaunch, contentDescription = null, modifier = Modifier.size(18.dp))
                  Spacer(modifier = Modifier.width(8.dp))
                  Text(if (editing == null) "Deploy Gateway" else "Update Gateway")
                }
              }
            }
          }
        }

        if (isDeploying) {
          Box(
            modifier = Modifier.fillMaxSize().background(colors.background.copy(alpha = 0.88f)),
            contentAlignment = Alignment.Center,
          ) {
            StaticEdgeCard(modifier = Modifier.padding(24.dp).widthIn(max = 380.dp), containerColor = colors.surface1) {
              Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(14.dp),
                modifier = Modifier.fillMaxWidth(),
              ) {
                CircularProgressIndicator(color = colors.violet)
                Text("Deploying API Gateway...", style = MaterialTheme.typography.titleMedium, color = colors.textPrimary)
                OutlinedButton(
                  onClick = onCancelDeployment,
                  modifier = Modifier.fillMaxWidth().height(48.dp),
                  shape = RoundedCornerShape(12.dp),
                  colors = ButtonDefaults.outlinedButtonColors(contentColor = colors.red),
                ) {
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
