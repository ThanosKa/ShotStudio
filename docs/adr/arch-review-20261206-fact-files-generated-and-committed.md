# The public fact files are generated from Product Facts and committed

`public/llms.txt`, `llms-full.txt` and `pricing.md` state the Set size, Device sizes, Languages and Credit Pack prices, and they were typed by hand, so they drifted from the code (a "set of three" that ships four images, an iPhone-only size line after iPad shipped). We decided that `src/lib/product-facts.ts` derives those facts from the modules that define them, a template in `src/lib/marketing/` writes each file, and the files stay committed in `public/`: `fact-files.test.ts` (`toMatchFileSnapshot`) fails when a file and its template differ, and `vitest run src/lib/marketing/fact-files.test.ts -u` rewrites them. For these three files, a price or Device change now touches its own module plus the regenerated files, with no hand edit. A new Device still needs a migration (the `generation_device` enum is built from `DEVICE_IDS`), the device message in `brief.ts`, and the hand-written copy listed below.

## Considered Options

- **Committed file + golden test (chosen).** Served exactly as before: same bytes, `etag` and 304, `cache-control: public, max-age=0, must-revalidate`, and +0 bytes in the Worker.
- **Route handler that renders per request.** Same body, but no `etag`, no 304 and no cache header (or a year-long `s-maxage` once prerendered, which a shared cache could keep after a price change), and +11.6 KB of Worker JavaScript. Measured on `llms.txt` in a throwaway prototype.

## Consequences

- A missing file is caught only where `CI` is set: a local run without `CI` writes it and passes.
- Hand-written prose still states facts and does not follow a change: blog MDX, `faq-data.ts`, the competitor answers in `src/data/competitors.ts` (copied into `llms-full.txt`), and section text on the home and `/pricing` pages.
