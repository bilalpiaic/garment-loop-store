import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, withAdmin } from "@/lib/http";
import {
  startCustomerAuth,
  verifyCustomerAuth,
  logout,
  loginAdmin,
  verifyAdminMfa,
  completeAdminMfaSetup,
} from "@/lib/platform";

const emailSchema = z.object({
  email: z.string().trim().email("Enter a valid email."),
});

const customerVerifySchema = emailSchema.extend({
  code: z
    .string()
    .trim()
    .min(6, "Enter the 6-digit authenticator code or a backup code."),
  challengeId: z.string().trim().optional(),
});

const adminLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1, "Enter your password."),
});

const adminMfaSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit authenticator code."),
  challengeId: z.string().trim().optional(),
});

/** Customer login step 1: enroll (new) or prompt authenticator verify. */
export async function handleOtpRequest(request: Request) {
  try {
    const parsed = emailSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    const result = await startCustomerAuth(parsed.data.email);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}

/** Customer login step 2: confirm authenticator / backup code. */
export async function handleOtpVerify(request: Request) {
  try {
    const parsed = customerVerifySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    await verifyCustomerAuth(parsed.data.email, parsed.data.code, parsed.data.challengeId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function handleCustomerLogout() {
  try {
    await logout("customer");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function handleAdminLogin(request: Request) {
  try {
    const parsed = adminLoginSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    const result = await loginAdmin(parsed.data.email, parsed.data.password);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function handleAdminMfaVerify(request: Request) {
  try {
    const parsed = adminMfaSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    await verifyAdminMfa(parsed.data.code, parsed.data.challengeId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function handleAdminMfaSetupComplete(request: Request) {
  try {
    const parsed = adminMfaSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    await completeAdminMfaSetup(parsed.data.code, parsed.data.challengeId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function handleAdminLogout() {
  try {
    await logout("admin");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export { withAdmin };
