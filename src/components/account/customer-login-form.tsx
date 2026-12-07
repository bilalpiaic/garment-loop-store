"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Step = "email" | "proof" | "enroll" | "verify";

type StartResponse = {
  error?: string;
  ok?: boolean;
  status?: "enroll" | "verify" | "proof_required";
  challengeId?: string;
  secret?: string;
  otpauthUrl?: string;
  backupCodes?: string[];
  message?: string;
};

export function CustomerLoginForm({ siteName = "GarmentLoop" }: { siteName?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/account";
  const brand = siteName.trim() || "GarmentLoop";
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [orderNumber, setOrderNumber] = useState(params.get("order") ?? "");
  const [accessToken, setAccessToken] = useState(params.get("t") ?? "");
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

  async function startAuth(withProof: boolean) {
    setPending(true);
    try {
      const body: Record<string, string> = { email };
      if (withProof) {
        if (orderNumber.trim()) body.orderNumber = orderNumber.trim();
        if (accessToken.trim()) body.accessToken = accessToken.trim();
      }
      const response = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json()) as StartResponse;
      if (!response.ok) {
        toast.error(data.error ?? "Could not start sign-in.");
        return;
      }
      setChallengeId(data.challengeId ?? null);
      setCode("");
      if (data.status === "proof_required") {
        setProofMessage(
          data.message ??
            "Enter your order number and access token from the confirmation page or email.",
        );
        setStep("proof");
        toast.message("Order confirmation required to set up this account.");
        return;
      }
      if (data.status === "enroll") {
        setSecret(data.secret ?? null);
        setOtpauthUrl(data.otpauthUrl ?? null);
        setBackupCodes(data.backupCodes ?? []);
        setStep("enroll");
        toast.message(`Add ${brand} to your authenticator app, then confirm with a code.`);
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
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        toast.error(data.error ?? "That code did not work.");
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

  return (
    <div className="space-y-5">
      {step === "email" ? (
        <>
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
            onClick={() => startAuth(Boolean(orderNumber.trim() && accessToken.trim()))}
          >
            {pending ? "Please wait…" : "Continue"}
          </Button>
        </>
      ) : null}

      {step === "proof" ? (
        <>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {proofMessage ??
              "This email already has an order. Confirm with the order number and access token from your confirmation link."}
          </p>
          <div className="space-y-2">
            <Label htmlFor="order-number">Order number</Label>
            <Input
              id="order-number"
              value={orderNumber}
              onChange={(event) => setOrderNumber(event.target.value)}
              className="h-11"
              placeholder="GL-0001"
              autoComplete="off"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="access-token">Access token</Label>
            <Input
              id="access-token"
              value={accessToken}
              onChange={(event) => setAccessToken(event.target.value)}
              className="h-11 font-mono text-xs sm:text-sm"
              placeholder="From ?t= on your order link"
              autoComplete="off"
            />
          </div>
          <Button
            type="button"
            className="h-11 w-full"
            disabled={pending || !orderNumber.trim() || !accessToken.trim()}
            onClick={() => startAuth(true)}
          >
            {pending ? "Checking…" : "Continue to authenticator setup"}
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
