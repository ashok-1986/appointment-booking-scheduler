import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Returns the Cloudflare context (env bindings, ctx) for the current request,
 * or null when running outside a Worker (local dev, bun tests, seed scripts).
 */
export function tryGetCloudflareContext() {
  try {
    return getCloudflareContext();
  } catch {
    return null;
  }
}
