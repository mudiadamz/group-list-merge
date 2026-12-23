// "Pemain" and "Cadangan" in one message are one list with two sections.
import { test } from "node:test";
import assert from "node:assert/strict";
import { setAnswer } from "../src/answers.js";
import { listText } from "../src/list-text.js";
import { mergeChat } from "../src/merge-versions.js";
import { askedOf, missingOf, namesOf, reply, sectionsOf } from "./helpers.js";

const chat = (...messages) => messages.map((text, i) => `[23/12 19.${10 + i}] Anggota ${i}: ${text}`).join("\n");
const TITLE = "*Futsal Jumat*\nGOR Merpati jam 19.00";

test("sections in one message are one list: merged, in order, each with its heading and numbers", () => {
  const text = chat(
    `${TITLE}\n\nPemain:\n1. Andi\n2. Budi\n3. Rina\n\nCadangan:\n1. Eko`,
    `${TITLE}\n\nPemain:\n1. Andi\n2. Budi\n3. Rina\n4. Sari\n\nCadangan:\n1. Eko`,
    `${TITLE}\n\nPemain:\n1. Andi\n2. Budi\n3. Rina\n\nCadangan:\n1. Eko\n2. Wati`,
  );
  const result = mergeChat(text);
  assert.deepEqual(result.questions, []);
  assert.deepEqual(sectionsOf(result), [["Pemain", ["Andi", "Budi", "Rina", "Sari"]], ["Cadangan", ["Eko", "Wati"]]]);
  assert.deepEqual(missingOf(result), ["Sari"]);
  assert.equal(listText(result), `${TITLE}\n\nPemain:\n1. Andi\n2. Budi\n3. Rina\n4. Sari\n\nCadangan:\n1. Eko\n2. Wati`);
});

test("the usual headings, also in a paste without senders", () => {
  for (const [first, second] of [["Pemain", "Cadangan"], ["*Kiper*", "*Pemain*"], ["PEMAIN (max 10)", "WAITING LIST"], ["Tim A", "Tim B"], ["Tim 1:", "Tim 2:"], ["Hadir ✅", "Tidak hadir ❌"], ["Dewasa", "Anak-anak"], ["Yang ikut:", "Yang gak ikut:"], ["Mobil Andi", "Mobil Pak Joko"], ["_Putra_", "_Putri_"]]) {
    const version = (a, b) => `Acara RT\n${first}\n${a.map((name, i) => `${i + 1}. ${name}`).join("\n")}\n${second}\n${b.map((name, i) => `${i + 1}. ${name}`).join("\n")}`;
    const versions = [version(["Gita", "Budi"], ["Eko"]), version(["Gita", "Budi", "Sari"], ["Eko"]), version(["Gita", "Budi"], ["Eko", "Wati"])];
    for (const text of [chat(...versions), versions.join("\n\n"), versions.join("\n")]) {
      const result = mergeChat(text);
      assert.deepEqual(result.questions, [], text);
      assert.deepEqual(result.sections.map(({ people }) => people.map(({ name }) => name)), [["Gita", "Budi", "Sari"], ["Eko", "Wati"]], text);
      assert.equal(result.versionCount, 3, text);
      assert.deepEqual(missingOf(result), ["Sari"], text);
    }
  }
});

test("headings of their own choice count as sections in one message", () => {
  const text = chat("Makan siang\nNasi goreng\n1. Andi\n2. Budi\n\nMie ayam\n1. Sari", "Makan siang\nNasi goreng\n1. Andi\n2. Budi\n\nMie ayam\n1. Sari\n2. Eko", "Makan siang\nNasi goreng\n1. Andi\n2. Budi\n3. Wati\n\nMie ayam\n1. Sari");
  assert.equal(listText(mergeChat(text)), "Makan siang\nNasi goreng\n1. Andi\n2. Budi\n3. Wati\n\nMie ayam\n1. Sari\n2. Eko");
});

test("the first section without a heading of its own", () => {
  const text = chat("Futsal\n1. Andi\n2. Budi\n\nCadangan\n1. Eko", "Futsal\n1. Andi\n2. Budi\n3. Sari\n\nCadangan\n1. Eko", "Futsal\n1. Andi\n2. Budi\n\nCadangan\n1. Eko\n2. Wati");
  assert.equal(listText(mergeChat(text)), "Futsal\n1. Andi\n2. Budi\n3. Sari\n\nCadangan\n1. Eko\n2. Wati");
});

