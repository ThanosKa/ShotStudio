import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { appIconProblem } from "./app-icon";

describe("appIconProblem", () => {
  it("accepts a square PNG or JPEG", () => {
    expect(
      appIconProblem({ type: "image/png", width: 1024, height: 1024 }),
    ).toBeNull();
    expect(
      appIconProblem({ type: "image/jpeg", width: 512, height: 512 }),
    ).toBeNull();
  });

  it("asks for a square image when the upload is not square", () => {
    expect(
      appIconProblem({ type: "image/png", width: 1024, height: 1000 }),
    ).toBe("Please upload a square app icon, such as your 1024×1024 PNG.");
  });

  it("asks for a PNG or JPEG when the upload is another format", () => {
    expect(
      appIconProblem({ type: "image/webp", width: 1024, height: 1024 }),
    ).toBe("Please upload your app icon as a PNG or JPEG.");
  });
});

describe("wizard App Icon upload", () => {
  const wizard = readFileSync(
    path.join(process.cwd(), "src/components/wizard.tsx"),
    "utf8",
  );

  it("sends the App Icon with the Brief", () => {
    expect(wizard).toContain('fd.append("app_icon"');
  });

  it("checks the App Icon before it is used", () => {
    expect(wizard).toContain("checkAppIcon(");
  });
});
