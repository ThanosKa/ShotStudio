// @vitest-environment happy-dom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Wizard } from "./wizard";

const refresh = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

const sent: FormData[] = [];

beforeEach(() => {
  sent.length = 0;
  refresh.mockReset();
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async () => ({ width: 1024, height: 1024, close() {} })),
  );
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      getContext() {
        return { drawImage() {} };
      }
      async convertToBlob() {
        return new Blob(["jpeg-bytes"], { type: "image/jpeg" });
      }
    },
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      sent.push(init.body as FormData);
      return Response.json({ error: "stop here" }, { status: 400 });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function file(name: string, type = "image/png") {
  return new File(["raw"], name, { type });
}

function input(id: string): HTMLInputElement {
  const el = document.getElementById(id);
  if (!(el instanceof HTMLInputElement)) throw new Error(`no input #${id}`);
  return el;
}

async function entries(fd: FormData) {
  const out: [string, string][] = [];
  for (const [key, value] of fd.entries()) {
    out.push([
      key,
      typeof value === "string"
        ? value
        : `File(${value.name}, ${value.type}, ${await value.text()})`,
    ]);
  }
  return out;
}

async function fillStepApp(
  user: ReturnType<typeof userEvent.setup>,
  {
    appName = "  Acme  ",
    pitch = "  Track calories from a meal photo.  ",
    audience = " Busy parents ",
    category = "Dev Tools",
  }: {
    appName?: string;
    pitch?: string;
    audience?: string;
    category?: string;
  } = {},
) {
  if (appName) await user.type(screen.getByLabelText("App name"), appName);
  if (pitch) await user.type(screen.getByLabelText("Pitch"), pitch);
  if (audience)
    await user.type(screen.getByLabelText(/Who is it for/), audience);
  if (category) {
    await user.type(screen.getByLabelText("Category"), category.slice(0, 3));
    await user.click(await screen.findByRole("option", { name: category }));
  }
}

async function fillUploads(user: ReturnType<typeof userEvent.setup>) {
  await user.upload(input("app-icon"), file("icon.png"));
  await user.upload(input("shot-0"), file("a.png"));
  await user.upload(input("shot-1"), file("b.jpeg", "image/jpeg"));
  await user.upload(input("shot-2"), file("c.png"));
  await waitFor(() =>
    expect(screen.getAllByRole("button", { name: /^Remove/ })).toHaveLength(4),
  );
}

async function pick(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
  option: string,
) {
  await user.click(screen.getByLabelText(label));
  await user.click(await screen.findByRole("option", { name: option }));
}

describe("Wizard request (characterization)", () => {
  it("sends this FormData for a filled Brief with the defaults", async () => {
    const user = userEvent.setup();
    render(<Wizard hasCredits />);

    await fillStepApp(user);
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await fillUploads(user);
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(screen.getByRole("button", { name: "Generate" }));
    await waitFor(() => expect(sent).toHaveLength(1));

    expect(await entries(sent[0]!)).toEqual([
      ["appName", "Acme"],
      ["pitch", "Track calories from a meal photo."],
      ["audience", "Busy parents"],
      ["category", "dev tools"],
      ["stylePreset", "professional"],
      ["language", "en"],
      ["device", "iphone"],
      ["template", "classic"],
      ["screenshot_0", "File(a.jpg, image/jpeg, jpeg-bytes)"],
      ["screenshot_1", "File(b.jpg, image/jpeg, jpeg-bytes)"],
      ["screenshot_2", "File(c.jpg, image/jpeg, jpeg-bytes)"],
      ["app_icon", "File(icon.jpg, image/jpeg, jpeg-bytes)"],
    ]);
    expect((await screen.findByRole("alert")).textContent).toBe("stop here");
  });

  it("leaves out an empty audience and sends the chosen Language, Device and Style Preset", async () => {
    const user = userEvent.setup();
    render(<Wizard hasCredits />);

    await fillStepApp(user, { audience: "   ", category: "Games" });
    await pick(user, "Language", "Greek");
    await pick(user, "Device", "iPad");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await fillUploads(user);
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.queryByRole("button", { name: /^Split iPhone/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: /^Minimal/ }));
    await user.click(screen.getByRole("button", { name: "Generate" }));
    await waitFor(() => expect(sent).toHaveLength(1));

    expect((await entries(sent[0]!)).slice(0, 6)).toEqual([
      ["appName", "Acme"],
      ["pitch", "Track calories from a meal photo."],
      ["category", "games"],
      ["stylePreset", "minimal"],
      ["language", "el"],
      ["device", "ipad"],
    ]);
  });

  it("sends Split iPhone when it is picked", async () => {
    const user = userEvent.setup();
    render(<Wizard hasCredits />);

    await fillStepApp(user);
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await fillUploads(user);
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(screen.getByRole("button", { name: /^Split iPhone/ }));
    await user.click(screen.getByRole("button", { name: "Generate" }));
    await waitFor(() => expect(sent).toHaveLength(1));

    expect(await entries(sent[0]!)).toContainEqual(["template", "split"]);
  });

  it("sends the iPhone Duo Device when it is picked", async () => {
    const user = userEvent.setup();
    render(<Wizard hasCredits />);

    await fillStepApp(user);
    await pick(user, "Device", "iPhone Duo");
    expect(screen.getByText("Shots come out at 2007×2853.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await fillUploads(user);
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(screen.getByRole("button", { name: "Generate" }));
    await waitFor(() => expect(sent).toHaveLength(1));

    expect(await entries(sent[0]!)).toContainEqual(["device", "iphone_duo"]);
  });
});

describe("Wizard step 1 messages (characterization)", () => {
  it.each([
    [{ appName: "" }, "Please enter an app name."],
    [{ pitch: "too short" }, "Pitch must be at least 10 characters."],
    [{ pitch: "x".repeat(201) }, "Pitch must be 200 characters or fewer."],
    [
      { audience: "x".repeat(121) },
      "Audience must be 120 characters or fewer.",
    ],
    [{ category: "" }, "Please select a category."],
    [
      { appName: "x".repeat(61) },
      "Please shorten your app name to 60 characters or fewer.",
    ],
  ])("%o shows %s and stays on step 1", async (fields, message) => {
    const user = userEvent.setup();
    render(<Wizard hasCredits />);

    await fillStepApp(user, fields);
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(screen.getByText("Step 1 of 3")).toBeTruthy();
  });
});

describe("Wizard when the last credit is spent", () => {
  it("keeps the finished set on screen, then asks for credits on the next set", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ imageUrls: ["data:image/png;base64,AA=="] }),
      ),
    );
    const user = userEvent.setup();
    const { rerender } = render(<Wizard hasCredits />);
    refresh.mockImplementation(() => rerender(<Wizard hasCredits={false} />));

    await fillStepApp(user);
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await fillUploads(user);
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(screen.getByRole("button", { name: "Generate" }));

    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(screen.getByRole("button", { name: /Download all/ })).toBeTruthy();
    expect(screen.queryByText("Buy credits to begin")).toBeNull();

    await user.click(
      screen.getByRole("button", { name: "Create another set" }),
    );
    expect(screen.getByText("Buy credits to begin")).toBeTruthy();
  });

  it("asks for credits straight away when there are none", () => {
    render(<Wizard hasCredits={false} />);
    expect(screen.getByText("Buy credits to begin")).toBeTruthy();
    expect(screen.queryByText("Step 1 of 3")).toBeNull();
  });
});
