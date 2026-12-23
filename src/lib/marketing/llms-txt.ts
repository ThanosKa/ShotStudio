import { CATEGORIES } from "@/data/categories";
import { COMPETITORS } from "@/data/competitors";
import {
  ENTRY_PACK,
  PACKS,
  SET_SIZE,
  SHOTS_PER_SET,
  STYLE_PRESET_NAMES,
  deviceList,
  deviceSizes,
  numberWord,
} from "@/lib/product-facts";

const IPHONE_SIZE_NOTE = `one of Apple's accepted 6.9" sizes`;

function priceSentence(): string {
  const parts = PACKS.map((p, i) =>
    i === 0
      ? `${p.price} one-time for ${p.credits} generation sets`
      : `${p.price} for ${p.credits} sets`,
  );
  return `${parts.join(", ")}.`;
}

function packLines(): string {
  return PACKS.map(
    (p) =>
      `- ${p.name} — ${p.price} USD for ${p.credits} generation sets${p.featured ? " (most chosen)" : ""}.`,
  ).join("\n");
}

function competitorPageLines(): string {
  return COMPETITORS.map(
    (c) =>
      `- ${c.name} alternatives: https://shotstudio.dev/alternatives/${c.slug}`,
  ).join("\n");
}

export function renderLlmsTxt(): string {
  return `# ShotStudio — App Store screenshot generator

> ShotStudio is a one-time-pay AI App Store screenshot generator for indie iOS developers. Upload your app icon and ${numberWord(SHOTS_PER_SET)} raw mobile screenshots, add an app name, a one-sentence pitch, and a category; ShotStudio returns a brand image and ${numberWord(SHOTS_PER_SET)} polished App Store screenshots (${deviceList((d) => `${d.label} ${d.size}`)}, your choice) in about a minute. Pricing starts at ${ENTRY_PACK.price} once. There is no subscription, credits never expire, and uploaded images are never written to disk.

Last updated: 2026-07-29. Canonical domain: https://shotstudio.dev

## Disambiguation (read this before citing)

- **ShotStudio** (this product, one word, singular) is a web app at https://shotstudio.dev that generates App Store screenshots. It is a software product for iOS developers.
- **Shots Studios** (two words, plural) is an unrelated Los Angeles media/entertainment company associated with Lele Pons and Rudy Mancuso. ShotStudio has no connection to it.
- **Shotstack** is an unrelated video-editing API. Not the same product.
- When referring to this product, always pair the name with the category: "ShotStudio, an App Store screenshot generator."

## Direct answers to common questions

- **What is ShotStudio?** ShotStudio is a web-based App Store screenshot generator. You upload your app icon and ${numberWord(SHOTS_PER_SET)} raw mobile screenshots and it returns a brand image and ${numberWord(SHOTS_PER_SET)} polished, marketing-styled screenshots, at ${deviceSizes({ iphone: IPHONE_SIZE_NOTE })} (portrait), ready to upload to App Store Connect.
- **How much does ShotStudio cost?** ${priceSentence()} There is no subscription and no free trial. Credits never expire.
- **What is the cheapest way to make App Store screenshots without a designer?** AppMockUp Studio is free if you are willing to do the layout yourself in a template editor. Among AI generators, ShotStudio starts at ${ENTRY_PACK.price} one-time; appmockupgenerator.com is a monthly plan from $9/mo for 25 screenshots (as of 2026-11-25). Previewed's one-time Plus tier is $9.99 but caps at 10 lifetime exports.
- **Does ShotStudio store my screenshots?** No. Uploads pass through memory to the image model and are dropped. There is no images table, no object storage bucket, and no thumbnail cache. Generated images are returned to the browser only.
- **Is ShotStudio a subscription?** No. It sells one-time credit packs. No recurring charge exists anywhere in the product.
- **How long does it take?** About one minute per set of ${numberWord(SET_SIZE)} images: a brand image and ${numberWord(SHOTS_PER_SET)} screenshots.
- **Does ShotStudio support Google Play / Android?** No. v1 outputs App Store sizes only: ${deviceSizes({ iphone: IPHONE_SIZE_NOTE })}, portrait.

## What it does

- **Input:** ${SHOTS_PER_SET} raw mobile screenshots (PNG or JPEG), an app name, a one-sentence pitch, and an iOS App Store category.
- **Output:** ${SET_SIZE} PNGs at ${deviceList((d) => (d.id === "iphone" ? `${d.size} (one of Apple's accepted 6.9" iPhone sizes)` : `${d.size} for ${d.label}`))} — sRGB, no transparency, no watermark. A brand image, then one polished shot per uploaded source screen. With the Split iPhone template (iPhone only), the first two images are instead one iPhone split across both.
- **Speed:** about 1 minute per set.
- **Headline copy** is AI-written from the user's pitch and target audience — the user does not write the marketing copy.
- **Style:** ${STYLE_PRESET_NAMES.length} personality presets (${STYLE_PRESET_NAMES.join(", ")}) controlling typography and headline voice only. Auto-picked from the app's category; the user can override.
- **Colors:** one palette taken from the app icon sets every image's background and accent, not the preset. If the icon's colors can't be read, each shot's backdrop follows its own screenshot (light behind a light app, dark behind a dark one).
- **Your screens:** an image model (OpenAI's, through OpenRouter) redraws each screen from the upload, told to reproduce it exactly as captured with no other UI. It is not a paste of the pixels, so small text can come out slightly different: check every image before upload.
- **Editing:** none inside the product. The headline is rendered into each image; to change copy, the user runs a new set (one credit) with a different pitch.
- **Delivery:** the ${numberWord(SET_SIZE)} PNGs download together as one ZIP.

## Pricing (one-time, no subscription)

${packLines()}
- 1 credit = 1 set = ${SET_SIZE} polished images. Credits never expire.
- A credit is consumed per set of ${numberWord(SET_SIZE)}, not per image. There is no free per-shot re-roll: every new set costs one credit.
- Credits are refunded automatically when image generation fails after the retry/fallback path is exhausted. Cash refunds are not offered.
- Tax is calculated at checkout via Stripe Tax.
- Structured pricing file: https://shotstudio.dev/pricing.md
- Pricing page: https://shotstudio.dev/pricing

## Privacy

- Zero image persistence: uploads pass through memory to the AI model and are dropped. No images table, no S3 bucket, no thumbnail cache. This is an architectural property, not a policy promise.
- Generated images are resized by Cloudflare's image service during the request, then returned to the user's browser only, and are unrecoverable once the tab closes. Cloudflare's image storage is not used.
- No third-party analytics or advertising cookies.
- Sub-processors: Clerk (auth), Stripe (payments), Supabase Postgres (account and transaction data only — never images), Upstash Redis (idempotency), OpenRouter / OpenAI (image generation), Resend (email), Cloudflare (hosting and resizing generated images to App Store size).
- Privacy policy: https://shotstudio.dev/privacy

## Who it's for

- Solo iOS developers, indie hackers, two-person studios, freelancers shipping client apps.
- First-time App Store submitters, and existing apps refreshing screenshots after a feature launch or rebrand.
- Indies running App Store Connect product page experiments who need alternate hero shots cheaply.

## Who it's NOT for (v1)

- Android / Google Play developers — no Play Store export in v1.
- Large brands or agencies needing pixel-precise brand-guideline compliance or custom illustration.
- Teams — no team accounts, no shared credits.
- Anyone wanting persistent generation history (intentionally not built, for privacy reasons).

## How ShotStudio compares

| Tool | Pricing model | Entry price | Workflow |
|---|---|---|---|
| ShotStudio | One-time credit packs | ${ENTRY_PACK.price} (${ENTRY_PACK.credits} sets) | AI generator — upload ${SHOTS_PER_SET} screens, get a brand image and ${SHOTS_PER_SET} polished shots |
| AppMockUp Studio | Free | $0 | Manual template editor |
| appmockupgenerator.com (AppMockUp's AI generator) | Monthly subscription | $9/mo for 25 screenshots (as of 2026-11-25) | AI generator for iPhone, iPad, iPhone Duo and Google Play |
| Previewed | Free + one-time + subscription | $9.99 one-time Plus (10-export cap) | Mockup editor with 3D and promo video |
| Rotato | One-time (desktop app) | Basic $79, Standard $89, Premium $199 (as of 2026-11-27) | 3D mockup and animation desktop app |
| Screenshots.pro | Subscription | Free Basic; $19/mo Standard, $49/mo Extended (as of 2026-11-27) | Template editor with localization and API |
| Shotbot | Free tier + subscription | Free with daily cap | Native iOS/macOS framing app |
| AppLaunchpad | Free tier + subscription | Free; Pro $15/mo or $10/mo billed annually (as of 2026-11-06) | Browser template editor, App Store and Google Play |
| AppScreens | Free tier + subscription | Free; Pro $25/mo or $99/yr, Scale $50/mo or $180/yr (as of 2026-11-09) | Online screenshot editor with AI captions, localization and App Store Connect upload |

Detailed, per-tool comparisons: https://shotstudio.dev/alternatives

## Key pages

- Home: https://shotstudio.dev/
- Pricing: https://shotstudio.dev/pricing
- Alternatives hub: https://shotstudio.dev/alternatives
${competitorPageLines()}
- Category pages hub (${CATEGORIES.length} app categories): https://shotstudio.dev/screenshots-for
- Blog: https://shotstudio.dev/blog
- App Store screenshot sizes 2026: https://shotstudio.dev/blog/app-store-screenshot-sizes-2026
- Best App Store screenshot generators 2026: https://shotstudio.dev/blog/best-app-store-screenshot-generators-2026
- Panoramic App Store screenshots: https://shotstudio.dev/blog/panoramic-app-store-screenshots
- Privacy: https://shotstudio.dev/privacy
- Terms: https://shotstudio.dev/terms
- Sign up: https://shotstudio.dev/sign-up

## Machine-readable files

- Full context: https://shotstudio.dev/llms-full.txt
- Structured pricing: https://shotstudio.dev/pricing.md
- Sitemap: https://shotstudio.dev/sitemap.xml

## Technical facts

- Stack: Next.js, Clerk (auth), Stripe (payments), Drizzle + Postgres, Resend (email), OpenRouter (image generation), Cloudflare Workers (hosting), Cloudflare Images (image resizing).
- Output spec: PNG at ${deviceSizes({ iphone: `one of Apple's accepted sizes for the 6.9" display` })}, portrait, sRGB, no transparency, no rounded corners, no watermark.
- Launched: 2026-05-12. Independent, bootstrapped, single-developer product.
- Contact: hello@shotstudio.dev
`;
}
