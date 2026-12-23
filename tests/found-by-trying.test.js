// Read wrong at first, found by pasting odd but realistic chats.
import { test } from "node:test";
import assert from "node:assert/strict";
import { setAnswer } from "../src/answers.js";
import { listText } from "../src/list-text.js";
import { mergeChat } from "../src/merge-versions.js";
import { askedOf, missingOf, namesOf, reply } from "./helpers.js";

test("'3 Pak Budi' and '3 Mei' without a dot are names, not packs and dates", () => {
  assert.deepEqual(namesOf(mergeChat("1 Bu Rina\n2 Pak Joko\n3 Pak Budi\n4 Mei\n5 Tim")), ["Bu Rina", "Pak Joko", "Pak Budi", "Mei", "Tim"]);
});

test("the same number twice, also without dots", () => {
  assert.deepEqual(namesOf(mergeChat("1 Andi\n2 Budi\n3 Siti\n3 Bu Rina\n5 Eko\n3 orang lagi")), ["Andi", "Budi", "Siti", "Bu Rina", "Eko"]);
});

test("a line of text between the first two names, without dots, does not hide the whole version", () => {
  assert.deepEqual(namesOf(mergeChat("Nasi box\n1 Andi\nyang belum bayar segera ya\n2 Budi\n3 Sari")), ["Andi", "Budi", "Sari"]);
});

test("a bulleted version next to numbered ones is read, notes with bullets are not", () => {
  const result = mergeChat("Futsal\n1 Andi\n2 Budi\n\nFutsal\n- Sari\n- Dodi\n- Eko");
  assert.equal(result.versionCount, 2);
  assert.equal(mergeChat("[23/12 18.00] A: Futsal\n1. Andi\n2. Budi\n\n- bayar ke Rina\n- bawa minum").versionCount, 1);
  assert.deepEqual(namesOf(mergeChat("1. Andi\n- 2 porsi\n2. Budi\n- 1 porsi")), ["Andi", "Budi"]);
});

test("a line that only an older version had can still be looked at", () => {
  const result = mergeChat("[23/12 18.00] A: Futsal\njam 19.00\n1. Andi\n2. Budi\n\nbawa rompi ya\n[23/12 18.05] B: Futsal\njam 20.00\n1. Andi\n2. Budi\n3. Sari");
  assert.deepEqual(result.otherLines.map(({ text }) => text), ["jam 19.00", "bawa rompi ya"]);
});

test("a cancellation written under an older version is seen", () => {
  const result = mergeChat("[23/12 18.00] A: Futsal\n1. Andi\n2. Budi\n\nBudi ga jadi ya\n[23/12 18.05] B: Futsal\n1. Andi\n2. Budi\n3. Sari");
  assert.equal(askedOf(result, "out")[0].key, "budi");
});

test("someone's own line with a quote or talk above it does not change the title", () => {
  const result = mergeChat("[23/12 18.00] A: Futsal\n1. Andi\n2. Budi\n[23/12 18.05] C: aku nyusul ya\n3. Cici");
  assert.deepEqual([result.header, result.questions], [["Futsal"], []]);
  assert.deepEqual(result.otherLines.map(({ text }) => text), ["aku nyusul ya"]);
});

test("check boxes are bullets and stay in the text", () => {
  const result = mergeChat("⬜ Andi\n⬜ Budi\n\n✅ Andi\n⬜ Sari");
  assert.deepEqual(result.people.map(({ text }) => text), ["✅ Andi", "⬜ Budi", "⬜ Sari"]);
  assert.deepEqual(missingOf(result), ["Budi"]);
});

test("empty bullets are places too", () => {
  assert.equal(mergeChat("- Andi\n- Budi\n-\n-\n-").places, 5);
});

test("an edited message does not carry WhatsApp's remark into the list", () => {
  assert.equal(listText(mergeChat("1. Andi <Pesan ini diedit>\n2. Budi")), "1. Andi\n2. Budi");
});

test("an order behind the name without a comma: the same first two words are asked about", () => {
  const text = "1. Budi mie ayam\n2. Andi\n\n1. Budi mie goreng\n2. Andi";
  assert.equal(askedOf(mergeChat(text), "same").length, 1);
  assert.equal(namesOf(mergeChat(text)).length, 3);
});

test("two people with one name and another note can be kept apart", () => {
  const text = "1. Andi\n2. Bu Sari (No. 14)\n\n1. Andi\n2. Bu Sari (No. 9)";
  assert.deepEqual(mergeChat(text).people[1].change, { from: "(No. 14)", to: "(No. 9)", text: "Bu Sari (No. 14)" });
  const apart = mergeChat(text, setAnswer([], { type: "apart", key: "busari", value: "yes" }));
  assert.deepEqual(apart.people.map((person) => person.text), ["Andi", "Bu Sari (No. 14)", "Bu Sari (No. 9)"]);
  assert.deepEqual([apart.questions, missingOf(apart)], [[], ["Bu Sari"]]);
});

test("two sections in one message are two lists, also over several versions", () => {
  const text = "[23/12 18.00] A: Hadir\n1. Andi\n\nTidak hadir\n1. Budi\n[23/12 18.05] B: Hadir\n1. Andi\n2. Sari\n\nTidak hadir\n1. Budi";
  assert.deepEqual(namesOf(mergeChat(text, reply(text, [], "list", "hadir"))), ["Andi", "Sari"]);
  assert.deepEqual(namesOf(mergeChat(text, reply(text, [], "list", "tidakhadir"))), ["Budi"]);
});

test("an answer 'same person' is not asked again through a third spelling", () => {
  const text = "1. Rizky\n2. Andi\n\n1. Rizki\n2. Andi\n\n1. Rizki P\n2. Andi";
  let answers = [];
  for (let i = 0; i < 3 && askedOf(mergeChat(text, answers), "same").length > 0; i++) answers = reply(text, answers, "same", "yes");
  assert.deepEqual(namesOf(mergeChat(text, answers)), ["Rizki P", "Andi"]);
});

test("the title of an edited list: ask when two titles have nothing in common", () => {
  const text = "[23/12 18.00] A: Futsal Jumat\n1. Andi\n2. Budi\n[23/12 18.05] B: aku ikut ya\n1. Andi\n2. Budi\n3. Sari";
  assert.equal(askedOf(mergeChat(text), "title").length, 1);
  assert.deepEqual(mergeChat(text, reply(text, [], "title", "Futsal Jumat")).header, ["Futsal Jumat"]);
});

test("a very long chat is read in a moment", () => {
  const people = Array.from({ length: 150 }, (_, i) => `Warga ${String.fromCharCode(97 + (i % 26)).repeat(3)}${String.fromCharCode(97 + Math.floor(i / 26)).repeat(3)}`);
  const text = people.slice(1).map((_, i) => `Iuran\n${people.slice(0, i + 2).map((name, n) => `${n + 1}. ${name}`).join("\n")}`).join("\n\n");
  const start = performance.now();
  assert.equal(mergeChat(text).people.length, 150);
  assert.ok(performance.now() - start < 3000);
});
