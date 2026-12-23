// The headings that cut one list into sections: "Pemain", "Cadangan (maks 3)", "Tim A".
import { withoutEmoji } from "./names.js";

const NOT = "tidak|tdk|gak|ga|gk|nggak|ngga|enggak|engga|belum|blm|blom";
const PARTS = "pemain(?: inti| utama)?|inti|starter|players?|(?:pemain )?(?:cadangan|cadangn|cad)(?: pemain)?|reserves?|subs?|kiper|keeper|gk|penjaga gawang"
  + "|waiting ?list|waiting|wl|daftar tunggu|(?:daftar )?antri(?:an)?|(?:daftar )?antrean|izin|ijin|sakit|alpa|absen|ragu(?: ragu)?|masih ragu|mungkin|nyusul|menyusul"
  + "|dewasa|anak(?: anak)?|balita|bayi|putra|putri|cowok|cewek|cowo|cewe|pria|wanita|laki laki|perempuan|bapak bapak|bapak|ibu ibu|ibu"
  + "|panitia|peserta(?: tambahan)?|tambahan|penonton|suporter|supporter|official|wasit|pelatih|driver|sopir|penumpang|tamu|konfirmasi|pengurus|anggota|warga";
const ANSWERS = `(?:(?:${NOT}|sudah|udah|sdh|bisa) )?(?:hadir|ikut|bisa|bs|datang|dateng|lunas|bayar|main|nonton|transfer|konfirmasi)`;
const PART = new RegExp(`^(?:(?:list|daftar|nama|yang|yg) )*(?:(${PARTS})|(${ANSWERS}))$`);
const GROUP = /^(?:tim|team|grup|group|regu|kelompok|mobil|motor|bus|bis|meja|kamar|sesi|shift|kloter|gelombang|lapangan|lap|court|kelas|batch|ronde|babak|bagian|tenda|perahu) [\p{L}\p{N}]+(?: [\p{L}\p{N}]+)?$/u;
const DAY = /\b(?:senin|selasa|rabu|kamis|jumat|sabtu|minggu|ahad|besok|malam|pagi|sore|siang|futsal|badminton|arisan)\b/;
const COUNT = /[\s:,-]*(?:\b(?:maks|maksimal|max|maximal|maximum|kuota|quota|slot|limit|isi)\b[^\d]{0,12}\d+.*|\d+\s*(?:orang|org|pemain|peserta|nama|slot|seat|kursi|tempat)|\d+\s*[/-]\s*\d+)\s*$/i;
const EDGES = /^[\s=#•>–—-]+|[\s:=.–—-]+$/g;
const OFTEN_BOTH = /^(?:sesi|shift|kloter|gelombang|batch|ronde|babak|lapangan|lap|court)\d/;
const SAME = [[/^(?:list|daftar|nama|yang|yg) (?!tunggu)/, ""], [new RegExp(`^(?:${NOT}) `), "tidak "], [/^pemain (?:inti|utama)$|^inti$|^starter$|^players?$/, "pemain"], [/^.*\bcad(?:angan|angn)?\b.*$|^reserves?$|^subs?$/, "cadangan"], [/^(?:keeper|gk|penjaga gawang)$/, "kiper"], [/^(?:waiting ?list|waiting|wl|daftar tunggu|(?:daftar )?antri(?:an)?|(?:daftar )?antrean)$/, "waiting list"], [/^anak anak$/, "anak"]];
const RESERVE = /^(?:.*\/)?(?:cadangan|waitinglist|tidak.*|izin|ijin|sakit|alpa|absen|ragu.*|masihragu|mungkin)$/;

/** What a heading says, without marks, emoji and the number of places. */
export const cleanLabel = (line) => withoutEmoji(line).replace(/[*_~]/g, "").replace(/\s*[([].*?[)\]]/g, "").replace(EDGES, "").replace(COUNT, "").replace(EDGES, "").trim();

const wordsOf = (label) => label.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export const labelKey = (label) => wordsOf(label).replace(/ /g, "");

/** { key, label, kind: "part" | "group", isClear } for a line that can only be a heading, or null. */
export function readLabel(line) {
  if (line === "" || line.length > 60) return null;
  const label = cleanLabel(line);
  const words = wordsOf(label);
  const part = words.match(PART);
  if (part) {
    const key = SAME.reduce((text, [pattern, to]) => text.replace(pattern, to), words).replace(/ /g, "");
    // "hadir" alone can also be somebody's answer.
    return { key, label, kind: "part", isClear: Boolean(part[1]) || /:\W*$|^\*.*\*$/.test(line) };
  }
  if (GROUP.test(words) && !DAY.test(words) && !/[,?!]/.test(label)) return { key: words.replace(/^team /, "tim ").replace(/ /g, ""), label, kind: "group", isClear: false };
  return null;
}

/** True where one person can well stand in two sections. */
export const isForBoth = (key) => OFTEN_BOTH.test(key);

/** True for the sections where people stand who do not take a place. */
export const isReserve = (key) => RESERVE.test(key);

/**
 * The heading right above a list: { start, key, label, parent }, or null. "Tim A" above "Pemain" belongs to it,
 * and goes on for the "Cadangan" that follows.
 */
export function findHeading(lines, parent = null) {
  const last = lines.findLastIndex((line) => line !== "");
  if (last < 0) return null;
  const top = lines.lastIndexOf("", last) + 1;
  for (let i = last; i >= Math.max(top, last - 2); i--) {
    const label = readLabel(lines[i]);
    if (!label) continue;
    if (label.kind === "group") return { start: i, key: label.key, label: label.label, parent: label };
    const above = lines.findLastIndex((line, index) => index < i && line !== "");
    const group = above >= 0 ? readLabel(lines[above]) : null;
    const owner = group?.kind === "group" ? group : parent;
    return {
      start: group?.kind === "group" ? above : i,
      key: owner ? `${owner.key}/${label.key}` : label.key,
      label: owner ? `${owner.label}, ${label.label}` : label.label,
      parent: owner,
    };
  }
  return null;
}
