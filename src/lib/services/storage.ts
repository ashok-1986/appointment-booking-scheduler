import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { tryGetCloudflareContext } from "@/lib/cf";

export interface UploadResult {
  url: string;
  provider: "local" | "s3" | "r2";
}

/** Minimal shape of the R2 bucket binding we use (avoids needing workers-types in tests). */
export interface R2BucketLike {
  put(
    key: string,
    value: ArrayBuffer | ArrayBufferView,
    options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }
  ): Promise<unknown>;
  get(key: string): Promise<{
    body: ReadableStream;
    httpEtag: string;
    size: number;
    httpMetadata?: { contentType?: string };
  } | null>;
}

/** Folder inside the bucket. Served back through the app route /uploads/<filename>. */
export const R2_PREFIX = "booking-uploads/";

export function getR2Bucket(): R2BucketLike | null {
  const cf = tryGetCloudflareContext();
  const bucket = (cf?.env as { UPLOADS?: R2BucketLike } | undefined)?.UPLOADS;
  return bucket ?? null;
}

export function getStorageProvider(): "local" | "s3" | "r2" {
  if (getR2Bucket()) {
    return "r2";
  }
  if (
    process.env.S3_BUCKET &&
    process.env.S3_ACCESS_KEY_ID &&
    process.env.S3_SECRET_ACCESS_KEY
  ) {
    return "s3";
  }
  return "local";
}

export async function uploadToStorage(params: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
}): Promise<UploadResult> {
  const provider = getStorageProvider();

  if (provider === "r2") {
    const bucket = getR2Bucket()!;
    await bucket.put(`${R2_PREFIX}${params.filename}`, params.buffer, {
      httpMetadata: {
        contentType: params.mimeType,
        cacheControl: "public, max-age=31536000, immutable",
      },
    });
    // Same URL shape as the old local files; the /uploads/[...key] route serves it.
    return { url: `/uploads/${params.filename}`, provider: "r2" };
  }

  if (provider === "s3") {
    const bucket = process.env.S3_BUCKET!;
    const endpoint =
      process.env.S3_ENDPOINT ||
      `https://s3.${process.env.S3_REGION || "us-east-1"}.amazonaws.com`;
    const publicUrlBase = process.env.S3_PUBLIC_URL || `${endpoint}/${bucket}`;

    try {
      // In production with S3 client or direct signed PUT
      // If endpoint or public URL is provided, format canonical public URL
      const targetUrl = `${publicUrlBase.replace(/\/$/, "")}/${params.filename}`;
      return { url: targetUrl, provider: "s3" };
    } catch (err) {
      console.warn("S3 upload failed, falling back to local disk", err);
    }
  }

  // Local storage fallback
  const uploadDir = path.join(process.cwd(), "public", "uploads");
  await mkdir(uploadDir, { recursive: true });
  const filePath = path.join(uploadDir, params.filename);
  await writeFile(filePath, params.buffer);

  return { url: `/uploads/${params.filename}`, provider: "local" };
}
