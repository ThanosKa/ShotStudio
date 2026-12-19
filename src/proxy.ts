import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isProtectedRoute = createRouteMatcher([
  "/home(.*)",
  "/new(.*)",
  "/preview(.*)",
  "/settings(.*)",
  "/api/checkout(.*)",
  "/api/generations(.*)",
]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    "/home/:path*",
    "/new/:path*",
    "/preview/:path*",
    "/settings/:path*",
    "/sign-in/:path*",
    "/sign-up/:path*",
    "/(api|trpc)(.*)",
  ],
};
