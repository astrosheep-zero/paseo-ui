import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  extractDiagnosticLine,
  extractTextBlocks,
  extractToolEnvelope,
  stripToolPrefix,
} from "@astrosheep/paseo-ui/envelope";

test("envelope has zero imports from react, react-native, marked, @getpaseo/plugin, or node:*", () => {
  const files = [
    new URL("../src/envelope/index.ts", import.meta.url),
    new URL("../dist/envelope/index.js", import.meta.url),
    new URL("../dist/envelope/index.d.ts", import.meta.url),
  ];
  const forbidden = /(?:from\s+["']|require\(\s*["']|reference\s+types=["'])(?:react(?:-native)?|marked|@getpaseo\/plugin|node:|node["'])/;
  for (const fileUrl of files) {
    const content = readFileSync(fileUrl, "utf8");
    assert.doesNotMatch(content, forbidden, `forbidden import found in ${fileUrl.pathname}`);
  }
});

test("stripToolPrefix handles mcp__, mcp_, _, ., and / prefixes case-sensitively", () => {
  assert.equal(stripToolPrefix("mcp__keiyaku__spawn", "keiyaku"), "spawn");
  assert.equal(stripToolPrefix("mcp_keiyaku_tools_kanshi", "keiyaku_tools"), "kanshi");
  assert.equal(stripToolPrefix("mcp_keiyaku_tools_debt_add", "keiyaku_tools"), "debt_add");
  assert.equal(stripToolPrefix("keiyaku_verify", "keiyaku"), "verify");
  assert.equal(stripToolPrefix("keiyaku.debt.add", "keiyaku"), "debt.add");
  assert.equal(stripToolPrefix("keiyaku/status", "keiyaku"), "status");
  assert.equal(stripToolPrefix("  mcp__notesoup__notes_read  ", "notesoup"), "notes_read");

  // Case-sensitive on prefix; rejects wrong namespace or empty suffix.
  assert.equal(stripToolPrefix("KEIYAKU_spawn", "keiyaku"), null);
  assert.equal(stripToolPrefix("mcp__other__spawn", "keiyaku"), null);
  assert.equal(stripToolPrefix("mcp_other_spawn", "keiyaku"), null);
  assert.equal(stripToolPrefix("mcp_keiyaku_tools_", "keiyaku_tools"), null);
  assert.equal(stripToolPrefix("keiyaku_", "keiyaku"), null);
  assert.equal(stripToolPrefix("spawn", "keiyaku"), null);
  assert.equal(stripToolPrefix("keiyaku_spawn", ""), null);
});

test("extractTextBlocks joins text blocks and passes strings through", () => {
  assert.equal(extractTextBlocks("plain text"), "plain text");
  assert.equal(
    extractTextBlocks([
      { type: "text", text: "line 1" },
      { type: "image", data: "ignored" },
      { type: "text", text: "line 2" },
    ]),
    "line 1\nline 2",
  );
  assert.equal(extractTextBlocks([{ type: "image", data: "only" }]), undefined);
  assert.equal(extractTextBlocks(42), undefined);
});

test("extractDiagnosticLine prefers line after diagnostic and skips bare disposition labels", () => {
  assert.equal(
    extractDiagnosticLine("refused\ndiagnostic\nregion violation: foo.ts\nextra"),
    "region violation: foo.ts",
  );
  assert.equal(extractDiagnosticLine("failed\nusage\ncannot bind empty terms"), "cannot bind empty terms");
  assert.equal(extractDiagnosticLine("error\n"), "error");
});

test("extractToolEnvelope normalizes Pi, Claude, Codex, and error payloads", () => {
  // Pi: content blocks + details + structuredContent
  const pi = extractToolEnvelope({
    content: [{ type: "text", text: "verified ok" }],
    details: { disposition: "passed", target: "kei/demo" },
    structuredContent: { contractId: "kei/demo", verdict: "passed" },
  });
  assert.equal(pi.isError, false);
  assert.equal(pi.text, "verified ok");
  assert.deepEqual(pi.details, { disposition: "passed", target: "kei/demo" });
  assert.deepEqual(pi.structured, { contractId: "kei/demo", verdict: "passed" });
  assert.equal("errorText" in pi, false);

  // Pi error via isError flag inside output
  const piErr = extractToolEnvelope({
    content: [{ type: "text", text: "failed\ndiagnostic\nmissing lockfile" }],
    isError: true,
  });
  assert.equal(piErr.isError, true);
  assert.equal(piErr.errorText, "missing lockfile");
  assert.equal(piErr.errorFull, "failed\ndiagnostic\nmissing lockfile");

  // Claude: { output } and error.content
  const claudeOk = extractToolEnvelope({ output: '{"id":"debt/1","state":"open"}' });
  assert.equal(claudeOk.isError, false);
  assert.equal(claudeOk.text, '{"id":"debt/1","state":"open"}');
  assert.deepEqual(claudeOk.structured, { id: "debt/1", state: "open" });

  const claudeErr = extractToolEnvelope(undefined, {
    content: [{ type: "text", text: "refused\ncontract is already landed" }],
  });
  assert.equal(claudeErr.isError, true);
  assert.equal(claudeErr.errorText, "contract is already landed");
  assert.equal(claudeErr.errorFull, "refused\ncontract is already landed");

  // Codex: raw string & JSON string
  const codexPlain = extractToolEnvelope("plain codex output");
  assert.equal(codexPlain.isError, false);
  assert.equal(codexPlain.text, "plain codex output");
  assert.equal("structured" in codexPlain, false);

  const codexJson = extractToolEnvelope('{"kind":"contract","phase":"active"}');
  assert.equal(codexJson.isError, false);
  assert.deepEqual(codexJson.structured, { kind: "contract", phase: "active" });

  // String error and Error instance
  const strErr = extractToolEnvelope(null, "usage\nmissing selector");
  assert.equal(strErr.isError, true);
  assert.equal(strErr.errorText, "missing selector");

  const instErr = extractToolEnvelope(null, new Error("boom"));
  assert.equal(instErr.isError, true);
  assert.equal(instErr.errorText, "boom");
});
