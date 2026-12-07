import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http";
import { productSchema } from "@/lib/admin-schemas";
import {
  deleteProduct,
  hardDeleteProduct,
  requireAdmin,
  saveProduct,
} from "@/lib/platform";

export const dynamic = "force-dynamic";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdmin("products.manage");
    const { id } = await context.params;
    const parsed = productSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    const product = await saveProduct({ ...parsed.data, id }, session.user.id);
    return NextResponse.json({ product });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdmin("products.manage");
    const { id } = await context.params;
    const hardParam = new URL(request.url).searchParams.get("hard");
    const hard = hardParam === "1" || hardParam === "true";
    if (hard) {
      const result = await hardDeleteProduct({
        id,
        actorRole: session.user.role,
        actorId: session.user.id,
      });
      return NextResponse.json({ ok: true, hard: true, ...result });
    }
    await deleteProduct(id, session.user.id);
    return NextResponse.json({ ok: true, hard: false });
  } catch (error) {
    return errorResponse(error);
  }
}
