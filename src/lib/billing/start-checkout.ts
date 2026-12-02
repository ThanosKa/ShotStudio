import type { CreditPackageId } from "@/lib/packages";
import { parseApiError } from "@/lib/http";

const CHECKOUT_FAILED = "Couldn't start checkout. Please try again.";

export async function startCheckout(
  packageId: CreditPackageId,
): Promise<{ error: string } | null> {
  try {
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ packageId }),
    });
    const data: unknown = await res.json().catch(() => null);
    if (
      !res.ok ||
      !data ||
      typeof data !== "object" ||
      !("checkoutUrl" in data) ||
      typeof data.checkoutUrl !== "string"
    ) {
      return { error: parseApiError({ data, fallback: CHECKOUT_FAILED }) };
    }
    window.location.assign(data.checkoutUrl);
    return null;
  } catch {
    return { error: CHECKOUT_FAILED };
  }
}