test("a heading that only came later: names from before it are not a section of their own", () => {
  const result = mergeChat(chat("Futsal\n1. Andi\n2. Budi", "Futsal\n1. Andi\n2. Sari", "Futsal\nPemain\n1. Andi\n2. Sari\n\nCadangan\n1. Eko"));
  assert.deepEqual(sectionsOf(result), [["Pemain", ["Andi", "Budi", "Sari"]], ["Cadangan", ["Eko"]]]);
  assert.deepEqual(result.questions, []);
});

test("someone who moved is one person, where the newest version puts them, and not missing", () => {
  const before = "Futsal\nPemain\n1. Andi\n2. Budi\n\nCadangan\n1. Eko\n2. Wati";
  const after = "Futsal\nPemain\n1. Andi\n2. Budi\n3. Eko\n\nCadangan\n1. Wati";
  for (const text of [chat(before, after), `${before}\n\n${after}`]) {
    const result = mergeChat(text);
    assert.deepEqual(sectionsOf(result), [["Pemain", ["Andi", "Budi", "Eko"]], ["Cadangan", ["Wati"]]]);
    assert.deepEqual([missingOf(result), result.questions], [[], []]);
    assert.equal(result.people[2].movedFrom, "Cadangan");
    assert.equal(listText(result), after);
  }
});

test("someone missing comes back in the section they stood in last", () => {
  const text = chat("Futsal\nPemain\n1. Andi\n2. Budi\n\nCadangan\n1. Eko\n2. Wati\n3. Oki", "Futsal\nPemain\n1. Andi\n2. Budi\n3. Eko\n\nCadangan\n1. Wati\n2. Oki", "Futsal\nPemain\n1. Andi\n2. Budi\n\nCadangan\n1. Wati\n2. Sari");
  const result = mergeChat(text);
  assert.deepEqual(sectionsOf(result), [["Pemain", ["Andi", "Budi", "Eko"]], ["Cadangan", ["Wati", "Oki", "Sari"]]]);
  assert.deepEqual(missingOf(result), ["Eko", "Oki"]);
});

test("a section that is gone from the newest version: people stay in sight, and the page asks", () => {
  const text = chat("Futsal\nPemain\n1. Andi\n2. Budi\n\nCadangan\n1. Eko\n2. Wati", "Futsal\nPemain\n1. Andi\n2. Budi\n3. Eko\n4. Sari");
  const result = mergeChat(text);
  assert.deepEqual(sectionsOf(result), [["Pemain", ["Andi", "Budi", "Eko", "Sari"]], ["Cadangan", ["Wati"]]]);
  assert.deepEqual(missingOf(result), ["Wati"]);
  assert.equal(askedOf(result, "section").length, 1);
  assert.match(listText(result), /4\. Sari\n\nCadangan\n1\. Wati$/);
  const kept = mergeChat(text, reply(text, [], "section", "keep"));
  assert.deepEqual([namesOf(kept).length, kept.questions], [5, []]);
  const dropped = mergeChat(text, reply(text, [], "section", "drop"));
  assert.equal(listText(dropped), "Futsal\nPemain\n1. Andi\n2. Budi\n3. Eko\n4. Sari");
  assert.deepEqual([dropped.out.map(({ name }) => name), dropped.questions], [["Wati"], []]);
});

test("a section is gone because everybody in it moved: nothing to ask", () => {
  const result = mergeChat(chat("Futsal\nPemain\n1. Andi\n\nCadangan\n1. Eko", "Futsal\nPemain\n1. Andi\n2. Eko"));
  assert.deepEqual([result.questions, listText(result)], [[], "Futsal\nPemain\n1. Andi\n2. Eko"]);
});

test("a section in the middle or at the top comes back in its place", () => {
  const result = mergeChat(chat("Futsal\nKiper\n1. Oki\n\nPemain\n1. Andi\n\nCadangan\n1. Eko", "Futsal\nPemain\n1. Andi\n2. Sari\n\nCadangan\n1. Eko"));
  assert.equal(listText(result), "Futsal\nKiper\n1. Oki\n\nPemain\n1. Andi\n2. Sari\n\nCadangan\n1. Eko");
});

test("a section without names keeps its heading and its empty numbers", () => {
  const text = chat("Futsal\nPemain\n1. Andi\n\nCadangan\n1.\n2.\n3.", "Futsal\nPemain\n1. Andi\n2. Sari\n\nCadangan\n1.\n2.\n3.");
  assert.equal(listText(mergeChat(text)), "Futsal\nPemain\n1. Andi\n2. Sari\n\nCadangan\n1. \n2. \n3. ");
  const bare = mergeChat(chat("Futsal\nPemain\n1. Andi\n\nCadangan:\n1. Eko", "Futsal\nPemain\n1. Andi\n2. Sari\n\nCadangan:"));
  assert.equal(listText(bare), "Futsal\nPemain\n1. Andi\n2. Sari\n\nCadangan:\n1. Eko");
  assert.deepEqual(missingOf(bare), ["Eko"]);
});

