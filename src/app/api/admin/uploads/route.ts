import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http";
import { requireAdmin } from "@/lib/platform";
import {
  MAX_PRODUCT_IMAGE_BYTES,
  PRODUCT_IMAGE_FORMAT_HINT,
  resolveUploadImage,
} from "@/lib/product-images";
import { can } from "@/lib/roles";
import { writeUploadFile } from "@/lib/upload-storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await requireAdmin();
    const role = session.user.role;
    if (
      !can(role, "products.manage") &&
      !can(role, "categories.manage") &&
      !can(role, "collections.manage")
    ) {
      return NextResponse.json({ error: "You do not have access to this action." }, { status: 403 });
    }

    const form = await request.formData();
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
