import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/http";
import { adminUserSchema } from "@/lib/admin-schemas";
import { deleteAdminUser, listAdminUsers, requireAdmin, saveAdminUser } from "@/lib/platform";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin("users.manage");
    const users = await listAdminUsers();
    return NextResponse.json({ users });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdmin("users.manage");
    const parsed = adminUserSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    const user = await saveAdminUser({
      ...parsed.data,
      actorRole: session.user.role,
      actorId: session.user.id,
    });
    return NextResponse.json({ user });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireAdmin("users.manage");
    const id = new URL(request.url).searchParams.get("id")?.trim();
    const parsed = z.string().min(1).safeParse(id);
    if (!parsed.success) {
      return NextResponse.json({ error: "User id is required." }, { status: 400 });
    }
    const result = await deleteAdminUser({
      id: parsed.data,
      actorRole: session.user.role,
      actorId: session.user.id,
    });
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
