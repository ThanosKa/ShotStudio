"use client";

import { Show } from "@clerk/nextjs";
import type { ComponentProps } from "react";

export function ClientShow(props: ComponentProps<typeof Show>) {
  return <Show {...props} />;
}
