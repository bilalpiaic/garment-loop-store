import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http";
import {
  MAX_PRODUCT_IMAGE_BYTES,
  PRODUCT_IMAGE_FORMAT_HINT,
  resolveUploadImage,
} from "@/lib/product-images";
import { clientKeyFromRequest, rateLimit } from "@/lib/rate-limit";
import { writeUploadFile } from "@/lib/upload-storage";
import { verifyUploadToken } from "@/lib/upload-token";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Multipart overhead cushion on Content-Length early reject. */
const CONTENT_LENGTH_SLACK = 64 * 1024;

function rejectOversizedContentLength(request: Request) {
  const raw = request.headers.get("content-length");
  if (!raw) return null;
  const length = Number.parseInt(raw, 10);
  if (!Number.isFinite(length) || length < 0) return null;
  if (length > MAX_PRODUCT_IMAGE_BYTES + CONTENT_LENGTH_SLACK) {
    return NextResponse.json({ error: "Images must be 4.5 MB or smaller." }, { status: 413 });
  }
  return null;
}

function extractUploadToken(request: Request, form: FormData): string {
  const header = request.headers.get("x-upload-token")?.trim();
  if (header) return header;
  const auth = request.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  const fromForm = form.get("uploadToken");
  return typeof fromForm === "string" ? fromForm.trim() : "";
}

/** Rate-limited public upload for review photos — requires a short-lived signed token. */
export async function POST(request: Request) {
  try {
    const early = rejectOversizedContentLength(request);
    if (early) return early;

    const limited = await rateLimit({
      key: clientKeyFromRequest(request, "public-upload"),
      limit: 8,
      windowMs: 60 * 60 * 1000,
    });
    if (!limited.ok) {
      return NextResponse.json(
        { error: "Too many uploads. Try again later." },
        { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
      );
    }

    const form = await request.formData();
    const token = extractUploadToken(request, form);
    if (!token) {
      return NextResponse.json(
        { error: "Upload token required. Request a token first." },
        { status: 401 },
      );
    }
    const verified = verifyUploadToken(token);
    if (!verified.ok) {
      return NextResponse.json({ error: verified.error }, { status: 401 });
    }

    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose an image file." }, { status: 400 });
    }
    if (file.size <= 0) {
      return NextResponse.json({ error: "The image file is empty." }, { status: 400 });
    }
    if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
      return NextResponse.json({ error: "Images must be 4.5 MB or smaller." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const resolved = resolveUploadImage({ type: file.type, name: file.name }, buffer);
    if (!resolved) {
      return NextResponse.json(
        { error: `Use a ${PRODUCT_IMAGE_FORMAT_HINT.split(" · ")[0]} image.` },
        { status: 400 },
      );
    }

    const filename = `${randomUUID()}.${resolved.ext}`;
    const url = await writeUploadFile(filename, buffer);
    return NextResponse.json({ url, mime: resolved.mime });
  } catch (error) {
    return errorResponse(error);
  }
}
