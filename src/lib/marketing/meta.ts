import type { Metadata } from "next";
import type { Category } from "@/data/categories";
import type { Competitor } from "@/data/competitors";
import {
  ENTRY_PACK,
  SHOTS_PER_SET,
  capitalized,
  deviceSize,
  numberWord,
} from "@/lib/product-facts";
import { APP_URL } from "@/lib/utils";

export type Snippet = { title: string; description: string };

const TITLE_SUFFIX = " — ShotStudio";

export const TITLE_SUFFIX_LENGTH = TITLE_SUFFIX.length;
export const MAX_TITLE_LENGTH = 60;
export const MAX_DESCRIPTION_LENGTH = 155;

const SOCIAL_IMAGE = {
  url: `${APP_URL}/og-default.png`,
  width: 1731,
  height: 909,
  alt: "ShotStudio — App Store screenshots in under a minute",
};

export function socialMetadata({
  title,
  description,
  url,
}: {
  title: string;
  description: string;
  url: string;
}): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      type: "website",
      siteName: "ShotStudio",
      title,
      description,
      url,
      locale: "en_US",
      images: [SOCIAL_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [SOCIAL_IMAGE.url],
    },
  };
}

export function hubMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    ...socialMetadata({
      title: `${title}${TITLE_SUFFIX}`,
      description,
      url: `${APP_URL}${path}`,
    }),
  };
}

function searchNoun(noun: string): string {
  const singular = noun.replace(/s$/, "");
  return singular.charAt(0).toUpperCase() + singular.slice(1);
}

export const SHOTS = numberWord(SHOTS_PER_SET);
export const OFFER = `${SHOTS} polished shots for ${ENTRY_PACK.price}`;
export const SIZED_OFFER = `${SHOTS} polished ${deviceSize("iphone")} shots for ${ENTRY_PACK.price}`;

export function categorySnippet(category: Category): Snippet {
  if (category.snippet) return category.snippet;

  const phrase = `${searchNoun(category.noun)} screenshots`;
  return {
    title: `${phrase} that convert`,
    description: `${phrase} that sell the outcome, not the feature. ${capitalized(SHOTS)} uploads in, a brand image and ${SHOTS} shots back. ${ENTRY_PACK.price} once, never stored.`,
  };
}

export function competitorSnippet(competitor: Competitor): Snippet {
  if (competitor.snippet) return competitor.snippet;

  return {
    title: `${competitor.name} alternatives — ShotStudio, ${ENTRY_PACK.price} one-time`,
    description: `Why indies leave ${competitor.name}, where it still wins, and how ShotStudio compares: ${ENTRY_PACK.price} one-time, preset matched to your category, never stored.`,
  };
}
