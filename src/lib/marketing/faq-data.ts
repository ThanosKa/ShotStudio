export type Faq = { q: string; a: string };

export const FAQS: Faq[] = [
  {
    q: "Is this a subscription?",
    a: "No. Credit packs are one-time purchases. Buy what you need; what you don't use stays in your account.",
  },
  {
    q: "Where are my screenshots stored?",
    a: "ShotStudio does not save them. Your uploads go to the image model (OpenAI's, through OpenRouter) to make the set, and the finished images come back to your browser only: there is no images table, no S3 bucket and no thumbnail cache.",
  },
  {
    q: "What if a generation fails?",
    a: "We retry the failing shot once automatically. If our retries and fallback can't deliver four valid images, the credit is returned to your balance — no support ticket needed.",
  },
  {
    q: "Can I edit the text after?",
    a: "Not inside ShotStudio. The headline is rendered into each image, so what you download is a finished PNG. To change the wording, generate a new set with a different pitch (one credit), or touch up the PNG in any image editor.",
  },
  {
    q: "Does the AI redraw my screens?",
    a: "It redraws them from your uploads. An image model (OpenAI's, through OpenRouter) renders each finished image, screen included, and every shot's prompt tells it to reproduce your screenshot exactly as captured: same layout, text, colors, photos and status bar, with no other UI in the image. The result stays close to your app, but it is not a paste of your pixels, so small text or fine detail can come out slightly different. Check every image before you upload it to App Store Connect. A new set costs one credit.",
  },
  {
    q: "Can one iPhone run across two screenshots?",
    a: "Yes. Pick the Split iPhone template: one wide image with a large iPhone across the middle is cut in half to make images 1 and 2, with your app icon and name on the left and the headline on the right. Your second and third screenshots become images 3 and 4. It is for iPhone only and still costs one credit.",
  },
  {
    q: "What sizes do I get?",
    a: "Four PNGs at 1290×2796, one of Apple's accepted 6.9\" iPhone sizes, 2007×2853 for iPhone Duo, or 2064×2752 for iPad, portrait — sRGB, no transparency, no watermark.",
  },
  {
    q: "Do you offer refunds?",
    a: "We don't refund cash, but we automatically return the credit to your balance whenever a generation can't be salvaged after our retries and fallback path. No support ticket needed.",
  },
];
