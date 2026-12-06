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

const SHOTS = numberWord(SHOTS_PER_SET);
const OFFER = `${SHOTS} polished shots for ${ENTRY_PACK.price}`;
const SIZED_OFFER = `${SHOTS} polished ${deviceSize("iphone")} shots for ${ENTRY_PACK.price}`;

const CATEGORY_SNIPPETS: Record<string, Snippet> = {
  "finance-apps": {
    title: "Finance app screenshots: one big number wins",
    description: `Finance app screenshots live or die on one hero number. See what converts in the carousel, what kills it, and get ${SIZED_OFFER}.`,
  },
  "productivity-apps": {
    title: "Productivity app screenshots that stay calm",
    description: `Productivity app screenshots fail when they show everything. See the one-workflow rule, the three don'ts, and get ${SIZED_OFFER}.`,
  },
  "indie-games": {
    title: "Indie game screenshots that get tapped",
    description: `Indie game screenshots have one job: show the moment of play. What converts in the App Store carousel, what kills it, and ${OFFER}.`,
  },
  "fitness-apps": {
    title: "Fitness app screenshots that sell momentum",
    description: `Fitness app screenshots sell the next workout, not the dashboard. What converts, what kills the carousel, and ${SIZED_OFFER}.`,
  },
  "vpn-apps": {
    title: "VPN app screenshots that sell trust, fast",
    description: `VPN app screenshots have to prove safety in two seconds. What converts in the App Store carousel, what kills it, and ${OFFER}.`,
  },
  "dating-apps": {
    title: "Dating app screenshots that don't look staged",
    description: `Dating app screenshots fail when they look staged. What converts in the App Store carousel, what kills it, and ${SIZED_OFFER}.`,
  },
  "running-apps": {
    title: "Running app screenshots that show the run",
    description: `Running app screenshots win on pace, route, and streak — not menus. What converts in the App Store carousel, plus ${OFFER}.`,
  },
  "language-translation-apps": {
    title: "Translation app screenshots for the App Store",
    description: `Translation app screenshots must show before and after in one frame. What converts, what kills the carousel, and ${OFFER}.`,
  },
  "weather-apps": {
    title: "Weather app screenshots that read at a glance",
    description: `Weather app screenshots win on one legible forecast, not five widgets. What converts, what kills the carousel, and ${OFFER}.`,
  },
  "ai-apps": {
    title: "AI app screenshots that show the output",
    description: `AI app screenshots sell the output, not the chat box. What converts in the App Store carousel, what kills it, and ${SIZED_OFFER}.`,
  },
  "education-apps": {
    title: "Education app screenshots that show progress",
    description: `Education app screenshots sell one lesson done, not a syllabus. What converts, what kills the carousel, and ${SIZED_OFFER}.`,
  },
  "budgeting-apps": {
    title: "Budgeting app screenshots that show one number",
    description: `Budgeting app screenshots work when one number does the talking. What converts, what kills the carousel, and ${SIZED_OFFER}.`,
  },
  "meditation-apps": {
    title: "Meditation app screenshots that feel calm",
    description: `Meditation app screenshots sell the feeling, not the feature list. What converts, what kills the carousel, and ${SIZED_OFFER}.`,
  },
  "ai-chatbot-apps": {
    title: "AI chatbot screenshots that show real replies",
    description: `AI chatbot app screenshots need one real exchange, not an empty prompt box. What converts, what kills the carousel, and ${OFFER}.`,
  },
  "pet-care-apps": {
    title: "Pet care app screenshots that show the pet",
    description: `Pet care app screenshots need the animal in frame and one clear job done. What converts, what kills the carousel, and ${OFFER}.`,
  },
  "journaling-apps": {
    title: "Journaling app screenshots that feel private",
    description: `Journaling app screenshots sell the ritual, not the text field. What converts, what kills the carousel, and ${SIZED_OFFER}.`,
  },
  "social-apps": {
    title: "Social app screenshots that show real people",
    description: `Social app screenshots need a feed that looks lived-in, not seeded. What converts, what kills the carousel, and ${OFFER}.`,
  },
  "habit-tracker-apps": {
    title: "Habit tracker screenshots that show the streak",
    description: `Habit tracker app screenshots sell the streak, not the settings. What converts, what kills the carousel, and ${SIZED_OFFER}.`,
  },
  "note-taking-apps": {
    title: "Note-taking app screenshots that stay quiet",
    description: `Note-taking app screenshots sell one capture flow, not a feature grid. What converts, what kills the carousel, and ${OFFER}.`,
  },
  "invoicing-apps": {
    title: "Invoicing app screenshots that show payment",
    description: `Invoicing app screenshots sell one invoice sent and paid. What converts, what kills the App Store carousel, and ${OFFER}.`,
  },
  "health-tracking-apps": {
    title: "Health tracking screenshots that stay legible",
    description: `Health tracking app screenshots need one metric, big. What converts in the App Store carousel, what kills it, and ${OFFER}.`,
  },
  "shopping-list-apps": {
    title: "Shopping list app screenshots that look used",
    description: `Shopping list app screenshots need a populated list, not an empty state. What converts, what kills the carousel, and ${OFFER}.`,
  },
  "task-management-apps": {
    title: "Task management app screenshots that stay calm",
    description: `Task management app screenshots sell one plan, not five panels. What converts, what kills the carousel, and ${SIZED_OFFER}.`,
  },
};

export function categorySnippet(category: Category): Snippet {
  const override = CATEGORY_SNIPPETS[category.slug];
  if (override) return override;

  const phrase = `${searchNoun(category.noun)} screenshots`;
  return {
    title: `${phrase} that convert`,
    description: `${phrase} that sell the outcome, not the feature. ${capitalized(SHOTS)} uploads in, a brand image and ${SHOTS} shots back. ${ENTRY_PACK.price} once, never stored.`,
  };
}

const COMPETITOR_SNIPPETS: Record<string, Snippet> = {
  appscreens: {
    title: `AppScreens alternatives — ShotStudio, ${ENTRY_PACK.price} one-time`,
    description: `AppScreens Pro is $25/mo or $99/yr. ShotStudio turns ${SHOTS} uploads into a brand image and ${SHOTS} polished App Store shots for ${ENTRY_PACK.price} one-time, no subscription.`,
  },
  appmockup: {
    title: `AppMockUp alternatives — ShotStudio, ${ENTRY_PACK.price} one-time`,
    description: `AppMockUp Studio is free but you still edit templates by hand. ShotStudio generates ${SHOTS} polished ${deviceSize("iphone")} App Store shots from ${SHOTS} uploads. ${ENTRY_PACK.price} once.`,
  },
};

export function competitorSnippet(competitor: Competitor): Snippet {
  const override = COMPETITOR_SNIPPETS[competitor.slug];
  if (override) return override;

  return {
    title: `${competitor.name} alternatives — ShotStudio, ${ENTRY_PACK.price} one-time`,
    description: `Why indies leave ${competitor.name}, where it still wins, and how ShotStudio compares: ${ENTRY_PACK.price} one-time, preset matched to your category, never stored.`,
  };
}
