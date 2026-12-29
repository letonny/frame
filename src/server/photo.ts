import sharp from "sharp";
import { maxPhotoBytes, maxSide } from "../lib/guide.ts";
import { visionConfig, type VisionConfig } from "./vision.ts";

export function reply(status: number, body: unknown = null) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function readPhoto(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maxPhotoBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks, size);
}

/** Every AI route goes through this consent, provider and image check before anything is forwarded. */
export async function withPhoto(
  request: Request,
  analyze: (config: VisionConfig, jpeg: Buffer) => Promise<unknown>,
) {
  const headers = request.headers;
  if (headers.get("x-frame-consent") !== "yes" ||
      headers.get("sec-fetch-site") === "cross-site") return reply(403);
  const config = visionConfig();
  if (!config) return reply(503);
  if (headers.get("x-frame-provider") !== config.endpoint.host) return reply(409);
  if (headers.get("content-type") !== "image/jpeg") return reply(415);
  if (Number(headers.get("content-length")) > maxPhotoBytes) return reply(413);

  let jpeg: Buffer;
  try {
    const bytes = await readPhoto(request);
    if (!bytes) return reply(413);
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return reply(415);
    const photo = sharp(bytes, { limitInputPixels: maxSide ** 2 });
    const { format, width, height } = await photo.metadata();
    if (format !== "jpeg" || width > maxSide || height > maxSide) return reply(415);
    // Decode fully and strip any metadata or trailing data before forwarding.
    jpeg = await photo.jpeg({ quality: 90 }).toBuffer();
  } catch {
    return reply(400);
  }

  try {
    return reply(200, await analyze(config, jpeg));
  } catch {
    // Provider errors and validation details can contain sensitive data.
    return reply(502);
  }
}