test("places count per section, and a number in the title only when it is clear for whom", () => {
  const own = mergeChat(chat("Futsal\nPemain (maks 2 orang)\n1. Andi\n2. Budi\n\nCadangan (maks 3 orang)\n1. Eko", "Futsal\nPemain (maks 2 orang)\n1. Andi\n2. Sari\n\nCadangan (maks 3 orang)\n1. Eko"));
  assert.deepEqual(own.sections.map(({ places, overCount }) => [places, overCount]), [[2, 1], [3, 0]]);
  const empty = mergeChat("Futsal\nPemain\n1. Andi\n2.\n3.\n\nCadangan\n1. Eko\n2.\n3.\n4.");
  assert.deepEqual(empty.sections.map(({ places }) => places), [3, 4]);
  assert.equal(listText(empty), "Futsal\nPemain\n1. Andi\n2. \n3. \n\nCadangan\n1. Eko\n2. \n3. \n4. ");
  assert.deepEqual(mergeChat("Futsal, maks 1 orang\nPemain\n1. Andi\n2. Budi\n\nCadangan\n1. Eko").sections.map(({ overCount }) => overCount), [1, 0]);
  assert.deepEqual(mergeChat("Futsal, maks 1 orang\nTim A\n1. Andi\n2. Budi\n\nTim B\n1. Eko\n2. Oki").sections.map(({ places }) => places), [null, null]);
});

test("numbers that go on over the sections go on in the text too", () => {
  const text = chat("Futsal\nPemain\n1. Andi\n2. Budi\nCadangan\n3. Eko", "Futsal\nPemain\n1. Andi\n2. Budi\n3. Sari\nCadangan\n4. Eko", "Futsal\nPemain\n1. Andi\n2. Budi\nCadangan\n3. Eko\n4. Wati");
  assert.equal(listText(mergeChat(text)), "Futsal\nPemain\n1. Andi\n2. Budi\n3. Sari\nCadangan\n4. Eko\n5. Wati");
});

test("numbers without dots and bullets below a heading", () => {
  assert.deepEqual(sectionsOf(mergeChat("Pemain\n1 Andi\n2 Budi\nCadangan\n1 Eko")), [["Pemain", ["Andi", "Budi"]], ["Cadangan", ["Eko"]]]);
  assert.deepEqual(sectionsOf(mergeChat("[23/12 19.00] A: Pemain\n1. Andi\n2. Budi\n\nCadangan\n- Eko\n- Wati")), [["Pemain", ["Andi", "Budi"]], ["Cadangan", ["Eko", "Wati"]]]);
});

test("teams with their own players and reserves", () => {
  const version = (extra) => `Turnamen\nTim A\nPemain\n1. Andi\n2. Budi${extra}\nCadangan\n1. Eko\n\nTim B\nPemain\n1. Sari\n2. Wati\nCadangan\n1. Oki`;
  const result = mergeChat(chat(version("\n3. Gita"), version("")));
  assert.deepEqual(result.questions, []);
  assert.deepEqual(result.sections.map(({ people }) => people.map(({ name }) => name)), [["Andi", "Budi", "Gita"], ["Eko"], ["Sari", "Wati"], ["Oki"]]);
  assert.equal(listText(result), version("\n3. Gita"));
});

test("one name in two sections of a version: ask, and one person stands where they say", () => {
  const text = "Futsal\nPemain\n1. Andi\n2. Budi\n\nCadangan\n1. Budi\n2. Eko";
  const result = mergeChat(text);
  assert.equal(namesOf(result).filter((name) => name === "Budi").length, 2);
  const [question] = askedOf(result, "twice");
  assert.deepEqual(question.options.map(({ label }) => label), ["Dua orang", "Satu orang, di Pemain", "Satu orang, di Cadangan"]);
  const inReserve = mergeChat(text, setAnswer([], { type: "twice", key: question.key, value: question.options[2].value }));
  assert.deepEqual(sectionsOf(inReserve), [["Pemain", ["Andi"]], ["Cadangan", ["Budi", "Eko"]]]);
});

test("two people with one name in two teams stay apart when one is missing", () => {
  const result = mergeChat(chat("Tim A\n1. Budi\n2. Andi\nTim B\n1. Budi\n2. Eko", "Tim A\n1. Andi\nTim B\n1. Budi\n2. Eko\n3. Sari"));
  assert.deepEqual(sectionsOf(result), [["Tim A", ["Budi", "Andi"]], ["Tim B", ["Budi", "Eko", "Sari"]]]);
  assert.deepEqual(result.sections[0].people.map(({ status }) => status), ["missing", "here"]);
});

