// Turns a pasted chat into the versions of the list, and the lines that belong to none.
import { readEntry } from "./entry.js";
import { readMarker, readMessages } from "./message-lines.js";
import { nameKey } from "./names.js";
import { splitLines } from "./one-line.js";
import { cleanLabel, findHeading, labelKey, readLabel } from "./sections.js";
import { readTimes } from "./time-order.js";

/** The same for a line in other capitals or decoration, and for "kurang 3" and "kurang 2". */
export const lineKey = (text) => text.toLowerCase().replace(/[^\p{L}]+/gu, "") || text.trim();

/**
 * { versions, otherLines, isReordered }. A version: { entries, sections, title, header, footer, inner, sender, isPartial, message }.
 * `header` is everything above the first name, `title` the same without the heading of the first section. `inner` are
 * the lines between two names: { after: number of names before it, text }.
 * A section: { key, label, isKnown, heading, start, count, inner, emptyCount, firstNumber, lastNumber }.
 */
export function readChat(text) {
  const versions = [];
  const otherLines = [];
  const known = new Set(); // titles
  readMessages(text).forEach((message, index) => {
    const { isCopied, sender, stamp } = message;
    const leave = (lines) => otherLines.push(...lines.filter((line) => line !== "").map((line) => ({ text: line, sender })));
    const { blocks, gaps } = addBareHeadings(findBlocks({ lines: splitLines(message.lines), isCopied }));
    if (blocks.length === 0) return leave(message.lines);
    const repeated = findRepeated(gaps);
    const isFooter = (line) => isCopied || line === "" || repeated.has(lineKey(line));
    const found = [];
    blocks.forEach((block, i) => {
      const current = found.at(-1);
      if (current && !startsNewVersion(block, gaps[i], current, isCopied, known)) return addSection(current, block, gaps[i]);
      const { header, rest } = splitGap(gaps[i], known, i === 0);
      if (current) {
        current.footer = trimBlank(rest.filter(isFooter));
        leave(rest.filter((line) => !isFooter(line)));
      } else leave(rest);
      const version = createVersion(block, header);
      version.title.filter(Boolean).forEach((line) => known.add(lineKey(line)));
      found.push(Object.assign(version, { sender, stamp, message: isCopied ? index : null }));
    });
    const isLastFooter = (line) => found.length === 1 || isFooter(line);
    found.at(-1).footer = trimBlank(gaps.at(-1).filter(isLastFooter));
    leave(gaps.at(-1).filter((line) => !isLastFooter(line)));
    for (const version of found) {
      settleGroup(version);
      if (version.entries.length > 0) versions.push(version);
      else leave([...version.header, ...version.sections.slice(1).flatMap(({ heading }) => heading), ...version.footer]);
    }
  });
  for (const version of versions) version.isPartial = isPartial(version, versions);
  const times = readTimes(versions.map(({ stamp }) => stamp));
  const ordered = times ? versions.map((version, i) => ({ version, time: times[i] })).sort((a, b) => a.time - b.time).map(({ version }) => version) : versions;
  return { versions: ordered, otherLines, isReordered: ordered.some((version, i) => version !== versions[i]) };
}

// ---- Sections ---------------------------------------------------------------------

function createVersion(block, header) {
  const heading = findHeading(header);
  const start = heading?.start ?? header.length;
  const version = { entries: [], sections: [], inner: [], header, title: header.slice(0, start), footer: [], parent: heading?.parent ?? null };
  putSection(version, block, { key: heading?.key ?? "", label: heading?.label ?? "", group: heading?.parent ?? null, isKnown: Boolean(heading), heading: header.slice(start) });
  return version;
}

function addSection(version, block, gap) {
  const heading = findHeading(gap, version.parent);
  const lines = trimBlank(gap);
  const label = heading?.label ?? cleanLabel(lines[lines.lastIndexOf("") + 1] ?? "");
  version.parent = heading?.parent ?? version.parent;
  putSection(version, block, { key: heading?.key ?? (labelKey(label) || `#${version.sections.length}`), label, group: heading?.parent ?? null, isKnown: Boolean(heading), heading: [...(gap[0] === "" ? [""] : []), ...lines] });
  // "Makan siang / Nasi goreng" above the first names and "Mie ayam" above the next: the last line names the first section.
  const [first] = version.sections;
  const above = version.title.filter(Boolean);
  const firstWord = (text) => cleanLabel(text).toLowerCase().split(" ")[0];
  if (first.label === "" && above.length > 1 && (!heading || firstWord(above.at(-1)) === firstWord(label))) first.label = cleanLabel(above.at(-1));
}

// "Tim A" only has to be said where there is a "Tim B". A single "Lapangan 2" above the names belongs to the title.
function settleGroup({ sections }) {
  const groups = new Set(sections.map(({ group }) => group?.key).filter(Boolean));
  const keys = sections.map(({ key, group }, i) => (group && key !== group.key ? key.slice(group.key.length + 1) : group && i === 0 ? "" : key));
  if (groups.size !== 1 || sections.length === 1 || new Set(keys).size < keys.length) return;
  sections.forEach((section, i) => {
    if (section.group && section.key !== section.group.key) section.label = section.label.slice(section.group.label.length + 2);
    section.key = keys[i];
  });
}

