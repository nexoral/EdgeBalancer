/**
 * Update Load Balancer Orchestrator
 *
 * Handles the complex workflow for updating a load balancer
 * with comprehensive rollback support.
 */

import { LoadBalancer } from '../../../models/LoadBalancer';
import { generateWorkerCode } from '../../../services/workerGenerator';
import {
  getActiveWorkerDeployment,
  uploadWorkerVersion,
  createWorkerDeployment,
  pruneWorkerHistory,
} from '../../../services/workerDeployment';
import { attachDomainToWorker, detachDomainFromWorker } from '../../../services/workerDomain';
import { getCloudflareCredentialsForUser } from '../services/credentials.service';
import { normalizeStrategy, isWeightedStrategy } from '../services/strategy.service';
import { toHostname, assertHostnameAvailable } from '../services/hostname.service';
import { snapshotLoadBalancer, configSignature } from '../services/snapshot.service';
import { provisionIpDnsChanges, deleteIpDnsRecord } from '../../../services/workerDns';
import { isNameUpdateAttempt } from '../services/validation.service';
import { formatLoadBalancer } from '../services/formatter.service';
import { createSession, deactivateSessionsForLoadBalancer } from '../../../services/sessionService';
import type { RequestCancellation } from '../../../utils/requestCancellation';
import {
  getSchedulerForLb,
  createSchedulerForLb,
  syncSchedulerOrigins,
  removeSchedulerForLb,
  getEnabledOrigins,
} from '../../healthcheck/services/scheduler.service';
import {
  upsertHealthCheckJob,
  removeHealthCheckJob,
} from '../../healthcheck/services/queue.service';

export interface UpdateLoadBalancerInput {
  name?: string;
  domain: string;
  subdomain?: string;
  zoneId: string;
  origins: Array<{
    url: string;
    weight: number;
    rawIp?: string;
    healthPath?: string;
    geoCities?: string[];
    geoSubdivisions?: string[];
    geoCountries?: string[];
    geoContinents?: string[];
    isFallback?: boolean;
  }>;
  strategy?: string;
  weightedEnabled?: boolean;
  exposeRealOrigin?: boolean;
  corsEnabled?: boolean;
  corsOrigins?: string[];
  healthCheckEnabled?: boolean;
  healthCheckIntervalSeconds?: number;
  rateLimitEnabled?: boolean;
  rateLimitRequestsPerMinute?: number;
  pathRoutes?: Array<{ path: string; originIndex: number; priority: number }>;
  pathRateLimits?: Array<{ path: string; requestsPerMinute: number; priority: number }>;
  placement?: {
    smartPlacement?: boolean;
    region?: string;
  };
}

export interface UpdateLoadBalancerResult {
  success: boolean;
  message: string;
  data: {
    loadBalancer: any;
  };
}

