import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { dark } from "@clerk/themes";
import "./globals.css";
import { CloudflareWebAnalytics } from "@/components/cloudflare-web-analytics";
import { APP_URL } from "@/lib/utils";
import { SET_SIZE, SHOTS_PER_SET, numberWord } from "@/lib/product-facts";
import { htmlClassName } from "./fonts";

const SHOTS = numberWord(SHOTS_PER_SET);
const SOCIAL_DESCRIPTION = `Your icon and ${SHOTS} raw screenshots in, a brand image and ${SHOTS} polished App Store shots out. One-time pay, never stored.`;

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: "ShotStudio — App Store screenshots in under a minute",
    template: "%s — ShotStudio",
  },
  description: `Drop in your app icon and ${SHOTS} raw screenshots. Get a polished ${numberWord(SET_SIZE)}-image App Store set back in under a minute. One-time pay.`,
  applicationName: "ShotStudio",
  keywords: [
    "App Store screenshots",
    "App Store screenshot generator",
    "App Store Connect",
    "iOS screenshots",
    "App Store Optimization",
    "ASO",
    "indie iOS",
  ],
  authors: [{ name: "ShotStudio" }],
  creator: "ShotStudio",
  publisher: "ShotStudio",
  openGraph: {
    type: "website",
    siteName: "ShotStudio",
    title: "ShotStudio — App Store screenshots in under a minute",
    description: SOCIAL_DESCRIPTION,
    url: APP_URL,
    locale: "en_US",
    images: [
      {
        url: "/og-default.png",
        width: 1200,
        height: 630,
        alt: "ShotStudio — App Store screenshots in under a minute",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ShotStudio — App Store screenshots in under a minute",
    description: SOCIAL_DESCRIPTION,
    images: ["/og-default.png"],
  },
  robots: {
    googleBot: {
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  verification: {
    google: "6AGPR-3tc3oNACKAU0pyo1QAX17RhOJjSrKiPT0SQYg",
  },
  category: "technology",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={htmlClassName}>
      <body className="min-h-full flex flex-col">
        <ClerkProvider appearance={{ theme: dark }}>{children}</ClerkProvider>
        <CloudflareWebAnalytics />
      </body>
    </html>
  );
}
