// From copied text to messages, and from a line to its number or bullet.
import { COUNTED } from "./entry.js";

const STAMP = String.raw`(?=[^\]a-z]*\d[.:]\d\d)(?=[^\]a-z]*\d\/\d)[\d/.:,\s]+(?:[ap]\.?m\.?)?`;
const IN_BRACKETS = new RegExp(String.raw`^\[(${STAMP})\]\s*(.*)$`, "i");
const WITH_DASH = new RegExp(String.raw`^(${STAMP})\s+[-–]\s+(.*)$`, "i");

/** Messages with their sender and time. Text without WhatsApp's prefixes is one message without a sender. */
export function readMessages(text) {
  const messages = [];
  for (const raw of cleanText(text).split("\n")) {
    const [, stamp, rest] = raw.match(IN_BRACKETS) ?? raw.match(WITH_DASH) ?? [];
    if (rest === undefined) {
      if (messages.length === 0) messages.push({ sender: "", stamp: "", isCopied: false, lines: [] });
      messages.at(-1).lines.push(raw);
      continue;
    }
    const said = rest.match(/^([^:]{1,60}):\s?(.*)$/);
    messages.push({ sender: said?.[1].trim() ?? "", stamp, isCopied: true, isSystem: !said, lines: [said?.[2] ?? rest] });
  }
  return messages;
}

// Marks for the direction of writing, hard spaces and other things nobody can see.
const cleanText = (text) => text.replace(/\r\n?|\u2028|\u2029/g, "\n").replace(/<(?:pesan ini diedit|this message was edited)>/gi, "").replace(/[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "").replace(/[\u00a0\u2000-\u200a\u202f\u3000\t]/g, " ").split("\n").map((line) => line.trim()).join("\n");

const CHECK_BOX = /^[✓✔☑✅⬜☐▢◻□]\ufe0f?\s+\S/u; // says something about the person, so it stays in the text
const BULLET = /^(?:[•●▪◦‣·○➢➤▶►➡→👉🔹🔸◾▫■⚪⚫🔴🔵🟢🟡⭐🌟–—*-]\ufe0f?\s+(.+)|[-•]([^\s\-–—•].*)|[-•])$/u;

/** { kind: "number" | "bullet" | "blank" | "text", number, rest, isBare } */
export function readMarker(raw) {
  if (raw === "") return { kind: "blank" };
  const line = /^\*[^*]+\*$|^_[^_]+_$/.test(raw) ? raw.slice(1, -1).trim() : raw;
  const emoji = line.match(/^((?:\d\ufe0f?\u20e3\s?)+|🔟)\s*[.)]?\s*(.*)$/u);
  if (emoji) return numbered(emoji[1] === "🔟" ? 10 : Number(emoji[1].replace(/\D/g, "")), emoji[2]);
  const marked = line.match(/^(\d{1,3})\s?([.)\]:]|-)[.)]?(\s*)(.*)$/);
  if (marked) {
    const [, number, sign, space, rest] = marked;
    const isAmount = /^\d/.test(rest) && space === "" && !/[)\]]/.test(sign); // 19.00, 50.000, 2-3
    return isAmount ? { kind: "text" } : numbered(Number(number), rest);
  }
  const bare = line.match(/^(\d{1,3})(?:\s+(\D.*))?$/);
  if (bare && !COUNTED.test(bare[2] ?? "")) return { ...numbered(Number(bare[1]), bare[2] ?? ""), isBare: true };
  if (CHECK_BOX.test(line)) return { kind: "bullet", rest: line };
  const bullet = line.match(BULLET);
  if (bullet) return { kind: "bullet", rest: (bullet[1] ?? bullet[2] ?? "").trim() };
  return { kind: "text" };
}

const numbered = (number, rest) => (number > 0 ? { kind: "number", number, rest: rest.trim() } : { kind: "text" });
