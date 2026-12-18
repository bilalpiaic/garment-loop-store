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
  regenerateAdminMfaSetup,
} from "@/lib/platform";
import { clientKeyFromRequest, rateLimit } from "@/lib/rate-limit";
import { assertTrustedMutationOrigin } from "@/lib/trusted-origin";

function rejectBadOrigin(request: Request) {
  const check = assertTrustedMutationOrigin(request);
  if (check.ok) return null;
  return NextResponse.json({ error: check.error }, { status: check.status });
}

/** Accept "123 456" from authenticator UIs; store as 6 digits. */
const totpCodeSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/\s+/g, ""))
  .pipe(z.string().regex(/^\d{6}$/, "Enter the 6-digit authenticator code."));

const emailSchema = z.object({
  email: z.string().trim().email("Enter a valid email."),
});

const customerVerifySchema = z.object({
  email: z.string().trim().email("Enter a valid email."),
  code: z
    .string()
    .trim()
    .min(6, "Enter the 6-digit email or authenticator code (or a backup code)."),
  challengeId: z.string().trim().optional(),
});

const adminLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1, "Enter your password."),
});

const adminMfaSchema = z.object({
  code: totpCodeSchema,
  challengeId: z.string().trim().optional(),
});

function tooMany(retryAfterSec: number) {
  return NextResponse.json(
    { error: "Too many attempts. Try again shortly." },
    { status: 429, headers: { "Retry-After": String(retryAfterSec) } },
  );
}

/** Customer login step 1: enroll (new) or prompt authenticator verify. */
export async function handleOtpRequest(request: Request) {
  try {
    const badOrigin = rejectBadOrigin(request);
    if (badOrigin) return badOrigin;
    const limited = await rateLimit({
      key: clientKeyFromRequest(request, "customer-auth-start"),
      limit: 12,
      windowMs: 60 * 60 * 1000,
    });
    if (!limited.ok) return tooMany(limited.retryAfterSec);

    const parsed = emailSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    // Per-email cap so a leaked order number / inbox guess cannot spam ownership OTPs.
    const emailKey = `customer-auth-start:email:${parsed.data.email.trim().toLowerCase()}`;
    const emailLimited = await rateLimit({
      key: emailKey,
      limit: 5,
      windowMs: 60 * 60 * 1000,
    });
    if (!emailLimited.ok) return tooMany(emailLimited.retryAfterSec);

    const result = await startCustomerAuth(parsed.data.email);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}

/** Customer login step 2: confirm authenticator / backup code. */
export async function handleOtpVerify(request: Request) {
  try {
    const badOrigin = rejectBadOrigin(request);
    if (badOrigin) return badOrigin;
    const limited = await rateLimit({
      key: clientKeyFromRequest(request, "customer-auth-verify"),
      limit: 40,
      windowMs: 60 * 60 * 1000,
    });
    if (!limited.ok) return tooMany(limited.retryAfterSec);

    const parsed = customerVerifySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    const result = await verifyCustomerAuth(
      parsed.data.email,
      parsed.data.code,
      parsed.data.challengeId,
    );
    return NextResponse.json(result);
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
    const badOrigin = rejectBadOrigin(request);
    if (badOrigin) return badOrigin;
    const limited = await rateLimit({
      key: clientKeyFromRequest(request, "admin-login"),
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!limited.ok) return tooMany(limited.retryAfterSec);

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
    const badOrigin = rejectBadOrigin(request);
    if (badOrigin) return badOrigin;
    const limited = await rateLimit({
      key: clientKeyFromRequest(request, "admin-mfa-verify"),
      limit: 20,
      windowMs: 15 * 60 * 1000,
    });
    if (!limited.ok) return tooMany(limited.retryAfterSec);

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
    const badOrigin = rejectBadOrigin(request);
    if (badOrigin) return badOrigin;
    const limited = await rateLimit({
      key: clientKeyFromRequest(request, "admin-mfa-setup"),
      limit: 20,
      windowMs: 15 * 60 * 1000,
    });
    if (!limited.ok) return tooMany(limited.retryAfterSec);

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

/** Replace the pending enroll secret (owner mistyped / old authenticator entry). */
export async function handleAdminMfaSetupRegenerate(request: Request) {
  try {
    const badOrigin = rejectBadOrigin(request);
    if (badOrigin) return badOrigin;
    const limited = await rateLimit({
      key: clientKeyFromRequest(request, "admin-mfa-setup-regen"),
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!limited.ok) return tooMany(limited.retryAfterSec);

    const body = (await request.json().catch(() => ({}))) as { challengeId?: string };
    const result = await regenerateAdminMfaSetup(body.challengeId?.trim());
    return NextResponse.json({ purpose: "setup" as const, ...result });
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
