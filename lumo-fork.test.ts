import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("./web/app.tsx", import.meta.url), "utf8");
const agent = readFileSync(new URL("./web/agent.tsx", import.meta.url), "utf8");
const offer = readFileSync(new URL("./web/proxy-offer.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("./web/lumo-theme.css", import.meta.url), "utf8");
const releases = readFileSync(new URL("./src-tauri/src/releases.rs", import.meta.url), "utf8");

test("new profiles default to Snapchat", () => {
  expect(app).toContain('platform: "snapchat.com"');
});

test("the roster shows the Snapchat status column by default", () => {
  expect(app).toContain("const DEFAULT_HIDDEN_COLUMNS: ColumnKey[] = [];");
  expect(app).toContain('{ key: "tags", label: "Status"');
  for (const tag of ["login-ok", "check-login", "warmup", "banned"]) expect(app).toContain(`tag: "${tag}"`);
});

test("upstream promotions and Cloud entry points are gone", () => {
  expect(app).not.toContain("by Xreacher");
  expect(app).not.toContain("support-nav");
  expect(app).not.toContain('chooseMode("cloud")');
  expect(offer).toContain("if (true as boolean) return null;");
});

test("the agent only offers the user's own model and Snapchat presets", () => {
  expect(agent).toContain("Claude via reAPI");
  expect(agent).toContain("Snapchat login check");
  expect(agent).not.toContain("Lumo AI (recommended)");
});

test("the theme ships Snapchat status colours", () => {
  for (const tag of ["login-ok", "check-login", "banned", "warmup"]) expect(css).toContain(`.chip.tag-${tag}`);
});

test("auto-update against upstream is disabled", () => {
  expect(releases).toContain("auto-update against the upstream project is disabled");
});
