import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// No incremental cache: this app is dynamic (auth, bookings, dashboard).
// Keeps the free plan simple: no extra R2 cache bucket or Durable Objects.
export default defineCloudflareConfig({});
