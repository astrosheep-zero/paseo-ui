export interface ToolEnvelope {
  readonly text?: string;
  readonly structured?: Record<string, unknown>;
  readonly details?: Record<string, unknown>;
  readonly isError: boolean;
  readonly errorText?: string;
  readonly errorFull?: string;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function tryParseJsonObject(text: string): Record<string, unknown> | undefined {
  const trimmed = text.trim();
  if (!trimmed.startsWith("{")) return undefined;
  try {
    return asRecord(JSON.parse(trimmed));
  } catch {
    return undefined;
  }
}

/**
 * Strip `mcp__<ns>__`, `mcp_<ns>_`, `<ns>_`, `<ns>.`, or `<ns>/` (case-sensitive on prefix)
 * and return the non-empty suffix, or `null` if unmatched.
 */
export function stripToolPrefix(rawName: string, namespace: string): string | null {
  if (!namespace) return null;
  const trimmed = rawName.trim();
  const prefixes = [
    `mcp__${namespace}__`,
    `mcp_${namespace}_`,
    `${namespace}_`,
    `${namespace}.`,
    `${namespace}/`,
  ];
  for (const prefix of prefixes) {
    if (trimmed.startsWith(prefix)) {
      const suffix = trimmed.slice(prefix.length);
      return suffix.length > 0 ? suffix : null;
    }
  }
  return null;
}

/**
 * Extract joined text from MCP/Pi `{ type: "text", text }` content block arrays or raw strings.
 */
export function extractTextBlocks(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return undefined;
  const parts: string[] = [];
  for (const entry of value) {
    const block = asRecord(entry);
    if (block?.type === "text" && typeof block.text === "string") {
      parts.push(block.text);
    }
  }
  return parts.length > 0 ? parts.join("\n") : undefined;
}

const BARE_DISPOSITION_HEADER = /^(?:usage|failed|refused|invalid|error)$/i;

/**
 * Extract the primary diagnostic or reason line from structured error text,
 * preferring the line after a `diagnostic` header and skipping bare disposition labels.
 */
export function extractDiagnosticLine(raw: string): string {
  const lines = raw
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) return raw.trim();
  const diagnosticIndex = lines.findIndex((line) => line.toLowerCase() === "diagnostic");
  if (diagnosticIndex >= 0) {
    const nextLine = lines[diagnosticIndex + 1];
    if (nextLine !== undefined) return nextLine;
  }
  return lines.find((line) => !BARE_DISPOSITION_HEADER.test(line)) ?? lines[0]!;
}

function extractErrorPayload(error: unknown): { readonly full?: string; readonly present: boolean } {
  if (error === undefined || error === null) return { present: false };
  if (typeof error === "string") {
    const full = nonEmptyString(error);
    return full !== undefined ? { full, present: true } : { present: true };
  }
  if (error instanceof Error) {
    const full = nonEmptyString(error.message);
    return full !== undefined ? { full, present: true } : { present: true };
  }
  const rec = asRecord(error);
  if (!rec) return { present: true };
  const fromBlocks = extractTextBlocks(rec.content);
  const full =
    (fromBlocks !== undefined ? nonEmptyString(fromBlocks) : undefined) ??
    nonEmptyString(rec.message) ??
    nonEmptyString(rec.error) ??
    nonEmptyString(rec.detail) ??
    nonEmptyString(rec.output);
  return full !== undefined ? { full, present: true } : { present: true };
}

/**
 * Normalize Paseo cross-provider tool results:
 * - Pi: `{ content, details, structuredContent, isError }`
 * - Claude: `{ output }` and `error` (`string | { content, message }`)
 * - Codex: raw string or JSON object string
 */
export function extractToolEnvelope(output: unknown, error?: unknown): ToolEnvelope {
  let text: string | undefined;
  let structured: Record<string, unknown> | undefined;
  let details: Record<string, unknown> | undefined;
  let outputIsError = false;

  if (typeof output === "string") {
    text = output;
    structured = tryParseJsonObject(output);
  } else {
    const rec = asRecord(output);
    if (rec) {
      details = asRecord(rec.details);
      text =
        extractTextBlocks(rec.content) ??
        (typeof rec.text === "string" ? rec.text : undefined) ??
        (typeof rec.output === "string" ? rec.output : undefined);
      structured =
        asRecord(rec.structuredContent) ??
        (text !== undefined ? tryParseJsonObject(text) : undefined);
      outputIsError = rec.isError === true || details?.isError === true;
    }
  }

  const errorPayload = extractErrorPayload(error);
  const isError = outputIsError || errorPayload.present;
  const errorFull =
    errorPayload.full ??
    (isError && text !== undefined ? nonEmptyString(text) : undefined);
  const errorText = errorFull !== undefined ? extractDiagnosticLine(errorFull) : undefined;

  return {
    ...(text !== undefined ? { text } : {}),
    ...(structured !== undefined ? { structured } : {}),
    ...(details !== undefined ? { details } : {}),
    isError,
    ...(errorText !== undefined ? { errorText } : {}),
    ...(errorFull !== undefined ? { errorFull } : {}),
  };
}
