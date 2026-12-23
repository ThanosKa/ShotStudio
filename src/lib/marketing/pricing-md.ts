import type { CreditPackageId } from "@/lib/packages";
import {
  LANGUAGE_NAMES,
  PACKS,
  SET_SIZE,
  STYLE_PRESET_NAMES,
  capitalized,
  deviceSizes,
  numberWord,
  orList,
} from "@/lib/product-facts";

const PACK_FEATURES: Record<CreditPackageId, string> = {
  starter: `All ${STYLE_PRESET_NAMES.length} style presets, AI-written headline.`,
  growth:
    "Same as Starter. Best per-set value if you A/B test copy or hero angles.",
  studio:
    "Same as Growth. Lowest per-set price — built for indie portfolios and small studios shipping a few apps a year.",
};

function packSections(): string {
  return PACKS.map((p) =>
    [
      `## ${p.name}${p.featured ? " (most chosen)" : ""}`,
      `- Price: ${p.price} USD (one-time)`,
      `- Includes: ${p.credits} generation sets (${p.images} images)`,
      `- Features: ${PACK_FEATURES[p.id]}`,
    ].join("\n"),
  ).join("\n\n");
}

export function renderPricingMd(): string {
  return `# Pricing — ShotStudio

ShotStudio sells **one-time credit packs**. There is no subscription. 1 credit = 1 generation set = ${SET_SIZE} polished App Store images at ${deviceSizes()} (a brand image made from the app icon, plus one per source screen the user uploads). With the Split iPhone template (iPhone only), the first two images are instead one iPhone split across both.

${packSections()}

## What every plan includes
- PNG output in portrait: ${deviceSizes({ iphone: `one of Apple's accepted 6.9" sizes` })}, chosen per set. Taglines in ${orList(LANGUAGE_NAMES)}.
- ${capitalized(numberWord(STYLE_PRESET_NAMES.length))} personality presets: ${STYLE_PRESET_NAMES.join(", ")} (typography and headline voice).
- One palette (background, ink, accent) taken from your app icon and shared by all ${numberWord(SET_SIZE)} images.
- AI-written headline from your pitch and audience.
- All ${numberWord(SET_SIZE)} PNGs download together as one ZIP.
- Credits never expire.

## Notes
- VAT / sales tax is calculated at checkout via Stripe Tax.
- Coupon codes (including 100%-off partnership codes) apply on the Stripe Checkout page.
- All sales are final. Credits are refunded automatically only when image generation fails after our retry/fallback path is exhausted.

## Buy
Public pricing page: https://shotstudio.dev/pricing
`;
}
