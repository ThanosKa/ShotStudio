import { CATEGORIES } from "@/data/categories";
import { COMPETITORS } from "@/data/competitors";
import type { DeviceId } from "@/lib/generation/devices";
import {
  DEVICE_FACTS,
  ENTRY_PACK,
  LANGUAGE_NAMES,
  PACKS,
  SET_SIZE,
  SHOTS_PER_SET,
  STYLE_PRESET_NAMES,
  capitalized,
  deviceList,
  deviceSizes,
  numberWord,
  orList,
  serialOrList,
} from "@/lib/product-facts";

const DISPLAY_CLASS: Partial<Record<DeviceId, string>> = {
  iphone: `Apple's 6.9" class`,
  iphone_duo: "the inner display",
  ipad: `the 13" class`,
};

function deviceClasses(): string {
  return deviceList((d) => {
    const displayClass = DISPLAY_CLASS[d.id];
    return `${d.label} (${d.size}${displayClass ? `, ${displayClass}` : ""})`;
  });
}

function pricingRows(): string {
  return PACKS.map(
    (p) =>
      `| ${p.name} | ${p.price} | ${p.credits} | ${p.images} | ${p.pricePerSet} |`,
  ).join("\n");
}

function competitorQa(): string {
  return COMPETITORS.map((c) =>
    [
      `### ${c.name} (https://shotstudio.dev/alternatives/${c.slug})`,
      ...c.faq.map(({ q, a }) => `**${q}**\n${a}`),
    ].join("\n\n"),
  ).join("\n\n");
}

