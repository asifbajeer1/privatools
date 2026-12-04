import { getCloudflareContext } from '@opennextjs/cloudflare';
import type { EngagementEnvironment } from './engagement';

export function engagementEnvironment(): EngagementEnvironment {
  try {
    return getCloudflareContext().env as EngagementEnvironment;
  } catch {
    // Plain Next.js does not have Cloudflare's request-scoped bindings.
    return {};
  }
}
