/** Card demo is a sandbox payment path — never allow it in production unless explicitly opted in. */
export function cardDemoAllowed() {
  // Server-only flag. Do not honor NEXT_PUBLIC_* — that would ship the override to browsers.
  const flag = process.env.ALLOW_CARD_DEMO;
  if (flag === "1" || flag === "true") {
    return true;
  }
  return process.env.NODE_ENV !== "production";
}

export function rejectCardDemoIfDisallowed(paymentMethod: string): string | null {
  if (paymentMethod === "card_demo" && !cardDemoAllowed()) {
    return "Card demo checkout is disabled in production.";
  }
  return null;
}
