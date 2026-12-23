import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/marketing/section";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";
import { JsonLd } from "@/components/marketing/json-ld";
import { SearchResultPreview } from "@/components/marketing/search-result-preview";
import {
  breadcrumbSchema,
  organizationSchema,
  webPageSchema,
  websiteSchema,
} from "@/lib/marketing/schema";
import { hubMetadata } from "@/lib/marketing/meta";
import { APP_URL } from "@/lib/utils";

const PATH = "/tools/app-store-search-preview";
const TITLE = "App Store screenshot preview (free)";
const DESCRIPTION =
  "Free tool: see how your first three screenshots look in an App Store search result next to your app name and subtitle. Runs in your browser, no signup.";

export const metadata: Metadata = hubMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

const linkClass =
  "text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground";

export default function SearchPreviewToolPage() {
  const url = `${APP_URL}${PATH}`;
  return (
    <>
      <JsonLd
        data={{
          "@graph": [
            organizationSchema(),
            websiteSchema(),
            webPageSchema({ url, name: TITLE, description: DESCRIPTION }),
            {
              "@type": "WebApplication",
              "@id": `${url}#tool`,
              name: "App Store search result screenshot preview",
              url,
              applicationCategory: "DeveloperApplication",
              operatingSystem: "Any (runs in the browser)",
              offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
              publisher: { "@id": `${APP_URL}/#organization` },
            },
            breadcrumbSchema([
              { name: "Home", url: APP_URL },
              { name: "Screenshot preview", url },
            ]),
          ],
        }}
      />
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Screenshot preview" }]}
      />
      <Section
        as="h1"
        eyebrow="Free tool"
        title="App Store screenshot preview"
        description={
          <>
            Drop in up to three screenshots, type your app name and subtitle,
            and see them as a searcher does in App Store search results. Apple
            says the first one to three images appear in search results, so
            these are the ones that decide the tap. Nothing is uploaded. To
            check the pixel sizes, use the{" "}
            <Link
              href="/tools/app-store-screenshot-sizes"
              className={linkClass}
            >
              screenshot size checker
            </Link>
            .
          </>
        }
        className="border-t-0"
      >
        <SearchResultPreview />
      </Section>
      <Section
        eyebrow="Next step"
        title="Make the first three count"
        description="The preview shows what you have. If the screenshots are raw captures, ShotStudio turns your app icon and three screenshots into a polished four-image set for a one-time $7."
      >
        <p className="text-body-lg text-muted-foreground">
          Read the{" "}
          <Link
            href="/blog/app-store-screenshot-sizes-2026"
            className={linkClass}
          >
            App Store screenshot sizes 2026 guide
          </Link>
          , how to make{" "}
          <Link
            href="/blog/panoramic-app-store-screenshots"
            className={linkClass}
          >
            panoramic screenshots
          </Link>{" "}
          that join across two images, or see the{" "}
          <Link href="/pricing" className={linkClass}>
            ShotStudio pricing page
          </Link>
          .
        </p>
      </Section>
    </>
  );
}
