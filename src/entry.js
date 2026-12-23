// One place in the list: the name, and the note behind it.
import { saysCancel } from "./cancel-words.js";
import { withoutEmoji } from "./names.js";

const UNITS = "porsi|orang|org|pcs|pc|box|dus|bungkus|bks|kg|kilo|lembar|tiket|seat|kursi|anak|dewasa|pax|set|pasang|biji|buah|kotak|cup|gelas|botol|motor|mobil|rb|ribu|k|jt|juta|hari|malam|jam|slot|unit|ekor|pak|loyang|toples";
/** "3 orang" and "20 Desember" are amounts and dates, not the third name. */
export const COUNTED = new RegExp(`^(?:${UNITS}|jan|januari|feb|februari|mar|maret|apr|april|mei|jun|juni|jul|juli|agu|agt|agustus|sep|sept|september|okt|oktober|nov|november|des|desember|menit|minggu|bulan|tahun|x|lagi|besar|nama|peserta|pemain|tempat|tim)(?![\\p{L}\\p{N}])`, "iu");

const STATUS = "✅☑✔❌❎✖🚫💰💵💸🆗⏳";
const NOTE_WORDS = "lunas|sudah|udah|dah|sdh|udh|belum|blm|blom|bayar|tf|transfer|dp|cash|cancel|batal|mundur|ga jadi|gak jadi|nggak jadi|tidak jadi|ga bisa|gak bisa|ga ikut|gak ikut|tidak ikut|hadir|ikut|nyusul|otw|ok|oke|done|fix|izin|ijin|telat|bawa|pesan|pinjam|titip|sekeluarga|plus";

// Where a note can start. The first letter never starts one.
const NOTE_STARTS = [
  /[([{:,;|=/]/u,
  /\s[-–—>]|[-–—]\s/u,
  /\+\s?\d/u,
  /\s(?:x\s?\d+|\d+\s?x)(?![\p{L}\p{N}])/iu,
  new RegExp(`\\s\\d+(?:[.,/]\\d+)?\\s?(?:${UNITS})(?![\\p{L}\\p{N}])`, "iu"),
  new RegExp(`\\s(?:${NOTE_WORDS})(?![\\p{L}\\p{N}])`, "iu"),
  new RegExp(`[${STATUS}]`, "u"),
];
const DECORATION = new RegExp(`(?![${STATUS}])[\\p{Extended_Pictographic}\\u{1F3FB}-\\u{1F3FF}\\u200d\\ufe0f]`, "gu");

const isEmptyPlace = (text) => /^[\s.…_\-–—?*:~()]*$/.test(text) || /^\(?\s*kosong\s*\)?$/i.test(text);

/** { text, name, note, isCancelled }, or null for a place that is not taken. */
export function readEntry(text) {
  if (isEmptyPlace(text)) return null;
  const plain = text.replace(/[*~]/g, "").replace(/^\s*_|_\s*$/g, "").trim();
  const start = findNote(plain);
  const name = withoutEmoji(plain.slice(0, start)).replace(/[\s\-–—:,;.=>/|]+$/u, "");
  const note = plain.slice(start).replace(DECORATION, "").replace(/^[\s\-–—:,;=|/>]+/u, "").replace(/\s+/g, " ").trim();
  return {
    text: text.trim() === "" ? "" : text,
    name: name || plain,
    note: name ? note : "",
    isCancelled: /~[^~]+~/.test(text) || /[❌❎✖🚫]/u.test(text) || saysCancel(note),
  };
}

function findNote(plain) {
  const starts = NOTE_STARTS.map((pattern) => {
    const index = plain.slice(1).search(pattern);
    return index < 0 ? plain.length : index + 1;
  });
  return Math.min(...starts);
}

/** The same for notes that differ only in capitals, spaces and dots. */
export const noteKey = (note) => note.toLowerCase().replace(new RegExp(`[^\\p{L}\\p{N}+${STATUS}]+`, "gu"), "");
