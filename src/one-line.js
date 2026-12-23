// "1. Andi 2. Budi 3. Sari" on one line becomes three lines, but only when the numbers clearly go on.
import { COUNTED } from "./entry.js";
import { readLabel } from "./sections.js";

const MARK = /(^|[\s,;|/])(?:(\d{1,3})([.)])(?!\d)|((?:\d\ufe0f?\u20e3)+)\.?)/gu;
const BEFORE_OTHER_NUMBER = /(?:^|[^\p{L}])(?:rt|rw|no|nomor|nomer|blok|kelas|jam|pukul|lantai|meja|kamar|gang|gg|level|versi|umur|usia|tgl|tanggal|size|ukuran)\.?\s*$|[+x&]\s*$/iu;

export const splitLines = (lines) => lines.flatMap((line, i) => splitLine(line, lines.slice(i + 1).find((other) => other !== "") ?? ""));

function splitLine(line, next) {
  const marks = [...line.matchAll(MARK)].map((match) => ({ start: match.index + match[1].length, end: match.index + match[0].length, number: Number(match[2] ?? match[4].replace(/\D/g, "")) }));
  if (marks.length === 0) return [line];
  const before = line.slice(0, marks[0].start).trim();
  const isHeading = before !== "" && Boolean(readLabel(before));
  if (before !== "" && !(marks[0].number === 1 && (isHeading || /^\D{2,40}:$/.test(before)))) return [line];
  const taken = [marks[0]];
  for (const mark of marks.slice(1)) {
    const previous = taken.at(-1);
    if (mark.number !== previous.number + 1) continue;
    const between = line.slice(previous.end, mark.start);
    if (BEFORE_OTHER_NUMBER.test(between) || COUNTED.test(line.slice(mark.end).trimStart())) continue;
    taken.push(mark);
  }
  const parts = taken.map((mark, i) => line.slice(mark.start, taken[i + 1]?.start).replace(/[\s,;|/]+$/, ""));
  const names = taken.filter((mark, i) => /[\p{L}\p{Extended_Pictographic}]/u.test(line.slice(mark.end, taken[i + 1]?.start)));
  const isList = names.length > 1 || (isHeading && names.length === 1);
  // When the next line has that number too, it was no second person here.
  const nextNumber = Number(next.match(/^(\d{1,3})(?:[.)]|\s)/)?.[1] ?? 0);
  if (!isList || (taken.length > 1 && nextNumber > 1 && nextNumber <= taken.at(-1).number)) return [line];
  return before === "" ? parts : [before, ...parts];
}
