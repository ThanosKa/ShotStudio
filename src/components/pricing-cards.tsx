"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  CREDIT_PACKAGE_LIST,
  type CreditPackageId,
  formatPriceUSD,
  packBlurb,
} from "@/lib/packages";
import { startCheckout } from "@/lib/billing/start-checkout";
import { pluralize } from "@/lib/utils";

export function PricingCards() {
  const [busy, setBusy] = useState<CreditPackageId | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function buy(packageId: CreditPackageId) {
    setBusy(packageId);
    setError(null);
    const failure = await startCheckout(packageId);
    if (failure) {
      setError(failure.error);
      setBusy(null);
    }
  }

  return (
    <>
      <div className="grid gap-6 md:grid-cols-3">
        {CREDIT_PACKAGE_LIST.map((p) => (
          <Card key={p.id} className="flex h-full flex-col">
            <CardHeader>
              <CardTitle className="text-heading-sm">{p.name}</CardTitle>
              <CardDescription>{packBlurb(p)}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between gap-8 pb-6">
              <div>
                <div className="text-heading-lg font-semibold">
                  {formatPriceUSD(p.priceCents)}
                </div>
                <div className="mt-1 text-body-lg text-muted-foreground">
                  {p.credits} {pluralize({ n: p.credits, singular: "credit" })}
                </div>
              </div>
              <Button
                className="w-full"
                onClick={() => void buy(p.id)}
                disabled={busy !== null}
              >
                {busy !== null ? "Processing…" : "Buy"}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
      {error && (
        <p className="mt-4 text-center text-sm text-red-400" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
