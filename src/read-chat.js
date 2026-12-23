// Turns a pasted chat into the versions of the list, and the lines that belong to none.
import { readEntry } from "./entry.js";
import { readMarker, readMessages } from "./message-lines.js";
import { nameKey } from "./names.js";

/** The same for a line in other capitals or decoration, and for "kurang 3" and "kurang 2". */
export const lineKey = (text) => text.toLowerCase().replace(/[^\p{L}]+/gu, "") || text.trim();

/**
 * { versions, otherLines }. A version: { entries, header, footer, inner, sender, emptyCount, lastNumber,
 * isPartial, message }. `inner` are the lines between two names: { after: number of names before it, text }.
 */
export function readChat(text) {
  const versions = [];
  const otherLines = [];
  readMessages(text).forEach((message, index) => {
    const { blocks, gaps } = findBlocks(message);
    const leave = (lines) => otherLines.push(...lines.filter((line) => line !== "").map((line) => ({ text: line, sender: message.sender })));
    if (blocks.length === 0) return leave(gaps[0]);
    const known = new Set(versions.flatMap(({ header }) => header).filter(Boolean).map(lineKey));
    const repeated = findRepeated(gaps);
    blocks.forEach((block, i) => {
      const { header, rest } = splitGap(gaps[i], known, i === 0);
      header.filter(Boolean).forEach((line) => known.add(lineKey(line)));
      if (i === 0) leave(rest);
      else {
        const isFooter = (line) => message.isCopied || line === "" || repeated.has(lineKey(line));
        blocks[i - 1].footer = trimBlank(rest.filter(isFooter));
        leave(rest.filter((line) => !isFooter(line)));
      }
      Object.assign(block, { header, footer: [], sender: message.sender, message: message.isCopied ? index : null });
    });
    const tail = gaps.at(-1);
    const isFooter = (line) => message.isCopied || blocks.length === 1 || line === "" || repeated.has(lineKey(line));
    blocks.at(-1).footer = trimBlank(tail.filter(isFooter));
    leave(tail.filter((line) => !isFooter(line)));
    versions.push(...blocks);
  });
  for (const version of versions) version.isPartial = isPartial(version, versions);
  return { versions, otherLines };
}

// "6. Dodi" alone is one person's own line, not a new list without the first five.
function isPartial({ firstNumber, entries }, versions) {
  if (firstNumber > 1) return true;
  return firstNumber === null && entries.length === 1 && versions.length > 1;
}

// Runs of numbered or bulleted lines, and the lines before, between and after them (always one gap more than blocks).
function findBlocks({ lines, isCopied }) {
  const markers = markBullets(lines.map(readMarker), isCopied);
  const blocks = [];
  const gaps = [];
  let current = null;
  let between = [];
  markers.forEach((marker, i) => {
    const isEntry = marker.kind === "bullet" || (marker.kind === "number" && (!marker.isBare || isNextInLine(marker, current, between, markers, i)));
    if (!isEntry) {
      between.push(lines[i]);
      return;
    }
    const entry = readEntry(marker.rest);
    if (!current || startsNewBlock(marker, entry, current, between, markers, i)) {
      gaps.push(between);
      current = { entries: [], inner: [], emptyCount: 0, firstNumber: marker.number ?? null, lastNumber: 0, isBulleted: marker.kind === "bullet" };
      blocks.push(current);
    } else {
      current.inner.push(...between.filter((line) => line !== "").map((text) => ({ after: current.entries.length, text })));
    }
    between = [];
    current.lastNumber = Math.max(current.lastNumber, marker.number ?? 0);
    if (entry) current.entries.push(entry);
    else current.emptyCount++;
  });
  gaps.push(between);
  for (const block of blocks) if (block.isBulleted) block.lastNumber = block.entries.length + block.emptyCount;
  return dropEmptyBlocks(blocks, gaps);
}