function putSection(version, block, section) {
  const start = version.entries.length;
  const inner = block.inner.map(({ after, text }) => ({ after: after + start, text }));
  const { emptyCount, firstNumber, lastNumber } = block;
  version.sections.push({ ...section, start, count: block.entries.length, inner, emptyCount, firstNumber, lastNumber });
  version.entries.push(...block.entries);
  version.inner.push(...inner);
}

// What stands together in one message is one list. It starts again where its title or a heading comes back.
// Without senders nobody can see where a message ends: there only the usual headings go on with the same list.
function startsNewVersion(block, gap, { title, sections, entries, parent }, isCopied, known) {
  const heading = findHeading(gap, parent);
  const above = gap.slice(0, heading?.start).filter(Boolean);
  const titles = isCopied ? new Set(title.filter(Boolean).map(lineKey)) : known;
  if (above.some((line) => titles.has(lineKey(line)))) return true;
  const hasKey = (key) => sections.some((section) => section.key === key);
  if (heading) return hasKey(heading.key) || (!isCopied && gap[0] === "" && Boolean(gap[heading.start - 1]));
  if (!isCopied) return true;
  if (above.length > 0) return hasKey(labelKey(cleanLabel(trimBlank(gap)[trimBlank(gap).lastIndexOf("") + 1])));
  const names = new Set(entries.map(({ name }) => nameKey(name)));
  const same = block.entries.filter(({ name }) => names.has(nameKey(name))).length;
  return same > 0 && same >= Math.min(names.size, block.entries.length) / 2;
}

// "Cadangan:" with nothing below it is a section where nobody stands yet.
function addBareHeadings({ blocks, gaps }) {
  const result = { blocks: [], gaps: [] };
  gaps.forEach((gap, i) => {
    let rest = gap;
    const own = i < blocks.length ? findHeading(gap)?.start ?? gap.length : gap.length;
    if (blocks.length > 0) {
      for (let line = 0, cut = 0; line < own; line++) {
        const isAlone = !gap[line + 1] || line + 1 === own || Boolean(readLabel(gap[line + 1]));
        if (!isAlone || !readLabel(gap[line])?.isClear) continue;
        result.gaps.push(gap.slice(cut, line + 1));
        result.blocks.push({ entries: [], inner: [], emptyCount: 0, firstNumber: null, lastNumber: 0 });
        cut = line + 1;
        rest = gap.slice(cut);
      }
    }
    result.gaps.push(rest);
    if (i < blocks.length) result.blocks.push(blocks[i]);
  });
  return result;
}

// "6. Dodi" alone is one person's own line, not a new list without the first five.
function isPartial({ sections, entries }, versions) {
  if (sections.length > 1) return false;
  const [{ firstNumber }] = sections;
  if (firstNumber > 1) return true;
  return firstNumber === null && entries.length === 1 && versions.length > 1;
}

// Runs of numbered or bulleted lines, and the lines before, between and after them (always one gap more than blocks).
function findBlocks({ lines, isCopied }) {
  const markers = markBullets(lines, isCopied);
  const blocks = [];
  const gaps = [];
  let current = null;
  let between = [];
  markers.forEach((marker, i) => {
    const isEntry = marker.kind === "bullet" || (marker.kind === "number" && (!marker.isBare || isNextInLine(marker, current, between, markers, lines, i)));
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

// A run of empty numbers without a single name is no version, unless it has a heading. Its lines are still not lost.
function dropEmptyBlocks(blocks, gaps) {
  const kept = { blocks: [], gaps: [gaps[0]] };
  blocks.forEach((block, i) => {
    if (block.entries.length > 0 || findHeading(gaps[i])) {
      kept.blocks.push(block);
      kept.gaps.push(gaps[i + 1]);
    } else kept.gaps[kept.gaps.length - 1] = [...kept.gaps.at(-1), ...gaps[i + 1]];
  });
  return kept;
}

// "3 Sari" without a dot counts only where a third name is expected.
function isNextInLine({ number }, current, between, markers, lines, i) {
  // Alone in its section: a heading right above it, or right below.
  if (number === 1 && (findHeading(between) || readLabel(lines.slice(i + 1).find((line) => line !== "") ?? ""))) return true;
  if (current && !current.isBulleted) {
    if (number === current.lastNumber + 1) return true;
    // Two people took the same number, or one was skipped.
    if (between.length === 0 && (number === current.lastNumber || number === current.lastNumber + 2)) return true;
  }
  const next = markers.slice(i + 1).filter(({ kind }) => kind !== "blank").slice(0, 3).find(({ kind }) => kind === "number");
  return number === 1 && next?.number === 2; // a line of text may stand between the two
}

function startsNewBlock(marker, entry, current, between, markers, i) {
  if ((marker.kind === "bullet") !== current.isBulleted || findHeading(between)) return true;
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
function markBullets(lines, isCopied) {
  const markers = lines.map(readMarker);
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
    const hasHeading = Boolean(findHeading(lines.slice(0, start)));
    if (hasHeading && !isDescription) {
      start = end;
      continue;
    }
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
