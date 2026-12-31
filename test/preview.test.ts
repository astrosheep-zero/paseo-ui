import assert from "node:assert/strict";
import test from "node:test";
import { installRnHostStubs } from "./helpers/rn-stub.ts";

installRnHostStubs();

const { isDarkTheme } = await import("@astrosheep/paseo-ui/theme");
const { PASEO_PREVIEW_THEMES, renderPaseoPreview } = await import("@astrosheep/paseo-ui/preview");

test("PASEO_PREVIEW_THEMES exports valid default dark and light Paseo themes", () => {
  assert.equal(isDarkTheme(PASEO_PREVIEW_THEMES.dark), true);
  assert.equal(isDarkTheme(PASEO_PREVIEW_THEMES.light), false);
  assert.equal(PASEO_PREVIEW_THEMES.dark.colors.surface0, "#181B1A");
  assert.equal(PASEO_PREVIEW_THEMES.light.colors.surface0, "#ffffff");
  assert.equal(PASEO_PREVIEW_THEMES.dark.fontSize.base, 14);
  assert.equal(PASEO_PREVIEW_THEMES.dark.fontSize.content, 15);
  assert.equal(PASEO_PREVIEW_THEMES.dark.fontSize["4xl"], 26);
  assert.equal(PASEO_PREVIEW_THEMES.light.fontSize.code, 12);
});

test("renderPaseoPreview validates mutually exclusive fixtureSource and entryFile", async () => {
  await assert.rejects(
    () => renderPaseoPreview({ resolveDir: ".", outDir: "/tmp/paseo-ui-test-invalid" }),
    /requires either fixtureSource or entryFile/,
  );
  await assert.rejects(
    () =>
      renderPaseoPreview({
        resolveDir: ".",
        outDir: "/tmp/paseo-ui-test-invalid",
        fixtureSource: "export {};",
        entryFile: "./fixture.tsx",
      }),
    /not both/,
  );
});
