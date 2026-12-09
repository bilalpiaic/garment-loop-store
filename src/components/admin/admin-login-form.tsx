"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Step = "choose" | "password" | "mfa" | "setup";

const ERROR_COPY: Record<string, string> = {
  google_not_configured:
    "Google sign-in is not configured yet. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.",
  google_denied: "Google sign-in was cancelled.",
  google_invalid_response: "Google returned an incomplete response. Try again.",
  google_state_mismatch: "Google sign-in expired. Start again.",
  // Legacy query param from older tips — same generic copy (no account enumeration).
  google_no_staff_account: "Google sign-in failed. Try again.",
  google_sign_in_failed: "Google sign-in failed. Try again.",
  too_many_attempts: "Too many attempts. Try again shortly.",
};

type Props = {
  googleConfigured: boolean;
  googleEnforced: boolean;
};

function formatSecretForDisplay(raw: string) {
  const compact = raw.replace(/\s+/g, "").toUpperCase();
  return compact.match(/.{1,4}/g)?.join(" ") ?? compact;
}

export function AdminLoginForm({ googleConfigured, googleEnforced }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, setPending] = useState(false);
  const [step, setStep] = useState<Step>("choose");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [otpauthUrl, setOtpauthUrl] = useState<string | null>(null);
  const [setupEmail, setSetupEmail] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [resuming, setResuming] = useState(true);

  useEffect(() => {
    const error = searchParams.get("error");
    if (error) {
      toast.error(ERROR_COPY[error] ?? "Could not sign in.");
    }
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    async function resume() {
      const requested = searchParams.get("step");
      try {
        if (requested === "mfa" || requested === "setup") {
          const response = await fetch("/api/admin/mfa/pending", { cache: "no-store" });
          const data = (await response.json()) as {
            purpose?: "setup" | "verify" | null;
            challengeId?: string;
            secret?: string;
            otpauthUrl?: string;
            email?: string;
            error?: string;
          };
          if (cancelled) return;
          if (!response.ok) {
            toast.error(data.error ?? "MFA challenge expired. Sign in again.");
            setStep(googleEnforced ? "choose" : "password");
            return;
          }
          if (data.purpose === "setup" && data.challengeId) {
            setChallengeId(data.challengeId);
            setSecret(data.secret ?? null);
            setOtpauthUrl(data.otpauthUrl ?? null);
            setSetupEmail(data.email ?? null);
            setStep("setup");
            toast.message("Enroll authenticator MFA to continue.");
            return;
          }
          if (data.purpose === "verify" && data.challengeId) {
            setChallengeId(data.challengeId);
            setStep("mfa");
            toast.message("Enter your authenticator code.");
            return;
          }
          toast.error("MFA challenge expired. Sign in again.");
          setStep(googleEnforced ? "choose" : "password");
          return;
        }
        setStep(googleEnforced || googleConfigured ? "choose" : "password");
      } finally {
        if (!cancelled) setResuming(false);
      }
    }
    void resume();
    return () => {
      cancelled = true;
    };
  }, [searchParams, googleConfigured, googleEnforced]);

  useEffect(() => {
    let cancelled = false;
    async function buildQr() {
      if (!otpauthUrl) {
        setQrDataUrl(null);
        return;
      }
      try {
        const QRCode = (await import("qrcode")).default;
        const url = await QRCode.toDataURL(otpauthUrl, {
          margin: 1,
          width: 220,
          errorCorrectionLevel: "M",
          color: { dark: "#1c1917", light: "#ffffff" },
        });
        if (!cancelled) setQrDataUrl(url);
      } catch {
        if (!cancelled) setQrDataUrl(null);
      }
    }
    void buildQr();
    return () => {
      cancelled = true;
    };
  }, [otpauthUrl]);

  async function onPassword(formData: FormData) {
    setPending(true);
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(formData.get("email") ?? ""),
          password: String(formData.get("password") ?? ""),
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        ok?: boolean;
        mfaRequired?: boolean;
        mfaSetupRequired?: boolean;
        challengeId?: string;
        secret?: string;
        otpauthUrl?: string;
        email?: string;
      };
      if (!response.ok) {
        toast.error(data.error ?? "Could not sign in.");
        return;
      }
      if (data.mfaRequired && data.challengeId) {
        setChallengeId(data.challengeId);
        setStep("mfa");
        toast.message("Enter your authenticator code.");
        return;
      }
      if (data.mfaSetupRequired && data.challengeId) {
        setChallengeId(data.challengeId);
        setSecret(data.secret ?? null);
        setOtpauthUrl(data.otpauthUrl ?? null);
        setSetupEmail(data.email ?? null);
        setStep("setup");
        toast.message("Enroll MFA to continue — required for owner/admin/staff.");
        return;
      }
      router.push("/admin");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function onMfa(formData: FormData) {
    setPending(true);
    try {
      const code = String(formData.get("code") ?? "");
      const response = await fetch("/api/admin/mfa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, challengeId }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        toast.error(data.error ?? "Invalid code.");
        return;
      }
      router.push("/admin");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function onSetup(formData: FormData) {
    setPending(true);
    try {
      const code = String(formData.get("code") ?? "");
      const response = await fetch("/api/admin/mfa/setup-complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, challengeId }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        toast.error(data.error ?? "Could not complete MFA setup.");
        return;
      }
      router.push("/admin");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function onRegenerateSecret() {
    setPending(true);
    try {
      const response = await fetch("/api/admin/mfa/regenerate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId }),
      });
      const data = (await response.json()) as {
        error?: string;
        challengeId?: string;
        secret?: string;
        otpauthUrl?: string;
        email?: string;
      };
      if (!response.ok) {
        toast.error(data.error ?? "Could not mint a new secret. Sign in with Google again.");
        return;
      }
      setChallengeId(data.challengeId ?? null);
      setSecret(data.secret ?? null);
      setOtpauthUrl(data.otpauthUrl ?? null);
      setSetupEmail(data.email ?? setupEmail);
      toast.message("New secret ready. Remove the old authenticator entry, then scan again.");
    } finally {
      setPending(false);
    }
  }

  if (resuming) {
    return <p className="text-sm text-muted-foreground">Checking sign-in…</p>;
  }

  if (step === "mfa") {
    return (
      <form action={onMfa} className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Google accepted. Enter the 6-digit code from your authenticator app.
        </p>
        <div className="space-y-2">
          <Label htmlFor="admin-mfa">Authenticator code</Label>
          <Input
            id="admin-mfa"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="123456"
            className="h-10"
            required
          />
        </div>
        <Button type="submit" className="h-11 w-full" disabled={pending}>
          {pending ? "Verifying…" : "Verify and continue"}
        </Button>
        <button
          type="button"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          onClick={() => setStep(googleEnforced ? "choose" : "password")}
        >
          Back
        </button>
      </form>
    );
  }

  if (step === "setup") {
    return (
      <form action={onSetup} className="space-y-4">
        <p className="text-sm text-muted-foreground">
          MFA is required for {setupEmail ?? "owner/admin/staff"}. Scan the QR (or enter the
          secret) in your authenticator, then confirm with the current 6-digit code.
        </p>
        {qrDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrDataUrl}
            alt="Authenticator QR code"
            width={220}
            height={220}
            className="mx-auto rounded-md border border-border bg-white p-2"
          />
        ) : null}
        {secret ? (
          <div className="space-y-1 text-sm">
            <p className="font-medium">Secret</p>
            <code className="block break-all rounded-md bg-muted px-3 py-2 text-xs tracking-wide">
              {formatSecretForDisplay(secret)}
            </code>
            <p className="text-xs text-muted-foreground">
              Spaces are optional when typing. Prefer the QR when your app supports it.
            </p>
          </div>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="admin-mfa-setup">Authenticator code</Label>
          <Input
            id="admin-mfa-setup"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="123456"
            className="h-10"
            required
          />
        </div>
        <Button type="submit" className="h-11 w-full" disabled={pending}>
          {pending ? "Enabling…" : "Enable MFA and sign in"}
        </Button>
        <button
          type="button"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          disabled={pending}
          onClick={() => void onRegenerateSecret()}
        >
          Generate a fresh secret
        </button>
      </form>
    );
  }

  if (step === "password" && !googleEnforced) {
    return (
      <form action={onPassword} className="space-y-4">
        {googleConfigured ? (
          <p className="text-sm text-muted-foreground">
            Password login is emergency-only. Prefer{" "}
            <a
              href="/api/admin/oauth/google/start"
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              Continue with Google
            </a>
            .
          </p>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="admin-email">Work email</Label>
          <Input
            id="admin-email"
            name="email"
            type="email"
            autoComplete="username"
            placeholder="owner@garmentloop.com"
            className="h-10"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="admin-password">Password</Label>
          <Input
            id="admin-password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Your admin password"
            className="h-10"
            required
          />
        </div>
        <Button type="submit" className="h-11 w-full" disabled={pending}>
          {pending ? "Signing in…" : "Sign in with password"}
        </Button>
        {googleConfigured ? (
          <button
            type="button"
            className="text-sm text-muted-foreground underline-offset-4 hover:underline"
            onClick={() => setStep("choose")}
          >
            Back to Google sign-in
          </button>
        ) : null}
      </form>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Owner, admin, and staff sign in with Google (Gmail), then a free authenticator app
        (2FA).
      </p>
      {googleConfigured ? (
        <a
          href="/api/admin/oauth/google/start"
          className="btn-lux btn-shimmer inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-2.5 text-sm font-medium text-primary-foreground"
        >
          Continue with Google
        </a>
      ) : (
        <div className="space-y-2 rounded-md border border-dashed border-champagne/40 bg-muted/40 px-3 py-3 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">Google sign-in not configured</p>
          <p>
            Set <code className="text-xs">GOOGLE_CLIENT_ID</code> and{" "}
            <code className="text-xs">GOOGLE_CLIENT_SECRET</code> on the server, then restart.
          </p>
        </div>
      )}
      {!googleEnforced ? (
        <button
          type="button"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          onClick={() => setStep("password")}
        >
          Use password (bootstrap / recovery)
        </button>
      ) : null}
    </div>
  );
}
