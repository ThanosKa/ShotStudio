import {
  CATEGORIES,
  type Category,
  type CategorySlug,
} from "@/data/categories";
import type { Competitor, CompetitorSlug } from "@/data/competitors";
import { isCategoryPruned } from "@/lib/marketing/pruned";

export type CompetitorEditorial = {
  anchor: string;
  quickAnswer: string;
  switchSteps: [string, string, string];
  categorySlugs: CategorySlug[];
};

export const COMPETITOR_EDITORIAL = {
  appmockup: {
    anchor: "AppMockUp alternatives",
    quickAnswer:
      "AppMockUp is two products under one brand: AppMockUp Studio, a free browser template editor where you do the layout yourself, and appmockupgenerator.com, an AI generator sold as monthly plans from $9/mo for 25 screenshots (as of 2026-11-25). ShotStudio is the one-time option: $7 for two sets of four 1290×2796 images, no subscription to cancel.",
    switchSteps: [
      "Keep the three source screens you were about to drop into a template, plus your app icon — same PNGs, no re-export needed.",
      "Paste your app name and the one-line pitch you already wrote for the App Store description; ShotStudio writes the headline from it.",
      "Generate and download the set of four PNGs in one ZIP. No template picking, no dragging.",
    ],
    categorySlugs: [
      "productivity-apps",
      "fitness-apps",
      "note-taking-apps",
      "indie-games",
    ],
  },
  previewed: {
    anchor: "Previewed alternatives",
    quickAnswer:
      "Previewed is a browser-based 3D mockup tool covering App Store screenshots, social mockups and promo videos. Lite is free at 720p with a Creative Commons attribution requirement, Plus is $9.99 one-time capped at 10 lifetime exports, and Pro runs $19/mo billed $228 a year (pricing page, as of 2026-12-06). Its changelog's newest entry is v1.1.8, dated 6 February 2023.",
    switchSteps: [
      "Skip the template gallery — ShotStudio picks the personality preset from your app category instead.",
      "Upload the same three screens and your app icon; the set's colors are taken from the icon, so you don't rebuild your brand in an editor.",
      "Download every set you generate with no lifetime export ceiling: one credit is one set of four images.",
    ],
    categorySlugs: [
      "finance-apps",
      "photo-editing-apps",
      "productivity-apps",
      "travel-apps",
    ],
  },
  rotato: {
    anchor: "Rotato alternatives",
    quickAnswer:
      "Rotato is a premium one-time-pay 3D mockup desktop app for Mac that says it serves 200,000+ brands and freelancers, with 8K export on its Premium plan, a Figma plugin and App Preview video support. It is built for designers making animation reels, not for an indie who needs three static shots before tomorrow's submission.",
    switchSteps: [
      "Nothing to install — ShotStudio runs in the browser you already have open at 1am.",
      "Upload three screens, name the app, write one line. No virtual camera, no lighting rig, no scene setup.",
      "Come back to Rotato when you want the App Preview video; the static carousel is done in a minute here.",
    ],
    categorySlugs: [
      "indie-games",
      "ar-apps",
      "photo-editing-apps",
      "music-apps",
    ],
  },
  shotbot: {
    anchor: "Shotbot alternatives",
    quickAnswer:
      "Shotbot is a native iOS, macOS and visionOS app that frames screenshots in iPhone, iPad, Mac and Apple Watch mockups through its share extension, widgets and Shortcuts, and syncs its preferences over iCloud. The free tier caps daily frames and the unlimited tier is an Apple in-app subscription.",
    switchSteps: [
      "No daily frame cap to hit on submission night — one credit is one full set of four images.",
      "Nothing to sync: ShotStudio does not save your images. OpenRouter and OpenAI process them to make the set.",
      "A headline is written for you from your pitch; Shotbot frames the screenshot and leaves the copy to you.",
    ],
    categorySlugs: [
      "habit-tracker-apps",
      "weather-apps",
      "recipe-apps",
      "journaling-apps",
    ],
  },
  "screenshots-pro": {
    anchor: "Screenshots.pro alternatives",
    quickAnswer:
      "Screenshots.pro is a subscription screenshot generator covering 23 device specs with localization and API access, priced at a free tier plus $19/mo Standard and $49/mo Extended. The locale exports, 3D angles and custom fonts most people want sit behind the paid tiers.",
    switchSteps: [
      "Cancel nothing later — there is no subscription to forget. $7 buys two sets outright.",
      "Bring the same three source screens; ShotStudio picks the preset from your category rather than a template gallery.",
      "Ship the English carousel tonight; keep Screenshots.pro on the shortlist if you later localize across stores.",
    ],
    categorySlugs: [
      "finance-apps",
      "dev-tools",
      "language-translation-apps",
      "ecommerce-apps",
    ],
  },
  applaunchpad: {
    anchor: "AppLaunchpad alternatives",
    quickAnswer:
      'AppLaunchpad is a browser-based screenshot template editor for the App Store and Google Play, with a free plan and a Pro plan at $15/mo billed monthly or $10/mo billed annually (pricing page, checked 2026-12-06). Its Free plan is "Pro features with limited Exports". Pro adds unlimited exports, 1,000+ templates, an AI translator and automatic resizing to every iPhone, iPad and Android size; the layout and the headlines are still yours to make.',
    switchSteps: [
      "Export the three iPhone screens you were going to drop into a template; ShotStudio takes the same PNG or JPEG files.",
      "Type your app name and the one-line pitch from your App Store description. The headline is written from it, so there is no caption to draft.",
      "Download the set of four PNGs (1290×2796 on iPhone) in one ZIP, from $7 one-time. Keep AppLaunchpad for the Google Play set if you need one.",
    ],
    categorySlugs: [
      "fitness-apps",
      "finance-apps",
      "weather-apps",
      "indie-games",
    ],
  },
  appscreens: {
    anchor: "AppScreens alternatives",
    quickAnswer:
      "AppScreens is an online screenshot editor for the App Store and Google Play, with a free plan, Pro at $25/mo billed monthly or $99 a year billed annually, and Scale at $50/mo or $180 a year (pricing page, checked 2026-12-06). Pro adds localization into 80+ languages, one-click upload to App Store Connect and Google Play, every device size and AI captions; the layout is still yours to build, and there is no one-time plan.",
    switchSteps: [
      "Export the three iPhone screens you would have placed in an AppScreens template; ShotStudio takes the same PNG or JPEG files.",
      "Type your app name and the one-line pitch from your App Store description. The headline is written from it and rendered into each shot.",
      "Download the set of four PNGs (1290×2796 on iPhone) in one ZIP, from $7 one-time, with no renewal to cancel. Keep AppScreens if you need localized or Google Play sets.",
    ],
    categorySlugs: ["fitness-apps", "finance-apps", "vpn-apps", "running-apps"],
  },
} satisfies Record<CompetitorSlug, CompetitorEditorial>;

export function competitorAnchor(competitor: Pick<Competitor, "slug">): string {
  return COMPETITOR_EDITORIAL[competitor.slug].anchor;
}

export function getCompetitorEditorial(
  slug: CompetitorSlug,
): CompetitorEditorial {
  return COMPETITOR_EDITORIAL[slug];
}

export function categoriesForCompetitor(slug: CompetitorSlug): Category[] {
  return COMPETITOR_EDITORIAL[slug].categorySlugs
    .map((s) => CATEGORIES.find((c) => c.slug === s))
    .filter((c): c is Category => Boolean(c))
    .filter((c) => !isCategoryPruned(c.slug));
}
