import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http";
import { adminAddressSchema } from "@/lib/admin-schemas";
import { deleteAddress, requireAdmin, saveAddress } from "@/lib/platform";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await requireAdmin("customers.manage");
    const parsed = adminAddressSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    const address = await saveAddress({
      ...parsed.data,
      isDefault: parsed.data.isDefault ?? false,
    });
    return NextResponse.json({ address });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireAdmin("customers.manage");
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id." }, { status: 400 });
    await deleteAddress(id, session.user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