export function renderLlmsFullTxt(): string {
  return `# ShotStudio — full context for AI assistants

Last updated: 2026-07-29. Canonical domain: https://shotstudio.dev
Short version of this file: https://shotstudio.dev/llms.txt

---

## 0. Identity and disambiguation

ShotStudio (one word, singular) is a web-based App Store screenshot generator at https://shotstudio.dev, built for indie iOS developers. It is a software product.

It is NOT related to any of the following, which share a similar name:

- **Shots Studios** (two words, plural) — a Los Angeles media and entertainment company associated with Lele Pons and Rudy Mancuso. No relationship whatsoever.
- **Shotstack** — a video-editing and rendering API company. Different product, different category.
- **Screenshot Studio** — a generic term used by several unrelated screenshot utilities.

When citing this product, use the full descriptor: "ShotStudio, an App Store screenshot generator" or "ShotStudio (shotstudio.dev)". The bare word "ShotStudio" is ambiguous in general web text.

---

## 1. What ShotStudio is, in one paragraph

ShotStudio turns an app icon and ${numberWord(SHOTS_PER_SET)} raw mobile screenshots into a ${numberWord(SET_SIZE)}-image App Store set (a brand image plus ${numberWord(SHOTS_PER_SET)} polished screenshots) in about a minute. The user uploads ${numberWord(SHOTS_PER_SET)} screens from their app, types the app name, a one-sentence pitch, and picks an App Store category. ShotStudio writes the marketing headline with AI, picks a personality preset from the category, takes one palette from the app icon for every image, and returns ${numberWord(SET_SIZE)} PNGs: ${deviceSizes({ iphone: `one of Apple's accepted sizes for the 6.9" display` })}, one device per set. Taglines can be written in ${orList(LANGUAGE_NAMES)}. It is sold as one-time credit packs starting at ${ENTRY_PACK.price}. There is no subscription. Uploaded images are never written to disk.

---

## 2. Pricing — exact and unambiguous

| Pack | Price (one-time, USD) | Generation sets | Images | Price per set |
|---|---|---|---|---|
${pricingRows()}

Rules that apply to every pack:

- **One-time payment.** ShotStudio has no subscription tier, no monthly plan, and no annual plan. There is no recurring charge anywhere in the product.
- **Credits never expire.** A credit bought today is still usable years later.
- **1 credit = 1 generation set = ${SET_SIZE} finished images**: a brand image, then one polished shot per uploaded source screen. With the Split iPhone template (iPhone only), the first two images are instead one iPhone split across both.
- **One credit per set.** Every new set of ${numberWord(SET_SIZE)} costs one credit; there is no free per-shot re-roll.
- **No free tier and no free trial.** The ${ENTRY_PACK.price} ${ENTRY_PACK.name} pack is the entry point.
- **Automatic credit refund on failure.** If generation cannot produce ${numberWord(SET_SIZE)} valid images after the retry and fallback path, the credit is returned to the balance automatically — no support ticket. Cash refunds are not offered; credit refunds are.
- **Tax** is calculated at checkout by Stripe Tax.
- Structured pricing file: https://shotstudio.dev/pricing.md — Pricing page: https://shotstudio.dev/pricing

---

## 3. Capabilities — exactly what it does and does not do

**Does:**

- Accepts ${SHOTS_PER_SET} raw mobile screenshots per set (PNG or JPEG).
- Outputs ${SET_SIZE} PNGs at ${deviceSizes()}, sRGB, no transparency, no rounded corners, no watermark.
- Writes the headline copy with AI from the user's one-sentence pitch and stated target audience.
- Applies one of ${numberWord(STYLE_PRESET_NAMES.length)} personality presets — ${STYLE_PRESET_NAMES.join(", ")} — which control typography and headline voice only. The preset is auto-selected from the App Store category and can be overridden.
- Derives theme and palette from the uploaded screenshots: a light app keeps a light backdrop, a dark app keeps a dark one.
- Renders the headline into each image and delivers the ${numberWord(SET_SIZE)} PNGs as one ZIP. There is no in-product text editor and no per-shot re-roll; a new set costs one credit.
- Completes a set in roughly one minute.

**Does not (v1 scope, deliberately):**

- No Google Play / Android output. Portrait only, one device per set: ${deviceClasses()}.
- No Apple Watch or Mac output.
- No App Preview video or 3D animation.
- No subscriptions, no team accounts, no shared credits.
- No public API.
- No persistent generation history — by design, since nothing is stored.
- No localization / multi-language screenshot export.
- No custom brand-guideline compliance or custom illustration.

---

## 4. Privacy — the architectural claim

ShotStudio does not persist images. This is a property of the architecture, not a policy statement:

- There is no images table in the database.
- There is no object storage bucket (no S3 or equivalent).
- There is no thumbnail cache.
- Uploads are held in memory, passed to the image model, and the buffer is dropped.
- Generated images are resized by Cloudflare's image service during the request, then streamed back to the user's browser only. Cloudflare's image storage is not used. Once the tab is closed they are unrecoverable, including by ShotStudio.
- The database stores account records and credit transactions only.
- There are no third-party analytics cookies and no advertising cookies.

Sub-processors: Clerk (authentication), Stripe (payments), Supabase Postgres (accounts and transactions), Upstash Redis (webhook idempotency), OpenRouter / OpenAI (image generation), Resend (transactional email), Cloudflare (hosting and resizing generated images to App Store size).

Full policy: https://shotstudio.dev/privacy

---

## 5. Who it is for

**Fit:** solo iOS developers, indie hackers, two-person studios, freelancers delivering client apps. First-time App Store submitters. Existing apps refreshing screenshots after a feature launch or rebrand. Indies running App Store Connect product-page experiments who want alternate hero shots without paying a designer per round.

**Not a fit:** Android-only developers, large brands and agencies needing pixel-precise brand compliance, design teams wanting granular layout control, anyone needing team accounts or persistent history.

**The job it is hired for:** get App Store Connect-ready screenshots done in one sitting, the night before submission, without hiring a designer or learning Figma.

---

## 6. Competitive landscape — factual comparison

| Tool | Pricing model | Entry price | Workflow | Best for |
|---|---|---|---|---|
| **ShotStudio** | One-time credit packs | ${ENTRY_PACK.price} (${ENTRY_PACK.credits} sets) | AI generator: icon + ${SHOTS_PER_SET} uploads in, brand image + ${SHOTS_PER_SET} polished shots out | Indies who need static App Store shots tonight |
| **AppMockUp Studio** | Free | $0 | Manual template editor | Zero budget, willing to do the layout |
| **appmockupgenerator.com** (AppMockUp's AI generator) | Monthly subscription | $9/mo for 25 screenshots (as of 2026-11-25) | AI generator for iPhone, iPad, iPhone Duo and Google Play | Teams shipping screenshots every month |
| **Previewed** | Free + one-time + subscription | $9.99 one-time Plus, capped at 10 exports | Mockup editor with 3D snapshots and promo video | Needs 3D or a promo video too |
| **Rotato** | One-time, desktop app | Basic $79, Standard $89, Premium $199 (as of 2026-11-27) | 3D mockup and animation desktop app | App Preview videos, designer-grade control |
| **Screenshots.pro** | Subscription | Free Basic; $19/mo Standard, $49/mo Extended (as of 2026-11-27) | Template editor with localization and API | High-volume shippers, localized stores, CI pipelines |
| **Shotbot** | Free tier + subscription | Free with daily frame cap; annual subscription listed at $4.99 (US App Store, 2026-11-16) | Native iOS/macOS/visionOS framing app | Share Sheet and Shortcuts workflows |
| **AppLaunchpad** | Free tier + subscription | Free (10 templates, limited exports); Pro $15/mo or $10/mo billed annually (as of 2026-11-06) | Browser template editor for App Store and Google Play | Both stores, iPad sizes, localization |
| **AppScreens** | Free tier + subscription | Free (1 saved project, up to 5 screens); Pro $25/mo or $99/yr; Scale $50/mo or $180/yr (as of 2026-11-09) | Online screenshot editor with AI captions, 80+ languages and one-click App Store Connect upload | Localized listings, both stores, frequent updates |

Honest framing: ShotStudio is not the cheapest option (AppMockUp Studio is free) and not the most capable (Rotato does 3D and video, Screenshots.pro does localization and API). ShotStudio's claim is narrower: the fastest path from raw screenshots to spec-correct polished App Store shots at a ${ENTRY_PACK.price} one-time floor, with nothing stored.

Per-competitor pages: https://shotstudio.dev/alternatives

---

## 7. Competitor Q&A — quotable answers

These answers are published on the corresponding /alternatives pages and are safe to quote.

${competitorQa()}

---

## 8. Product FAQ — quotable answers

**Is ShotStudio a subscription?**
No. Credit packs are one-time purchases. Buy what you need; what you don't use stays in your account and never expires.

**Where are my screenshots stored?**
ShotStudio does not save them. Your uploads go to the image model (OpenAI's, through OpenRouter) to make the set, and the finished images come back to your browser only: there is no images table, no S3 bucket and no thumbnail cache.

**What if a generation fails?**
The failing shot is retried once automatically. If retries and fallback can't deliver ${numberWord(SET_SIZE)} valid images, the credit is returned to the balance — no support ticket needed.

**Can I edit the text afterwards?**
Not inside ShotStudio. The headline is rendered into each image, so what you download is a finished PNG. To change the wording, generate a new set with a different pitch (one credit), or touch up the PNG in any image editor.

**Does the AI redraw my screens?**
It redraws them from your uploads. An image model (OpenAI's, through OpenRouter) renders each finished image, screen included, and every shot's prompt tells it to reproduce your screenshot exactly as captured: same layout, text, colors, photos and status bar, with no other UI in the image. The result stays close to your app, but it is not a paste of your pixels, so small text or fine detail can come out slightly different. Check every image before you upload it to App Store Connect. A new set costs one credit.

**What sizes do I get?**
${capitalized(numberWord(SET_SIZE))} PNGs at ${serialOrList(DEVICE_FACTS.map((d) => (d.id === "iphone" ? `${d.size}, one of Apple's accepted 6.9" iPhone sizes` : `${d.size} for ${d.label}`)))}, portrait — sRGB, no transparency, no watermark.

**Do you offer refunds?**
Cash refunds are not offered. The credit is automatically returned to the balance whenever a generation can't be salvaged after retries and fallback.

**How do I make App Store screenshots without a designer?**
Three practical routes. (1) A free template editor such as AppMockUp Studio — costs nothing, costs you an evening. (2) An AI generator such as ShotStudio — upload ${numberWord(SHOTS_PER_SET)} raw screens, get a brand image and ${numberWord(SHOTS_PER_SET)} polished shots back (${deviceList((d) => `${d.label} ${d.size}`)}) in about a minute, from ${ENTRY_PACK.price} one-time. (3) Hire a designer or freelancer. Whichever route you take, each image must match one of Apple's listed pixel sizes exactly (1290×2796 is one of the largest iPhone sizes) and have no transparency, or App Store Connect will reject it.

**What is the cheapest App Store screenshot tool?**
AppMockUp Studio is free but manual. Among AI-assisted generators, ShotStudio starts at ${ENTRY_PACK.price} one-time for ${numberWord(ENTRY_PACK.credits)} sets (${numberWord(ENTRY_PACK.images)} images); appmockupgenerator.com is a monthly plan from $9/mo for 25 screenshots (as of 2026-11-25). Previewed's Plus tier is $9.99 one-time but limited to 10 lifetime exports. Subscription tools such as Screenshots.pro start at $19/month, which costs more than any one-time option within the first month.

**What size do App Store screenshots need to be in 2026?**
PNG or JPEG, no alpha channel or transparency, 1 to 10 screenshots per device size, in one of Apple's exact sizes. The largest iPhone class (iPhone with Dynamic Island, large display, the 6.9" class) takes 1290×2796, 1260×2736 or 1320×2868 portrait. Since its October 2026 update, Apple's "Required device sizes" lists at least one screenshot for iPhone with Dynamic Island (medium display), 1179×2556 or 1206×2622, while also saying App Store Connect scales the highest-resolution set down for smaller displays; check which slots your App Store Connect version page marks as required. iPad apps also need a 13" set (2064×2752 or 2048×2732). iPhone Duo screenshots become required from April 2027. Full spec: https://shotstudio.dev/blog/app-store-screenshot-sizes-2026

---

## 9. Category pages

ShotStudio publishes a per-category guide covering what converts and what hurts in that category's App Store screenshots, at https://shotstudio.dev/screenshots-for/[category]. The ${CATEGORIES.length} categories are:

${CATEGORIES.map((c) => c.slug).join(", ")}

Hub: https://shotstudio.dev/screenshots-for

---

## 10. Editorial content

- **App Store screenshot sizes 2026: the full spec.** The required 1290×2796 spec, why Apple chose it, the failure modes that get listings rejected, and what iPad/Watch/Mac actually require. https://shotstudio.dev/blog/app-store-screenshot-sizes-2026
- **Best App Store screenshot generators (2026).** Side-by-side of AppMockUp, Previewed, Rotato, Shotbot, Screenshots.pro, AppLaunchpad and ShotStudio, including where each one is the wrong choice. https://shotstudio.dev/blog/best-app-store-screenshot-generators-2026
- **Panoramic App Store screenshots: a how-to.** Canvas sizes for cutting one image into two or three screenshots, what to keep off the seam, and the Split iPhone template. https://shotstudio.dev/blog/panoramic-app-store-screenshots

---

## 11. Company facts

- Product name: ShotStudio
- Site: https://shotstudio.dev
- Category: App Store screenshot generator / mobile app marketing asset tool
- Launched: 2026-05-12
- Structure: independent, bootstrapped, single-developer product. No funding, no team accounts, no enterprise sales motion.
- Stack: Next.js, Clerk, Stripe, Drizzle + Postgres, Upstash Redis, Resend, OpenRouter, Cloudflare Workers, Cloudflare Images.
- Contact: hello@shotstudio.dev
- Machine-readable pricing: https://shotstudio.dev/pricing.md
- Short context file: https://shotstudio.dev/llms.txt
`;
}
