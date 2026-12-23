import { test } from "node:test";
import assert from "node:assert/strict";
import { readChat } from "../src/read-chat.js";
import { FUTSAL } from "./helpers.js";

const names = (version) => version.entries.map(({ name }) => name);

test("a copied chat gives one version per message, with title and sender", () => {
  const { versions } = readChat(FUTSAL);
  assert.equal(versions.length, 4);
  assert.deepEqual(names(versions[2]), ["Andi", "Budi", "Rina", "Sari"]);
  assert.deepEqual(versions[2].header, ["*Futsal Jumat*", "GOR Merpati jam 19.00"]);
  assert.equal(versions[2].sender, "Sari");
});

test("the usual ways a copied message starts", () => {
  for (const prefix of ["[23/12 19.02] Budi: ", "[19.02, 23/12/2026] Budi: ", "23/12/26 19.02 - Budi: ", "23/12/26, 19.02 - Budi: ", "[23/12/26, 19.02.15] Budi: ", "12/23/26, 7:02 PM - Budi: ", "[23/12 19.02] +62 812-3456-7890: "]) {
    const { versions } = readChat(`${prefix}List arisan\n1. Ani\n2. Beti\n${prefix}List arisan\n1. Ani\n2. Beti\n3. Cici`);
    assert.equal(versions.length, 2, prefix);
    assert.deepEqual(names(versions[1]), ["Ani", "Beti", "Cici"], prefix);
    assert.deepEqual(versions[1].header, ["List arisan"], prefix);
  }
});

test("a list that starts on the line of the sender", () => {
  const { versions } = readChat("[23/12 19.02] Budi: 1. Andi\n2. Budi");
  assert.deepEqual(names(versions[0]), ["Andi", "Budi"]);
});

test("numbers, brackets, bare numbers, bullets and number emoji", () => {
  for (const list of ["1. Andi\n2. Budi\n3. Sari", "1) Andi\n2) Budi\n3) Sari", "1 Andi\n2 Budi\n3 Sari", "- Andi\n- Budi\n- Sari", "• Andi\n• Budi\n• Sari", "1️⃣ Andi\n2️⃣ Budi\n3️⃣ Sari", "1.Andi\n2.Budi\n3.Sari", "1. Andi\n2) Budi\n3 Sari"]) {
    const { versions } = readChat(list);
    assert.equal(versions.length, 1, list);
    assert.deepEqual(names(versions[0]), ["Andi", "Budi", "Sari"], list);
  }
});

test("versions one under another, without anything around them", () => {
  const { versions } = readChat("Futsal\n1. Andi\n2. Budi\n\nFutsal\n1. Andi\n2. Budi\n3. Sari\n1. Andi\n2. Budi\n3. Dodi");
  assert.deepEqual(versions.map(names), [["Andi", "Budi"], ["Andi", "Budi", "Sari"], ["Andi", "Budi", "Dodi"]]);
  assert.deepEqual(versions[1].header, ["Futsal"]);
});

test("bulleted versions one under another", () => {
  const { versions } = readChat("- Andi\n- Budi\n\n- Andi\n- Budi\n- Sari");
  assert.deepEqual(versions.map(names), [["Andi", "Budi"], ["Andi", "Budi", "Sari"]]);
});

test("times, amounts and dates are not list lines", () => {
  const { versions } = readChat("Futsal\n19.00 kumpul di GOR\n50.000 per orang\n20 Desember\n1. Andi\n2. Budi\n3 orang lagi ya");
  assert.equal(versions.length, 1);
  assert.deepEqual(names(versions[0]), ["Andi", "Budi"]);
  assert.deepEqual(versions[0].header, ["Futsal", "19.00 kumpul di GOR", "50.000 per orang", "20 Desember"]);
});

test("bullets above a numbered list describe it, they are not names", () => {
  const { versions } = readChat("Makrab\n- Tempat: Villa Melati\n- Jam: 08.00\n1. Andi\n2. Budi");
  assert.equal(versions.length, 1);
  assert.deepEqual(versions[0].header, ["Makrab", "- Tempat: Villa Melati", "- Jam: 08.00"]);
});

test("empty numbers are places, not names", () => {
  const { versions } = readChat("1. Andi\n2. Budi\n3.\n4. \n5. ...\n6");
  assert.deepEqual(names(versions[0]), ["Andi", "Budi"]);
  assert.equal(versions[0].sections[0].emptyCount, 4);
  assert.equal(versions[0].sections[0].lastNumber, 6);
});

test("two people who both took the same number stay in one version", () => {
  const { versions } = readChat("1. Andi\n2. Budi\n3. Sari\n3. Dodi\n4. Eka");
  assert.deepEqual(versions.map(names), [["Andi", "Budi", "Sari", "Dodi", "Eka"]]);
});

test("a line between two names does not cut the list", () => {
  const { versions } = readChat("[23/12 19.02] Budi: 1. Andi\n2. Budi\nyang bawah ini nyusul ya\n3. Sari");
  assert.deepEqual(versions.map(names), [["Andi", "Budi", "Sari"]]);
  assert.deepEqual(versions[0].inner, [{ after: 2, text: "yang bawah ini nyusul ya" }]);
});

test("talk between versions is left out but can be looked at", () => {
  const { versions, otherLines } = readChat("[23/12 18.40] Budi: Futsal\n1. Andi\n[23/12 18.41] Rina: oke siap kak\n[23/12 18.42] Rina: Futsal\n1. Andi\n2. Rina\n23/12/26 19.02 - Eka bergabung menggunakan tautan undangan grup ini");
  assert.equal(versions.length, 2);
  assert.deepEqual(otherLines.map(({ text }) => text), ["oke siap kak", "Eka bergabung menggunakan tautan undangan grup ini"]);
  assert.equal(otherLines[0].sender, "Rina");
});

test("lines below the list in the same message belong to it", () => {
  const { versions } = readChat("[23/12 18.40] Budi: Futsal\n1. Andi\n2. Budi\n\nYang ikut lanjutkan list ya");
  assert.deepEqual(versions[0].footer, ["Yang ikut lanjutkan list ya"]);
});

test("hidden marks that WhatsApp puts into copied text do no harm", () => {
  const { versions } = readChat("\u200e[23/12 18.40] Budi:\u00a0Futsal\r\n\u200e1.\u00a0Andi\r\n2. \u2068Budi\u2069\r\n");
  assert.deepEqual(names(versions[0]), ["Andi", "Budi"]);
  assert.deepEqual(versions[0].header, ["Futsal"]);
});

test("a paste without a list has no versions", () => {
  assert.equal(readChat("halo semua\nbesok jadi?").versions.length, 0);
  assert.equal(readChat("").versions.length, 0);
});