test("someone's own line sent alone: in the section where the number fits, otherwise the page asks", () => {
  const list = "Futsal\nPemain\n1. Andi\n2. Budi\n3. Sari\n\nCadangan\n1. Eko";
  assert.deepEqual(sectionsOf(mergeChat(chat(list, "2. Wati")))[1], ["Cadangan", ["Eko", "Wati"]]);
  assert.deepEqual(sectionsOf(mergeChat(chat(list, "Cadangan\n2. Wati")))[1], ["Cadangan", ["Eko", "Wati"]]);
  const text = chat(list, "9. Wati");
  assert.equal(askedOf(mergeChat(text), "place").length, 1);
  assert.ok(namesOf(mergeChat(text)).includes("Wati"));
  assert.deepEqual(sectionsOf(mergeChat(text, reply(text, [], "place", "cadangan")))[1], ["Cadangan", ["Eko", "Wati"]]);
});

test("different lists from different messages are still a choice", () => {
  const text = chat("Futsal\nPemain\n1. Andi\n2. Budi\n\nCadangan\n1. Eko", "Arisan RT 5\n1. Bu Tuti\n2. Bu Rina\n3. Bu Wati");
  const result = mergeChat(text);
  assert.equal(result.questions[0].type, "list");
  assert.match(result.questions[0].options[0].label, /Futsal \(3 nama\)/);
  assert.equal(sectionsOf(mergeChat(text, reply(text, [], "list", "futsal"))).length, 2);
});

test("headings are no cancellations, and a list with one heading stays one plain list", () => {
  const result = mergeChat(chat("Acara\nIkut\n1. Andi\n\nTidak ikut\n1. Budi", "Acara\nIkut\n1. Andi\n2. Sari"));
  assert.deepEqual([result.unclearCancels, askedOf(result, "out")], [[], []]);
  const plain = mergeChat(chat("Futsal\nPemain:\n1. Andi", "Futsal\nPemain:\n1. Andi\n2. Sari"));
  assert.deepEqual([plain.sections.length, plain.sections[0].label, plain.header], [1, "", ["Futsal", "Pemain:"]]);
});

// ---- Read wrong at first, found by pasting odd but realistic chats ---------------------

test("one 'Lapangan 2' in the title is not in front of every heading", () => {
  const list = (field, extra) => `Badminton\nLapangan ${field}\n1. Fajar\n2. Nanda\n\nWaiting list:\n1. Tegar${extra}`;
  const result = mergeChat(chat(list("2 & 3", ""), list("2 & 3", "\n2. Mirza")));
  assert.equal(result.sections[1].label, "Waiting list");
  const other = mergeChat(chat(list(2, "\n2. Mirza"), list(4, "")));
  assert.deepEqual(other.questions, []);
  assert.deepEqual(other.sections.map(({ people }) => people.length), [2, 2]);
});

test("old headings are not shown among the lines that are left", () => {
  assert.deepEqual(mergeChat(chat("Futsal\nPemain inti\n1. Andi\nCadangan\n1. Eko", "Futsal\nPemain\n1. Andi\nWaiting list\n1. Eko\n2. Oki")).otherLines, []);
});

test("a heading between signs and with its numbers", () => {
  assert.deepEqual(mergeChat("Renang\n== PEMAIN ==\n1) Gilang\n== CADANGAN 1-3 ==\n1) Reno").sections.map(({ label }) => label), ["PEMAIN", "CADANGAN"]);
});

test("one name in two sessions or under two dishes is no question", () => {
  assert.deepEqual(mergeChat("Mini soccer\nSesi 1\n1. Gilang\n2. Bagas\nSesi 2\n1. Reno\n2. Gilang").questions, []);
  const menu = "Makan siang\nAyam geprek\n1. Gilang\n2. Laras\nEs teh\n1. Gilang";
  const result = mergeChat(chat(menu, `${menu}\n2. Reno`, `${menu}\n2. Oki`));
  assert.deepEqual([result.questions, result.sections.map(({ people }) => people.length)], [[], [2, 3]]);
});

test("a long team name above the first names is shown as their heading", () => {
  assert.deepEqual(mergeChat("Turnamen\nTim Merah Kampung Melati Indah\n1. Andi\n\nTim Biru\n1. Eko").sections.map(({ label }) => label), ["Tim Merah Kampung Melati Indah", "Tim Biru"]);
});
