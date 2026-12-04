// Custom Worker entry for Cloudflare.
// - fetch: handled by the OpenNext build output (the whole Next.js app)
// - scheduled: replaces the Vercel crons in vercel.json by calling the same
//   protected routes on this worker, with the CRON_SECRET bearer token.

// @ts-ignore `.open-next/worker.js` is generated at build time
import { default as handler } from "./.open-next/worker.js";

// Cron expression -> route. Must match "triggers.crons" in wrangler.jsonc.
const CRON_ROUTES: Record<string, string> = {
  "0 */2 * * *": "/api/cron/reminders",
  "0 */6 * * *": "/api/cron/link-expiry",
  "30 4 * * *": "/api/cron/follow-up",
};

interface Env {
  WORKER_SELF_REFERENCE: { fetch: (req: Request) => Promise<Response> };
  CRON_SECRET?: string;
  NEXT_PUBLIC_APP_URL?: string;
}

export default {
  fetch: handler.fetch,

  async scheduled(
    controller: { cron: string; scheduledTime: number },
    env: Env,
    ctx: { waitUntil: (p: Promise<unknown>) => void }
  ) {
    const path = CRON_ROUTES[controller.cron];
    if (!path) {
      console.error("No route mapped for cron", controller.cron);
      return;
    }
    if (!env.CRON_SECRET) {
      console.error("CRON_SECRET is not set; skipping", path);
      return;
    }
    const base = env.NEXT_PUBLIC_APP_URL || "https://book.meetprerna.com";
    const req = new Request(`${base}${path}`, {
      method: "GET",
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    });
    ctx.waitUntil(
      env.WORKER_SELF_REFERENCE.fetch(req).then(async (res) => {
        const body = await res.text();
        console.log("cron", controller.cron, path, res.status, body.slice(0, 300));
      })
    );
  },
};

// Durable Object classes exported by the OpenNext worker (needed only if
// caching overrides are enabled later).
// @ts-ignore generated at build time
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";
