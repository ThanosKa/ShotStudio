import { describe, expect, it } from "vitest";
import { renderLlmsFullTxt } from "./llms-full-txt";
import { renderLlmsTxt } from "./llms-txt";
import { renderPricingMd } from "./pricing-md";

const FACT_FILES = [
  ["llms.txt", renderLlmsTxt],
  ["llms-full.txt", renderLlmsFullTxt],
  ["pricing.md", renderPricingMd],
] as const;

describe("public fact files", () => {
  it.each(FACT_FILES)(
    "public/%s is what its template writes (vitest run <this file> -u rewrites it)",
    async (name, render) => {
      await expect(render()).toMatchFileSnapshot(`../../../public/${name}`);
    },
  );

  it.each(FACT_FILES)(
    "%s never promises a 10 MB upload limit",
    (_name, render) => {
      expect(render()).not.toMatch(/10\s*mb/i);
    },
  );
});
