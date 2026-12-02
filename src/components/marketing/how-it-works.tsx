const STEPS = [
  {
    n: "01",
    title: "Upload your icon and three screenshots",
    body: "Drop your app icon, then your hero feature, your differentiator, and one more. PNG or JPEG. They never touch our disk.",
  },
  {
    n: "02",
    title: "Tell us the basics",
    body: "App name, a one-sentence pitch, and a category. We write the headline and auto-pick the style preset; you can override it.",
  },
  {
    n: "03",
    title: "Download four polished images",
    body: "A brand image from your icon, then three device-framed shots, one per screen you uploaded, all on one shared background at the size App Store Connect expects.",
  },
];

export function HowItWorks() {
  return (
    <div className="grid gap-px overflow-hidden rounded-2xl border bg-border md:grid-cols-3">
      {STEPS.map((step) => (
        <div key={step.n} className="bg-background p-8">
          <div className="font-mono text-caption uppercase tracking-[0.18em] text-muted-foreground">
            Step {step.n}
          </div>
          <h3 className="mt-6 text-heading-sm font-semibold">{step.title}</h3>
          <p className="mt-3 text-body-lg text-muted-foreground">{step.body}</p>
        </div>
      ))}
    </div>
  );
}
