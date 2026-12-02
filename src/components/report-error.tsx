"use client";

import { captureException } from "@sentry/core";
import { useMountEffect } from "@/hooks/use-mount-effect";

const errorKeys = new WeakMap<Error, string>();
let nextErrorKey = 0;

function keyOf(error: Error): string {
  const known = errorKeys.get(error);
  if (known !== undefined) return known;
  nextErrorKey += 1;
  const key = String(nextErrorKey);
  errorKeys.set(error, key);
  return key;
}

function ReportOnce({ error }: { error: Error }) {
  useMountEffect(() => {
    console.error(error);
    if (!("digest" in error && error.digest)) captureException(error);
  });
  return null;
}

export function ReportError({ error }: { error: Error }) {
  return <ReportOnce key={keyOf(error)} error={error} />;
}
