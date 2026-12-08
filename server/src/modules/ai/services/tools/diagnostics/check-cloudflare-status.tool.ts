import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { User } from '../../../../../models/User';
import { CloudflareClient } from '../../../../../services/cloudflareClient';
import { getCloudflareCredentials } from '../../../../../services/credentialsService';
import { ok } from '../shared';
import type { ToolContext } from '../types';

export function checkCloudflareStatusTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async ({ zoneId }: { zoneId?: string }) => {
      const credentials = await getCloudflareCredentials(ctx.userId);
      if (!credentials) {
        return ok({
          connected: false,
          accountId: null,
          authMethod: null,
          permissions: { workersScripts: false, zoneRead: false, dnsEdit: false },
        });
      }

      const user = await User.findById(ctx.userId).select('cloudflareOAuthConnected').lean();
      const client = new CloudflareClient(credentials.apiToken);

      const [workersScripts, zoneRead, dnsEdit] = await Promise.all([
        client.testWorkerScriptsPermission(credentials.accountId),
        client.testZoneReadPermission(credentials.accountId),
        client.testDnsEditPermission(credentials.accountId, zoneId),
      ]);

      ctx.log.info(
        `check_cloudflare_status → workers=${workersScripts} zones=${zoneRead} dns=${dnsEdit}`
      );

      return ok({
        connected: true,
        accountId: credentials.accountId,
        authMethod: user?.cloudflareOAuthConnected ? 'oauth' : 'api_token',
        permissions: { workersScripts, zoneRead, dnsEdit },
      });
    },
    {
      name: 'check_cloudflare_status',
      description: "Verify the user's connected Cloudflare credentials and test live permissions for Workers Scripts, Zone Read, and DNS Edit.",
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          zoneId: { type: 'string', description: 'Optional Cloudflare zoneId to test DNS edit permission against' },
        },
      },
    }
  );
}
