import { DEVICE_IDS, DEVICES, type DeviceId } from "@/lib/generation/devices";
import { LANGUAGE_IDS, LANGUAGES } from "@/lib/generation/languages";
import { STYLE_PRESET_IDS, STYLE_PRESETS } from "@/lib/generation/presets";
import { SET_SIZE } from "@/lib/generation/shot-roles";
import {
  CREDIT_PACKAGE_IDS,
  CREDIT_PACKAGE_LIST,
  CREDIT_PACKAGES,
  formatPriceUSD,
  type CreditPackage,
} from "@/lib/packages";

export { SET_SIZE };

export const SHOTS_PER_SET = SET_SIZE - 1;

export function deviceSize(id: DeviceId): string {
  return `${DEVICES[id].width}×${DEVICES[id].height}`;
}

export type DeviceFacts = { id: DeviceId; label: string; size: string };

export const DEVICE_FACTS: DeviceFacts[] = DEVICE_IDS.map((id) => ({
  id,
  label: DEVICES[id].label,
  size: deviceSize(id),
}));

export const DEVICE_NAMES = DEVICE_FACTS.map((device) => device.label);

export function deviceList(format: (device: DeviceFacts) => string): string {
  return orList(DEVICE_FACTS.map(format));
}

export function deviceSizes(
  notes: Partial<Record<DeviceId, string>> = {},
): string {
  return deviceList((device) => {
    const note = notes[device.id];
    return `${device.size} for ${device.label}${note ? ` (${note})` : ""}`;
  });
}

export const LANGUAGE_NAMES = LANGUAGE_IDS.map((id) => LANGUAGES[id].label);

export const STYLE_PRESET_NAMES = STYLE_PRESET_IDS.map(
  (id) => STYLE_PRESETS[id].label,
);

export type PackFacts = Pick<
  CreditPackage,
  "id" | "name" | "credits" | "priceCents" | "featured"
> & {
  price: string;
  images: number;
  pricePerSet: string;
};

function pricePerSet(pack: CreditPackage): string {
  const cents = pack.priceCents / pack.credits;
  return Number.isInteger(cents)
    ? formatPriceUSD(cents)
    : `~${formatPriceUSD(Math.round(cents))}`;
}

function packFacts(pack: CreditPackage): PackFacts {
  return {
    id: pack.id,
    name: pack.name,
    credits: pack.credits,
    priceCents: pack.priceCents,
    featured: pack.featured,
    price: formatPriceUSD(pack.priceCents),
    images: pack.credits * SET_SIZE,
    pricePerSet: pricePerSet(pack),
  };
}

export const PACKS: PackFacts[] = CREDIT_PACKAGE_LIST.map(packFacts);

export const ENTRY_PACK: PackFacts = packFacts(
  CREDIT_PACKAGES[CREDIT_PACKAGE_IDS[0]],
);

const NUMBER_WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
];

export function numberWord(n: number): string {
  return NUMBER_WORDS[n] ?? String(n);
}

export function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function orList(items: string[]): string {
  const last = items.at(-1);
  if (items.length < 2 || last === undefined) return items.join("");
  return `${items.slice(0, -1).join(", ")} or ${last}`;
}

export function serialOrList(items: string[]): string {
  const last = items.at(-1);
  if (items.length < 2 || last === undefined) return items.join("");
  return `${items.slice(0, -1).join(", ")}, or ${last}`;
}