// A run of empty numbers without a single name is no version. Its lines are still not lost.
function dropEmptyBlocks(blocks, gaps) {
  const kept = { blocks: [], gaps: [gaps[0]] };
  blocks.forEach((block, i) => {
    if (block.entries.length > 0) {
      kept.blocks.push(block);
      kept.gaps.push(gaps[i + 1]);
    } else kept.gaps[kept.gaps.length - 1] = [...kept.gaps.at(-1), ...gaps[i + 1]];
  });
  return kept;
}

// "3 Sari" without a dot counts only where a third name is expected.
function isNextInLine({ number }, current, between, markers, i) {
  if (current && !current.isBulleted) {
    if (number === current.lastNumber + 1) return true;
    // Two people took the same number, or one was skipped.
    if (between.length === 0 && (number === current.lastNumber || number === current.lastNumber + 2)) return true;
  }
  const next = markers.slice(i + 1).filter(({ kind }) => kind !== "blank").slice(0, 3).find(({ kind }) => kind === "number");
  return number === 1 && next?.number === 2; // a line of text may stand between the two
}

function startsNewBlock(marker, entry, current, between, markers, i) {
  if ((marker.kind === "bullet") !== current.isBulleted) return true;
  const hasTextBetween = between.some((line) => line !== "");
  const isFirstAgain = entry && current.entries.length > 0 && nameKey(entry.name) === nameKey(current.entries[0].name);
  if (current.isBulleted) return hasTextBetween || (between.length > 0 && Boolean(isFirstAgain));
  if (marker.number > current.lastNumber) return false;
  if (marker.number > 1) return hasTextBetween;
  const isEveryOne = current.lastNumber === 1 && between.length === 0 && !isFirstAgain && markers[i + 1]?.number !== 2;
  return !isEveryOne; // some people number every line with 1
}

// Bullets are names, unless they describe the list ("- Tempat: GOR") or belong to a numbered one. One message
// has one style. A paste without senders can hold versions in both, so there only bullets right at the numbers count.
function markBullets(markers, isCopied) {
  const numbered = new Set(markers.filter(({ kind, isBare, rest }) => kind === "number" && !(isBare && rest === "")).map(({ rest }) => readEntry(rest)).filter(Boolean).map(({ name }) => nameKey(name)));
  const result = [...markers];
  for (let start = 0; start < markers.length; start++) {
    if (markers[start].kind !== "bullet") continue;
    let end = start;
    while (end + 1 < markers.length && markers[end + 1].kind === "bullet") end++;
    const run = markers.slice(start, end + 1);
    const isDescription = run.every(({ rest }) => /^[^:]{2,20}:\s*\S/.test(rest));
    const names = run.map(({ rest }) => readEntry(rest)).filter(Boolean).map(({ name }) => nameKey(name));
    const isAtNumbers = markers[start - 1]?.kind === "number" || markers.slice(end + 1).find(({ kind }) => kind !== "blank")?.kind === "number";
    const isOther = numbered.size > 0 && !names.some((key) => numbered.has(key));
    if (isDescription || (isOther && (isCopied || isAtNumbers))) {
      for (let i = start; i <= end; i++) result[i] = { kind: "text" };
    }
    start = end;
  }
  return result;
}

// The title starts at a line that was a title before. Without one, it is the last paragraph above the list.
function splitGap(gap, known, isFirst) {
  const start = gap.findIndex((line) => line !== "" && known.has(lineKey(line)));
  if (start >= 0) return { header: trimBlank(gap.slice(start)), rest: gap.slice(0, start) };
  if (isFirst) return { header: trimBlank(gap), rest: [] };
  const lines = trimBlank(gap);
  const cut = lines.lastIndexOf("") + 1;
  return { header: lines.slice(cut), rest: lines.slice(0, cut) };
}

function findRepeated(gaps) {
  const seen = new Map();
  for (const gap of gaps.slice(1)) for (const key of new Set(gap.filter(Boolean).map(lineKey))) seen.set(key, (seen.get(key) ?? 0) + 1);
  return new Set([...seen].filter(([, count]) => count > 1).map(([key]) => key));
}

function trimBlank(lines) {
  const first = lines.findIndex((line) => line !== "");
  if (first < 0) return [];
  let last = lines.length;
  while (lines[last - 1] === "") last--;
  return lines.slice(first, last);
}