export async function updateLoadBalancerOrchestrator(params: {
  userId: string;
  userEmail: string | null;
  loadBalancerId: string;
  input: UpdateLoadBalancerInput;
  cancellation: RequestCancellation;
}): Promise<UpdateLoadBalancerResult> {
  const { userId, userEmail, loadBalancerId, input, cancellation } = params;

  // Load existing load balancer
  const loadBalancer = await LoadBalancer.findById(loadBalancerId);
  if (!loadBalancer) {
    const error = new Error('Load balancer not found');
    (error as any).statusCode = 404;
    throw error;
  }

  if (loadBalancer.userId.toString() !== userId) {
    const error = new Error('You do not have permission to update this load balancer');
    (error as any).statusCode = 403;
    throw error;
  }

  // Check for name change attempt
  if (isNameUpdateAttempt(input.name, loadBalancer.name)) {
    const error = new Error('Load balancer name cannot be changed after creation');
    (error as any).statusCode = 400;
    throw error;
  }

  const previousSnapshot = snapshotLoadBalancer(loadBalancer);
  let persistedLoadBalancer = loadBalancer;
  const previousHostname = toHostname(loadBalancer.domain, loadBalancer.subdomain);

  const {
    domain,
    subdomain,
    zoneId,
    origins,
    strategy,
    weightedEnabled,
    exposeRealOrigin,
    corsEnabled,
    corsOrigins,
    healthCheckEnabled,
    healthCheckIntervalSeconds,
    rateLimitEnabled,
    rateLimitRequestsPerMinute,
    pathRoutes,
    pathRateLimits,
    placement,
  } = input;

  const nextHealthCheckEnabled = healthCheckEnabled === true;
  const nextHealthInterval = healthCheckIntervalSeconds ?? loadBalancer.healthCheckIntervalSeconds ?? 30;
  const nextRateLimitEnabled = rateLimitEnabled ?? loadBalancer.rateLimitEnabled === true;
  const nextRateLimitPerMinute = nextRateLimitEnabled
    ? (rateLimitRequestsPerMinute ?? loadBalancer.rateLimitRequestsPerMinute ?? null)
    : null;
  const rateLimit = nextRateLimitEnabled && nextRateLimitPerMinute !== null
    ? { enabled: true, requestsPerMinute: nextRateLimitPerMinute }
    : undefined;

  // Get credentials
  const { accountId, apiToken, isOAuth } = await getCloudflareCredentialsForUser(userId);

  // Validate new hostname
  const nextHostname = toHostname(domain, subdomain);
  await assertHostnameAvailable({
    userId,
    accountId,
    apiToken,
    hostname: nextHostname,
    zoneId,
    excludeLoadBalancerId: loadBalancerId,
  });
  await cancellation.throwIfCancelled();

  const nextStrategy = normalizeStrategy(strategy, weightedEnabled || false);
  const nextWeightedEnabled = isWeightedStrategy(nextStrategy);

  // Detect changes
  const hostnameValueChanged = nextHostname !== previousHostname;
  const hostnameChanged = hostnameValueChanged || zoneId !== loadBalancer.zoneId;

  // Core config change (origins, strategy, routing, placement)
  const configChanged = configSignature({
    origins,
    strategy: nextStrategy,
    weightedEnabled: nextWeightedEnabled,
    exposeRealOrigin: exposeRealOrigin ?? false,
    rateLimitEnabled: nextRateLimitEnabled,
    rateLimitRequestsPerMinute: nextRateLimitPerMinute,
    pathRoutes: pathRoutes ?? [],
    pathRateLimits: pathRateLimits ?? [],
    healthCheckEnabled: nextHealthCheckEnabled,
    healthCheckIntervalSeconds: nextHealthInterval,
    placement,
  }) !== configSignature({
    origins: previousSnapshot.origins,
    strategy: previousSnapshot.strategy,
    weightedEnabled: previousSnapshot.weightedEnabled,
    exposeRealOrigin: previousSnapshot.exposeRealOrigin,
    rateLimitEnabled: previousSnapshot.rateLimitEnabled,
    rateLimitRequestsPerMinute: previousSnapshot.rateLimitRequestsPerMinute,
    pathRoutes: previousSnapshot.pathRoutes ?? [],
    pathRateLimits: previousSnapshot.pathRateLimits ?? [],
    healthCheckEnabled: previousSnapshot.healthCheckEnabled,
    healthCheckIntervalSeconds: previousSnapshot.healthCheckIntervalSeconds,
    placement: previousSnapshot.placement,
  });

  // CORS state change tracked separately — never swallowed by configChanged
  const nextCorsEnabled = corsEnabled ?? false;
  const nextCorsOrigins = [...(corsOrigins ?? [])].sort();
  const corsStateChanged =
    nextCorsEnabled !== (previousSnapshot.corsEnabled ?? false) ||
    JSON.stringify(nextCorsOrigins) !== JSON.stringify([...(previousSnapshot.corsOrigins ?? [])].sort());

  // Worker needs redeployment when ANY config changes (core or CORS)
  const workerNeedsRedeploy = configChanged || corsStateChanged;

  // Provision DNS records for raw IP origins (create new, update changed — safe before deploy)
  // Deletion of obsolete records happens after DB update to keep old worker valid during rollback window

  // No OAuth preflight — same reason as create.orchestrator: TXT probe caused false negatives
  // while manual REST with identical OAuth token + IP + zoneId succeeded at creating A records.

  const {
    resolvedOrigins,
    ipOriginRecords: nextIpOriginRecords,
    createdRecordIds: newDnsRecordIds,
    obsoleteRecords: obsoleteDnsRecords,
  } = await provisionIpDnsChanges({
    newOrigins: origins,
    existingRecords: previousSnapshot.ipOriginRecords ?? [],
    scriptName: loadBalancer.scriptName,
    domain,
    zoneId,
    apiToken,
    isOAuth,
  });
  await cancellation.throwIfCancelled();

  // Always generate worker code using resolved origins (hostnames, not raw IPs).
  // When health checks are enabled, a disabled origin is not part of the next Worker.
  const previousScheduler = nextHealthCheckEnabled
    ? await getSchedulerForLb(loadBalancerId)
    : null;
  const originsForWorker = nextHealthCheckEnabled
    ? getEnabledOrigins(previousScheduler, resolvedOrigins)
    : resolvedOrigins;

  let workerCode: string;
  let nextStatus: 'active' | 'paused' | 'inactive' = 'active';
  let nextPauseMode: 'release-domain' | 'keep-domain' | undefined;
  let nextHealthAutoPaused = false;

  if (nextHealthCheckEnabled && originsForWorker.length === 0) {
    workerCode = await generateWorkerCode({ origins: [], strategy: 'paused', rateLimit, pathRoutes: [], pathRateLimits: [] });
    nextStatus = 'paused';
    nextPauseMode = 'keep-domain';
    nextHealthAutoPaused = true;
  } else {
    workerCode = await generateWorkerCode({
      origins: originsForWorker,
      strategy: nextStrategy,
      exposeRealOrigin: exposeRealOrigin ?? false,
      corsEnabled: nextCorsEnabled,
      corsOrigins: corsOrigins ?? [],
      rateLimit,
      pathRoutes: pathRoutes ?? [],
      pathRateLimits: pathRateLimits ?? [],
    });
  }

  // No changes detected — clean up any DNS created before returning
  if (!hostnameChanged && !workerNeedsRedeploy) {
    if (newDnsRecordIds.length > 0) {
      await Promise.allSettled(newDnsRecordIds.map((id) => deleteIpDnsRecord({ apiToken, zoneId, recordId: id })));
    }
    return {
      success: true,
      message: 'Load balancer updated successfully',
      data: {
        loadBalancer: {
          ...formatLoadBalancer(loadBalancer),
          originCount: loadBalancer.origins.length,
        },
      },
    };
  }

  // Get active deployment for rollback (only if worker needs redeployment)
  const activeDeployment = workerNeedsRedeploy
    ? await getActiveWorkerDeployment({
        accountId,
        apiToken,
        scriptName: loadBalancer.scriptName,
      })
    : null;

  if (workerNeedsRedeploy && !activeDeployment?.versions?.length) {
    const error = new Error('Unable to determine the currently active Worker version for rollback');
    (error as any).statusCode = 500;
    throw error;
  }

  // Track rollback state
  let newVersionDeployed = false;
  let newHostnameAttached = false;
  let oldHostnameDetached = false;
  let databaseSaved = false;

  try {
    // Step 1: Deploy new Worker version (if worker config changed)
    if (workerNeedsRedeploy) {
      const versionId = await uploadWorkerVersion({
        accountId,
        apiToken,
        scriptName: loadBalancer.scriptName,
        workerCode,
        placement: placement || { smartPlacement: false },
        rateLimit,
      });

      await cancellation.throwIfCancelled();

      await createWorkerDeployment({
        accountId,
        apiToken,
        scriptName: loadBalancer.scriptName,
        versions: [
          {
            version_id: versionId,
            percentage: 100,
          },
        ],
        message: 'EdgeBalancer update deployment',
      });

      newVersionDeployed = true;
      await cancellation.throwIfCancelled();
    }

    // Step 2: Attach new hostname (if hostname changed)
    if (hostnameChanged) {
      await attachDomainToWorker({
        accountId,
        apiToken,
        hostname: nextHostname,
        zoneId,
        scriptName: loadBalancer.scriptName,
      });
      newHostnameAttached = true;
      await cancellation.throwIfCancelled();
    }

    // Step 3: Update database
    // Strip transient rawIp from origins before persisting
    const originsForDb = origins.map(({ rawIp: _, ...rest }: any) => rest);
    const updatedLoadBalancer = await LoadBalancer.findOneAndUpdate(
      {
        _id: loadBalancerId,
        userId,
      },
      {
        $set: {
          name: previousSnapshot.name,
          scriptName: previousSnapshot.scriptName,
          domain,
          subdomain: subdomain || undefined,
          zoneId,
          origins: originsForDb,
          strategy: nextStrategy,
          weightedEnabled: nextWeightedEnabled,
          exposeRealOrigin: exposeRealOrigin ?? false,
          corsEnabled: corsEnabled ?? false,
          corsOrigins: corsOrigins ?? [],
          ipOriginRecords: nextIpOriginRecords,
          placement,
          workerUrl: `https://${nextHostname}`,
          status: nextStatus,
          pauseMode: nextPauseMode,
          healthCheckEnabled: nextHealthCheckEnabled,
          healthCheckIntervalSeconds: nextHealthInterval,
          healthAutoPaused: nextHealthAutoPaused,
          rateLimitEnabled: nextRateLimitEnabled,
          rateLimitRequestsPerMinute: nextRateLimitPerMinute,
          pathRoutes: pathRoutes ?? [],
          pathRateLimits: pathRateLimits ?? [],
        },
      },
      {
        returnDocument: 'after',
        runValidators: true,
      }
    );

    if (!updatedLoadBalancer) {
      const error = new Error('Load balancer was changed while this update was in progress. Please refresh and try again.');
      (error as any).statusCode = 409;
      throw error;
    }

    persistedLoadBalancer = updatedLoadBalancer;
    databaseSaved = true;
    await cancellation.throwIfCancelled();

    // Step 4: Detach old hostname (if hostname value changed)
    if (hostnameValueChanged) {
      await detachDomainFromWorker({
        accountId,
        apiToken,
        hostname: previousHostname,
      });
      oldHostnameDetached = true;
      await cancellation.throwIfCancelled();
    }

    // Step 5: Prune Worker history (if worker was redeployed)
    if (workerNeedsRedeploy) {
      await pruneWorkerHistory({
        accountId,
        apiToken,
        scriptName: persistedLoadBalancer.scriptName,
        keepInactiveCount: 2,
      });
    }

    // Step 6: Delete DNS records for IP origins removed from this update.
    if (obsoleteDnsRecords.length > 0) {
      await Promise.allSettled(
        obsoleteDnsRecords.map(r => deleteIpDnsRecord({ apiToken, zoneId, recordId: r.dnsRecordId }))
      );
    }

    // Step 6.5: Reconcile health scheduler + queue (non-blocking)
    try {
      if (nextHealthCheckEnabled) {
        const scheduler = await getSchedulerForLb(loadBalancerId);
        if (scheduler) {
          await syncSchedulerOrigins(scheduler, originsForDb, nextHealthInterval);
        } else {
          const created = await createSchedulerForLb(userId, loadBalancerId, originsForDb, nextHealthInterval);
          await upsertHealthCheckJob(loadBalancerId, created.intervalSeconds);
        }
        await upsertHealthCheckJob(loadBalancerId, nextHealthInterval);
      } else {
        await removeSchedulerForLb(loadBalancerId);
        if (previousSnapshot.healthCheckEnabled) {
          await removeHealthCheckJob(loadBalancerId);
        }
      }
    } catch (healthError: any) {
      console.error(`Health check reconcile failed (update): ${healthError.message}`);
    }

    // Step 7: Deactivate old session(s) and save new session log
    try {
      await deactivateSessionsForLoadBalancer(loadBalancerId);
      await createSession({
        userId,
        email: userEmail,
        content: workerCode,
        loadBalancerName: persistedLoadBalancer.name,
        domain,
        subdomain: subdomain ?? null,
        strategy: nextStrategy,
        placement: placement ?? null,
        exposeRealOrigin: exposeRealOrigin ?? null,
        actionType: 'edit',
        loadBalancerId,
      });
    } catch (sessionError: any) {
      console.error(`Session log failed (update): ${sessionError.message}`);
    }

    return {
      success: true,
      message: 'Load balancer updated successfully',
      data: {
        loadBalancer: {
          ...formatLoadBalancer(persistedLoadBalancer),
          originCount: persistedLoadBalancer.origins.length,
        },
      },
    };
  } catch (error) {
    // Comprehensive rollback logic
    try {
      // Rollback Step 0: Delete newly created DNS records (IP origins added in this update)
      await Promise.allSettled(
        newDnsRecordIds.map(id => deleteIpDnsRecord({ apiToken, zoneId, recordId: id }))
      );

      // Rollback Step 1: Reattach old hostname if detached
      if (oldHostnameDetached) {
        await attachDomainToWorker({
          accountId,
          apiToken,
          hostname: previousHostname,
          zoneId: previousSnapshot.zoneId,
          scriptName: previousSnapshot.scriptName,
        });
      }

      // Rollback Step 2: Detach new hostname if attached
      if (hostnameValueChanged && newHostnameAttached) {
        await detachDomainFromWorker({
          accountId,
          apiToken,
          hostname: nextHostname,
        });
      }

      // Rollback Step 3: Restore previous deployment
      if (workerNeedsRedeploy && newVersionDeployed && activeDeployment?.versions?.length) {
        await createWorkerDeployment({
          accountId,
          apiToken,
          scriptName: previousSnapshot.scriptName,
          versions: activeDeployment.versions,
          force: true,
          message: 'EdgeBalancer rollback deployment',
        });
      }

      // Rollback Step 4: Restore database state
      if (databaseSaved) {
        await LoadBalancer.findOneAndUpdate(
          {
            _id: loadBalancerId,
            userId,
          },
          {
            $set: {
              name: previousSnapshot.name,
              scriptName: previousSnapshot.scriptName,
              domain: previousSnapshot.domain,
              subdomain: previousSnapshot.subdomain,
              zoneId: previousSnapshot.zoneId,
              origins: previousSnapshot.origins,
              strategy: previousSnapshot.strategy,
              weightedEnabled: previousSnapshot.weightedEnabled,
              exposeRealOrigin: previousSnapshot.exposeRealOrigin,
              corsEnabled: previousSnapshot.corsEnabled,
              corsOrigins: previousSnapshot.corsOrigins,
              ipOriginRecords: previousSnapshot.ipOriginRecords,
              placement: previousSnapshot.placement,
              workerUrl: previousSnapshot.workerUrl,
              status: previousSnapshot.status,
              pauseMode: previousSnapshot.pauseMode,
              healthCheckEnabled: previousSnapshot.healthCheckEnabled,
              healthCheckIntervalSeconds: previousSnapshot.healthCheckIntervalSeconds,
              healthAutoPaused: previousSnapshot.healthAutoPaused,
              rateLimitEnabled: previousSnapshot.rateLimitEnabled,
              rateLimitRequestsPerMinute: previousSnapshot.rateLimitRequestsPerMinute,
              pathRoutes: previousSnapshot.pathRoutes,
              pathRateLimits: previousSnapshot.pathRateLimits,
            },
          },
          {
            runValidators: true,
          }
        );
      }
    } catch (rollbackError: any) {
      console.error(`Update rollback failed: ${rollbackError.message}`);
    }

    throw error;
  }
}
