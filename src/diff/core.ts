export type TextEdit = Readonly<{ oldText: string; newText: string }>;
export type DiffLineKind = "context" | "add" | "remove";
export type DiffLine = Readonly<{ kind: DiffLineKind; text: string }>;
export type DiffHunk = Readonly<{ lines: readonly DiffLine[]; added: number; removed: number }>;
export type DiffResult = Readonly<{ hunks: readonly DiffHunk[]; added: number; removed: number }>;

const MAX_LCS_CELLS = 250_000;

function splitLines(text: string): string[] {
  return text === "" ? [] : text.replace(/\r\n?/g, "\n").split("\n");
}

export function diffLines(oldText: string, newText: string): DiffHunk {
  const oldLines = splitLines(oldText);
  const newLines = splitLines(newText);
  const lines: DiffLine[] = [];
  let start = 0;
  let oldEnd = oldLines.length;
  let newEnd = newLines.length;
  while (start < oldEnd && start < newEnd && oldLines[start] === newLines[start]) {
    lines.push({ kind: "context", text: oldLines[start++] });
  }
  while (oldEnd > start && newEnd > start && oldLines[oldEnd - 1] === newLines[newEnd - 1]) {
    oldEnd--;
    newEnd--;
  }

  let added = 0;
  let removed = 0;
  let oldPos = start;
  let newPos = start;
  function emitChanges(oldUntil: number, newUntil: number) {
    removed += oldUntil - oldPos;
    added += newUntil - newPos;
    while (oldPos < oldUntil) lines.push({ kind: "remove", text: oldLines[oldPos++] });
    while (newPos < newUntil) lines.push({ kind: "add", text: newLines[newPos++] });
  }

  const m = oldEnd - start;
  const n = newEnd - start;
  if (m > 0 && n > 0 && m * n <= MAX_LCS_CELLS) {
    // Each cell is the LCS length of the remaining suffixes of the changed middle.
    const stride = n + 1;
    const lcs = new Uint32Array((m + 1) * stride);
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        const cell = i * stride + j;
        lcs[cell] = oldLines[start + i] === newLines[start + j]
          ? 1 + lcs[cell + stride + 1]
          : Math.max(lcs[cell + stride], lcs[cell + 1]);
      }
    }

    // Emit each unmatched span only after finding its end so removals always come first.
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (oldLines[start + i] === newLines[start + j]) {
        emitChanges(start + i, start + j);
        lines.push({ kind: "context", text: oldLines[oldPos++] });
        newPos++;
        i++;
        j++;
      } else if (lcs[(i + 1) * stride + j] >= lcs[i * stride + j + 1]) {
        i++;
      } else {
        j++;
      }
    }
  }

  // Emit the tail, or the entire middle if LCS was skipped.
  emitChanges(oldEnd, newEnd);
  for (let i = oldEnd; i < oldLines.length; i++) {
    lines.push({ kind: "context", text: oldLines[i] });
  }
  return { lines, added, removed };
}

export function diffEdits(edits: readonly TextEdit[]): DiffResult {
  let added = 0;
  let removed = 0;
  const hunks = edits.map(({ oldText, newText }) => {
    const hunk = diffLines(oldText, newText);
    added += hunk.added;
    removed += hunk.removed;
    return hunk;
  });
  return { hunks, added, removed };
}
