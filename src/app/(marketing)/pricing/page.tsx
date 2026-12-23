import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/marketing/section";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { LinkCards } from "@/components/marketing/link-cards";
import { LandingPricing } from "@/components/marketing/landing-pricing";
import { FAQ } from "@/components/marketing/faq";
import { JsonLd } from "@/components/marketing/json-ld";
import {
  breadcrumbSchema,
  faqPageSchema,
  organizationSchema,
  softwareApplicationSchema,
  webPageSchema,
  websiteSchema,
} from "@/lib/marketing/schema";
import { indexableCategories } from "@/lib/marketing/pruned";
import { socialMetadata } from "@/lib/marketing/meta";
import { categoriesByDemand, categoryAnchor } from "@/data/category-editorial";
import { APP_URL } from "@/lib/utils";
import {
  ENTRY_PACK,
  PACKS,
  capitalized,
  numberWord,
} from "@/lib/product-facts";

const TITLE = `ShotStudio pricing — ${ENTRY_PACK.price} one-time, no subscription`;
const PACK_SUMMARY = PACKS.map(
  (p, i) => `${p.name} ${p.price} / ${p.credits}${i === 0 ? " sets" : ""}`,
).join(", ");
const DESCRIPTION = `${capitalized(numberWord(PACKS.length))} credit packs, one-time pay: ${PACK_SUMMARY}. Credits never expire. Failed generations refund automatically.`;

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/pricing" },
  ...socialMetadata({
    title: TITLE,
    description: DESCRIPTION,
    url: `${APP_URL}/pricing`,
  }),
};

export default function PricingPage() {
  const featuredCategories = categoriesByDemand(6);

  return (
    <>
      <JsonLd
        data={{
          "@graph": [
            organizationSchema(),
            websiteSchema(),
            webPageSchema({
              url: `${APP_URL}/pricing`,
              name: TITLE,
              description: DESCRIPTION,
            }),
            softwareApplicationSchema(),
            faqPageSchema(),
            breadcrumbSchema([
              { name: "Home", url: APP_URL },
              { name: "Pricing", url: `${APP_URL}/pricing` },
            ]),
          ],
        }}
      />
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Pricing" }]}
      />

      <Section
        as="h1"
        eyebrow="Pricing"
        title="ShotStudio pricing — three one-time packs, no subscription"
        description="ShotStudio costs $7 once for 2 sets, $17 for 5 sets, or $37 for 12 sets. There is no subscription and no recurring charge. 1 credit = 1 set = 4 polished images (a brand image plus 3 shots), at 1290×2796 for iPhone, 2007×2853 for iPhone Duo or 2064×2752 for iPad. Credits never expire, and failed generations return the credit automatically."
        className="border-t-0"
      >
        <LandingPricing />
        <p className="mt-8 text-sm text-muted-foreground">
          VAT/sales tax is calculated at checkout via Stripe Tax. Coupon codes
          (including 100%-off partnership codes) apply on the Stripe Checkout
          page.
        </p>
      </Section>

      <Section
        eyebrow="What you get for it"
        title="What $7 actually buys in your category"
        description="One credit is one set: four polished 1290×2796 images, a brand image from your app icon plus one shot per screen you upload (the Split iPhone template runs one phone across the first two instead). What those shots should say depends entirely on what you're shipping."
      >
        <LinkCards
          items={featuredCategories.map((c) => ({
            href: `/screenshots-for/${c.slug}`,
            label: categoryAnchor(c),
            eyebrow: `For ${c.noun}`,
            description: c.lead,
          }))}
        />
        <p className="mt-6 text-body-lg text-muted-foreground">
          All {indexableCategories().length} verticals:{" "}
          <Link
            href="/screenshots-for"
            className="text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground"
          >
            App Store screenshots by app category
          </Link>
          . Comparing us against a subscription tool?{" "}
          <Link
            href="/alternatives"
            className="text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground"
          >
            App Store screenshot tool alternatives
          </Link>{" "}
          has the honest version.
        </p>
      </Section>

      <Section eyebrow="FAQ" title="Frequently asked questions">
        <FAQ />
      </Section>
    </>
  );
}
