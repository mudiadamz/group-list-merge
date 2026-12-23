import { test } from "node:test";
import assert from "node:assert/strict";
import { readEntry } from "../src/entry.js";
import { isMaybeSame, nameKey } from "../src/names.js";

test("a name and the note behind it", () => {
  for (const [text, name, note] of [
    ["Andi", "Andi", ""], ["Andi - 2 porsi", "Andi", "2 porsi"], ["Sari (+1)", "Sari", "(+1)"], ["Dodi ✅", "Dodi", "✅"],
    ["Eka 2 porsi", "Eka", "2 porsi"], ["Fani +1", "Fani", "+1"], ["Gita: nasi goreng", "Gita", "nasi goreng"], ["Hadi, bawa motor", "Hadi", "bawa motor"],
    ["Indra lunas", "Indra", "lunas"], ["Joko sudah tf", "Joko", "sudah tf"], ["Kiki 😊🙏", "Kiki", ""], ["Bu Rina RT 5", "Bu Rina RT 5", ""],
    ["Budi 2", "Budi 2", ""], ["*Lina*", "Lina", ""], ["M. Rizki", "M. Rizki", ""], ["Siti Nur-Aini", "Siti Nur-Aini", ""], ["Nia x2", "Nia", "x2"],
  ]) {
    const entry = readEntry(text);
    assert.deepEqual([entry.name, entry.note], [name, note], text);
    assert.equal(entry.text, text);
  }
});

test("a crossed-out name or a note that says so is a hint, not an order", () => {
  for (const text of ["~Budi~", "Budi ❌", "Budi (batal)", "Budi - ga jadi", "Budi cancel"]) assert.equal(readEntry(text).isCancelled, true, text);
  for (const text of ["Budi", "Budi ✅", "Budi - ikut"]) assert.equal(readEntry(text).isCancelled, false, text);
});

test("only dots, lines or a question mark are an empty place", () => {
  for (const text of ["", " ", "...", "____", "-", "?", "(kosong)"]) assert.equal(readEntry(text), null, JSON.stringify(text));
  assert.notEqual(readEntry("🦋"), null);
});

test("capitals, spaces and emoji do not make another person", () => {
  for (const other of ["BUDI SANTOSO", "budi  santoso", "Budi Santoso 😊", "BudiSantoso", "@Budi Santoso"]) assert.equal(nameKey(other), nameKey("Budi Santoso"), other);
  assert.notEqual(nameKey("Budi"), nameKey("Budi S"));
  assert.notEqual(nameKey("🦋"), nameKey("🌸"));
});

test("names that may be one person", () => {
  for (const [a, b] of [["Budi", "Budi S"], ["Budi S", "Budi Santoso"], ["Pak Budi", "Budi"], ["Rizky", "Rizki"], ["Dewi", "Dwei"], ["Budi", "Budi 2"], ["Ana", "Anastasia"], ["Muhamad", "Muhammad"]]) {
    assert.equal(isMaybeSame(a, b), true, `${a} / ${b}`);
    assert.equal(isMaybeSame(b, a), true, `${b} / ${a}`);
  }
  for (const [a, b] of [["Andi", "Sari"], ["Budi 1", "Budi 2"], ["Bu Rina", "Bu Tuti"], ["Pak Budi", "Pak Joko"], ["Eka", "Eko"]]) assert.equal(isMaybeSame(a, b), false, `${a} / ${b}`);
});
