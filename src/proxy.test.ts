import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { matchConfigPattern } from "vinext/config/config-matchers";
import { describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs/server", () => ({
  clerkMiddleware: vi.fn(),
  createRouteMatcher: vi.fn(),
}));

const { config } = await import("./proxy");

const APP_DIR = path.resolve(import.meta.dirname, "app");
const READS_SESSION =
  /\b(auth|currentUser|withAuthenticatedUser|syncSignedInUser)\(/;

function runsProxy(pathname: string) {
  return config.matcher.some(
    (pattern) => matchConfigPattern(pathname, pattern) !== null,
  );
}

function urlOf(file: string) {
  const segments = path
    .relative(APP_DIR, path.dirname(file))
    .split(path.sep)
    .filter((s) => s && !/^\(.*\)$/.test(s))
    .map((s) => s.replace(/^\[+\.*([^\]]+)\]+$/, "$1"));
  return `/${segments.join("/")}`;
}

function sessionReadingRoutes() {
  return readdirSync(APP_DIR, { recursive: true })
    .map(String)
    .filter((f) => /(^|\/)(page|layout|route)\.tsx?$/.test(f))
    .map((f) => path.join(APP_DIR, f))
    .filter((f) => READS_SESSION.test(readFileSync(f, "utf8")))
    .map(urlOf);
}

describe("proxy matcher", () => {
  it("runs Clerk on every route whose server code reads the session", () => {
    const routes = sessionReadingRoutes();
    expect(routes).toEqual(
      expect.arrayContaining(["/home", "/api/checkout", "/api/generations"]),
    );
    for (const route of routes) expect(runsProxy(route), route).toBe(true);
  });

  it("runs on the app, sign-in, sign-up and API routes", () => {
    for (const pathname of [
      "/home",
      "/home/anything",
      "/new",
      "/preview",
      "/settings",
      "/sign-in",
      "/sign-in/sso-callback",
      "/sign-up",
      "/sign-up/verify-email-address",
      "/api/checkout",
      "/api/generations",
      "/api/webhooks/stripe",
      "/api/webhooks/clerk",
    ])
      expect(runsProxy(pathname), pathname).toBe(true);
  });

  it("skips the marketing pages and static files", () => {
    for (const pathname of [
      "/",
      "/pricing",
      "/blog",
      "/blog/app-store-screenshot-sizes-2026",
      "/alternatives",
      "/alternatives/appmockup",
      "/screenshots-for",
      "/screenshots-for/fitness-apps",
      "/privacy",
      "/terms",
      "/tools/app-store-screenshot-sizes",
      "/tools/app-store-search-preview",
      "/robots.txt",
      "/sitemap.xml",
      "/llms.txt",
      "/og-default.png",
      "/_next/static/chunks/main.js",
    ])
      expect(runsProxy(pathname), pathname).toBe(false);
  });
});
