// When two written names are one person, and when that has to be asked.

const TITLES = new Set("pak bu bapak ibu mas mbak mba kak kakak bang abang om tante pakde bude ust ustadz dr mr mrs teh kang cak ko koh ci cik h hj".split(" "));
const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u200d\ufe0f\u20e3]/gu;

export const withoutEmoji = (text) => text.replace(EMOJI, " ").replace(/\s+/g, " ").trim();
const wordsOf = (name) => name.normalize("NFKC").toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

/** The same for every way to write one name with capitals, spaces, dots and emoji. */
export const nameKey = (name) => wordsOf(name).join("") || name.replace(/[\s\ufe0f]/g, "");

/** The words that make the name, without "Pak" or "Bu" in front. */
export function coreWords(name) {
  const words = wordsOf(name);
  const start = words.findIndex((word) => !TITLES.has(word));
  return start > 0 ? words.slice(start) : words;
}

/** True for "Budi" and "Budi S" or a near typo. Only a reason to ask. */
export function isMaybeSame(a, b) {
  const [left, right] = [coreWords(a), coreWords(b)];
  if (left.length === 0 || right.length === 0) return false;
  const [leftDigits, rightDigits] = [left, right].map((words) => words.filter((word) => /\d/.test(word)).join(" "));
  if (leftDigits && rightDigits && leftDigits !== rightDigits) return false;
  if (left.join("") === right.join("")) return true;
  if (left.length > 2 && right.length > 2 && left[0] === right[0] && left[1] === right[1]) return true; // "Budi mie ayam", "Budi mie goreng"
  return left.length <= right.length ? fitsInto(left, right) : fitsInto(right, left);
}

// Every word of the short name is found in the long one, in the same order, and one of them clearly.
function fitsInto(short, long) {
  let from = 0;
  let isClear = false;
  for (const word of short) {
    let found = -1;
    for (let i = from; i < long.length && found < 0; i++) if (compareWords(word, long[i]) > 0) found = i;
    if (found < 0) return false;
    isClear ||= compareWords(word, long[found]) === 2;
    from = found + 1;
  }
  return isClear;
}

// 2: clearly alike, 1: could be an initial, 0: different.
function compareWords(a, b) {
  if (a === b) return a.length > 1 ? 2 : 1;
  if (/\d/.test(a + b)) return 0;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (long.startsWith(short)) return short.length >= 3 ? 2 : 1;
  if (short.length < 4 || a[0] !== b[0]) return 0;
  return distance(a, b) <= (short.length >= 7 ? 2 : 1) ? 2 : 0;
}

// Letters added, left out, changed, or swapped with the next one.
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  let before = [];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    [before, row] = [row, next];
  }
  return row[b.length];
}
