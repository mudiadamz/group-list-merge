// "1. Andi 2. Budi 3. Sari" on one line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeChat } from "../src/merge-versions.js";
import { namesOf, sectionsOf } from "./helpers.js";

test("several people on one line", () => {
  for (const text of ["1. Andi 2. Budi 3. Sari", "1) Andi 2) Budi 3) Sari", "1.Andi 2.Budi 3.Sari", "1. Andi, 2. Budi, 3. Sari", "1. Andi 2. Budi\n3. Sari", "Futsal: 1. Andi 2. Budi 3. Sari", "1️⃣ Andi 2️⃣ Budi 3️⃣ Sari", "[23/12 19.00] Rina: 1. Andi 2. Budi 3. Sari"]) {
    assert.deepEqual(namesOf(mergeChat(text)), ["Andi", "Budi", "Sari"], text);
  }
  assert.deepEqual(mergeChat("1. Andi 2 porsi 2. Budi (+1) 3. Sari").people.map(({ text }) => text), ["Andi 2 porsi", "Budi (+1)", "Sari"]);
  assert.equal(mergeChat("1. Andi 2. Budi 3. 4. 5.").places, 5);
  assert.deepEqual(sectionsOf(mergeChat("Pemain: 1. Andi 2. Budi\nCadangan: 1. Eko 2. Wati")), [["Pemain", ["Andi", "Budi"]], ["Cadangan", ["Eko", "Wati"]]]);
});

test("one person with a note stays one person", () => {
  for (const line of ["1. Andi 2 porsi", "1. Andi jam 7.30", "1. Andi jam 2.30", "1. Andi 2. porsi", "1. Andi RT 2. Blok C", "1. Andi 3. Budi", "1. Andi 2x", "1. Andi 2", "1. Andi 2 Budi", "1. Andi + 2.", "1. Andi 2.000"]) {
    const result = mergeChat(`${line}\n2. Oki`);
    assert.equal(result.people.length, 2, line);
    assert.equal(result.people[0].text, line.slice(3), line);
  }
});
