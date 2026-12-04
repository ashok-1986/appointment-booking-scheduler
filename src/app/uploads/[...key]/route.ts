import { NextRequest } from "next/server";
import { getR2Bucket, R2_PREFIX } from "@/lib/services/storage";

// Serves files stored in the private R2 bucket at /uploads/<filename>.
// The bucket itself is not public; only this route exposes objects, and only
// for plain file names (no folders, no path tricks).
const SAFE_NAME = /^[A-Za-z0-9._-]{1,128}$/;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ key: string[] }> }
) {
  const { key } = await params;
  if (!key || key.length !== 1 || !SAFE_NAME.test(key[0])) {
    return new Response("Not found", { status: 404 });
  }

  const bucket = getR2Bucket();
  if (!bucket) {
    return new Response("Not found", { status: 404 });
  }

  const object = await bucket.get(`${R2_PREFIX}${key[0]}`);
  if (!object) {
    return new Response("Not found", { status: 404 });
  }

  const storedType = object.httpMetadata?.contentType ?? "";
  const contentType = IMAGE_TYPES.has(storedType) ? storedType : "application/octet-stream";

  return new Response(object.body, {
    headers: {
      "content-type": contentType,
      "content-length": String(object.size),
      "cache-control": "public, max-age=31536000, immutable",
      etag: object.httpEtag,
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
}
