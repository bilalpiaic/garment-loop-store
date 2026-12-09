"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Step = "email" | "email_proof" | "enroll" | "verify";

type StartResponse = {
  error?: string;
  ok?: boolean;
  status?: "enroll" | "verify" | "email_proof";
  challengeId?: string;
  secret?: string;
  otpauthUrl?: string;
  backupCodes?: string[];
  message?: string;
};

type VerifyResponse = {
  error?: string;
  ok?: boolean;
  status?: "signed_in" | "enroll";
  challengeId?: string;
  secret?: string;
  otpauthUrl?: string;
  backupCodes?: string[];
};

const GOOGLE_ERROR_COPY: Record<string, string> = {
  google_not_configured: "Google sign-in is not configured on the server yet.",
  google_denied: "Google sign-in was cancelled.",
  google_invalid_response: "Google returned an incomplete response. Try again.",
  google_state_mismatch: "Google sign-in expired. Start again.",
  google_account_blocked: "That Google account could not be linked. Contact support.",
  google_sign_in_failed: "Google sign-in failed. Try again.",
  too_many_attempts: "Too many attempts. Try again shortly.",
};

export function CustomerLoginForm({
  siteName = "GarmentLoop",
  googleConfigured = false,
}: {
  siteName?: string;
  googleConfigured?: boolean;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/account";
  const brand = siteName.trim() || "GarmentLoop";
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<Step>("email");
  const [pending, setPending] = useState(false);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [otpauthUrl, setOtpauthUrl] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [proofMessage, setProofMessage] = useState<string | null>(null);

  useEffect(() => {
    const error = params.get("error");
    if (!error) return;
    toast.error(GOOGLE_ERROR_COPY[error] ?? "Could not complete Google sign-in.");
  }, [params]);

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

  function applyEnrollPayload(data: {
    challengeId?: string;
    secret?: string;
    otpauthUrl?: string;
    backupCodes?: string[];
  }) {
    setChallengeId(data.challengeId ?? null);
    setSecret(data.secret ?? null);
    setOtpauthUrl(data.otpauthUrl ?? null);
    setBackupCodes(data.backupCodes ?? []);
    setCode("");
    setStep("enroll");
    toast.message(`Add ${brand} to your authenticator app, then confirm with a code.`);
  }

  async function startAuth() {
    setPending(true);
    try {
      const response = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json()) as StartResponse;
      if (!response.ok) {
        toast.error(data.error ?? "Could not start sign-in.");
        return;
      }
      setChallengeId(data.challengeId ?? null);
      setCode("");
      if (data.status === "email_proof") {
        setProofMessage(
          data.message ??
            "We emailed a one-time code to prove you own this inbox. An order number alone cannot unlock an account.",
        );
        setStep("email_proof");
        toast.message("Check your email for a one-time code.");
        return;
      }
      if (data.status === "enroll") {
        applyEnrollPayload(data);
        return;
      }
      setSecret(null);
      setOtpauthUrl(null);
      setBackupCodes([]);
      setQrDataUrl(null);
      setStep("verify");
      toast.message("Enter the 6-digit code from your authenticator app.");
    } finally {
      setPending(false);
    }
  }

  async function verify() {
    setPending(true);
    try {
      const response = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, challengeId }),
      });
      const data = (await response.json()) as VerifyResponse;
      if (!response.ok) {
        toast.error(data.error ?? "That code did not work.");
        return;
      }
      if (data.status === "enroll") {
        applyEnrollPayload(data);
        return;
      }
      router.push(next);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function copyBackupCodes() {
    if (!backupCodes.length) return;
    try {
      await navigator.clipboard.writeText(backupCodes.join("\n"));
      setCopied(true);
      toast.success("Backup codes copied.");
    } catch {
      toast.message("Select and copy the backup codes below.");
    }
  }

  function resetToEmail() {
    setStep("email");
    setCode("");
    setChallengeId(null);
    setSecret(null);
    setOtpauthUrl(null);
    setBackupCodes([]);
    setQrDataUrl(null);
    setCopied(false);
    setProofMessage(null);
  }

  const googleStartHref = `/api/auth/oauth/google/start?next=${encodeURIComponent(next)}`;

  return (
    <div className="space-y-5">
      {step === "email" ? (
        <>
          {googleConfigured ? (
            <>
              <a
                href={googleStartHref}
                className="inline-flex h-11 w-full items-center justify-center rounded-lg border border-border bg-background px-2.5 text-sm font-medium text-foreground transition hover:bg-muted/50"
              >
                Continue with Google
              </a>
              <p className="text-center text-xs uppercase tracking-[0.14em] text-muted-foreground">
                or
              </p>
            </>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="h-11"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
            />
          </div>
          <Button
            type="button"
            className="h-11 w-full"
            disabled={pending || !email.trim()}
            onClick={startAuth}
          >
            {pending ? "Please wait…" : "Continue with authenticator"}
          </Button>
        </>
      ) : null}

      {step === "email_proof" ? (
        <>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {proofMessage ??
              "We sent a one-time code to prove you own this inbox. Order numbers never unlock accounts."}
          </p>
          <p className="text-sm text-muted-foreground">
            Signing up as <span className="font-medium text-foreground">{email}</span>.
          </p>
          <div className="space-y-2">
            <Label htmlFor="email-proof-code">Email code</Label>
            <Input
              id="email-proof-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              className="h-11 tracking-[0.3em]"
              placeholder="000000"
            />
          </div>
          <Button
            type="button"
            className="h-11 w-full"
            disabled={pending || code.trim().length < 6}
            onClick={verify}
          >
            {pending ? "Checking…" : "Confirm email and continue"}
          </Button>
          <button
            type="button"
            className="w-full text-sm text-muted-foreground underline-offset-4 hover:underline"
            disabled={pending}
            onClick={startAuth}
          >
            Resend code
          </button>
          <button
            type="button"
            className="w-full text-sm text-muted-foreground underline-offset-4 hover:underline"
            onClick={resetToEmail}
          >
            Use a different email
          </button>
        </>
      ) : null}

      {step === "enroll" ? (
        <>
          <div className="space-y-3 rounded-md border border-border/70 bg-muted/30 p-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Scan this QR with Google Authenticator, Authy, or 1Password. On a phone, you can also
              enter the secret manually.
            </p>
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt="Authenticator QR code"
                className="mx-auto h-auto w-full max-w-[220px] rounded-md bg-white p-2"
              />
            ) : null}
            {secret ? (
              <div className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  Manual secret
                </p>
                <code className="block break-all rounded-md bg-background px-3 py-2 text-xs tracking-wide sm:text-sm">
                  {secret}
                </code>
              </div>
            ) : null}
            {backupCodes.length ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                    Backup codes
                  </p>
                  <button
                    type="button"
                    className="shrink-0 text-xs font-medium underline-offset-4 hover:underline"
                    onClick={copyBackupCodes}
                  >
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                <ul className="grid grid-cols-2 gap-1.5 font-mono text-[11px] sm:text-sm">
                  {backupCodes.map((item) => (
                    <li key={item} className="rounded bg-background px-1.5 py-1 text-center sm:px-2">
                      {item}
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-muted-foreground">
                  Save these somewhere safe. Each works once if you lose your authenticator.
                </p>
              </div>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="enroll-code">Authenticator code</Label>
            <Input
              id="enroll-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              className="h-11 tracking-[0.3em]"
              placeholder="000000"
            />
          </div>
          <Button
            type="button"
            className="h-11 w-full"
            disabled={pending || code.trim().length < 6}
            onClick={verify}
          >
            {pending ? "Enabling…" : "Enable and sign in"}
          </Button>
          <button
            type="button"
            className="w-full text-sm text-muted-foreground underline-offset-4 hover:underline"
            onClick={resetToEmail}
          >
            Use a different email
          </button>
        </>
      ) : null}

      {step === "verify" ? (
        <>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Signing in as <span className="font-medium text-foreground">{email}</span>. Open your
            authenticator app and enter the 6-digit code (or a backup code).
          </p>
          <div className="space-y-2">
            <Label htmlFor="verify-code">Authenticator code</Label>
            <Input
              id="verify-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              className="h-11 tracking-[0.3em]"
              placeholder="000000"
            />
          </div>
          <Button
            type="button"
            className="h-11 w-full"
            disabled={pending || code.trim().length < 6}
            onClick={verify}
          >
            {pending ? "Signing in…" : "Sign in"}
          </Button>
          <button
            type="button"
            className="w-full text-sm text-muted-foreground underline-offset-4 hover:underline"
            onClick={resetToEmail}
          >
            Use a different email
          </button>
        </>
      ) : null}

      <p className="pt-1 text-center text-xs text-muted-foreground">
        Prefer not to sign in?{" "}
        <a href="/checkout" className="font-medium text-foreground underline-offset-4 hover:underline">
          Continue as guest
        </a>
        .
      </p>
    </div>
  );
}
