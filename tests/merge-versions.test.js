import { test } from "node:test";
import assert from "node:assert/strict";
import { listAnswers, setAnswer, takeBack } from "../src/answers.js";
import { listText } from "../src/list-text.js";
import { mergeChat } from "../src/merge-versions.js";
import { askedOf, FUTSAL, missingOf, namesOf, reply } from "./helpers.js";

test("a name that was overwritten is back, behind the one it stood behind, and named", () => {
  const result = mergeChat(FUTSAL);
  assert.deepEqual(namesOf(result), ["Andi", "Budi", "Rina", "Sari", "Dodi"]);
  assert.deepEqual(missingOf(result), ["Sari"]);
  assert.deepEqual(result.questions, []);
  assert.equal(listText(result), "*Futsal Jumat*\nGOR Merpati jam 19.00\n1. Andi\n2. Budi\n3. Rina\n4. Sari\n5. Dodi");
});

test("several missing names keep the order in which they were written", () => {
  const result = mergeChat("1. Andi\n2. Sari\n\n1. Andi\n2. Dodi\n\n1. Andi\n2. Eko\n\n1. Andi\n2. Wati");
  assert.deepEqual(namesOf(result), ["Andi", "Sari", "Dodi", "Eko", "Wati"]);
  assert.deepEqual(missingOf(result), ["Sari", "Dodi", "Eko"]);
});

test("a missing name that stood first comes first", () => {
  assert.deepEqual(namesOf(mergeChat("1. Sari\n2. Andi\n3. Budi\n\n1. Andi\n2. Budi")), ["Sari", "Andi", "Budi"]);
});

test("capitals, spaces and emoji do not make a second person", () => {
  const result = mergeChat("1. ANDI\n2. budi  santoso\n\n1. Andi 😊\n2. Budi Santoso\n3. Sari");
  assert.deepEqual(namesOf(result), ["Andi", "Budi Santoso", "Sari"]);
  assert.deepEqual(result.questions, []);
});

test("Budi and Budi S: both stay until someone says it is one person", () => {
  const text = "1. Andi\n2. Budi\n\n1. Andi\n2. Budi S\n3. Sari";
  assert.deepEqual(namesOf(mergeChat(text)), ["Andi", "Budi", "Budi S", "Sari"]);
  const same = reply(text, [], "same", "yes");
  assert.deepEqual(namesOf(mergeChat(text, same)), ["Andi", "Budi S", "Sari"]);
  assert.deepEqual(mergeChat(text, same).questions, []);
  const different = reply(text, [], "same", "no");
  assert.deepEqual(namesOf(mergeChat(text, different)), ["Andi", "Budi", "Budi S", "Sari"]);
  assert.deepEqual(mergeChat(text, different).questions, []);
});

test("names that stood in one version together are two people, no question", () => {
  assert.deepEqual(mergeChat("1. Dewi\n2. Dewa\n3. Andi\n\n1. Dewi\n2. Andi").questions, []);
});

test("the newest note wins and the change is shown", () => {
  const text = "1. Andi - 2 porsi\n2. Sari (+1)\n\n1. Andi - 3 porsi\n2. Sari\n3. Dodi ✅";
  const result = mergeChat(text);
  assert.deepEqual(result.people.map(({ text }) => text), ["Andi - 3 porsi", "Sari", "Dodi ✅"]);
  assert.deepEqual(result.people.map(({ change }) => change), [{ from: "2 porsi", to: "3 porsi", text: "Andi - 2 porsi" }, { from: "(+1)", to: "", text: "Sari (+1)" }, null]);
  const old = setAnswer([], { type: "note", key: "sari", value: "Sari (+1)" });
  assert.equal(mergeChat(text, old).people[1].text, "Sari (+1)");
});

test("one tap takes a missing person out, one tap brings them back", () => {
  const out = setAnswer([], { type: "out", key: "sari", value: "yes" });
  const result = mergeChat(FUTSAL, out);
  assert.deepEqual(namesOf(result), ["Andi", "Budi", "Rina", "Dodi"]);
  assert.deepEqual(result.out.map(({ name }) => name), ["Sari"]);
  assert.equal(listAnswers(result, out).length, 1);
  assert.deepEqual(namesOf(mergeChat(FUTSAL, takeBack(out, out[0]))), ["Andi", "Budi", "Rina", "Sari", "Dodi"]);
});

test("someone who says they cancel is asked about, never removed by the page", () => {
  for (const line of ["[23/12 19.05] Rina: Budi batal ya", "[23/12 19.05] Budi: aku ga jadi ikut", "[23/12 19.05] Budi: sorry gak bisa ikut"]) {
    const text = `${FUTSAL}\n${line}`;
    const result = mergeChat(text);
    assert.ok(namesOf(result).includes("Budi"), line);
    const [question] = askedOf(result, "out");
    assert.equal(question.key, "budi", line);
    assert.ok(question.quote.length > 0);
    assert.ok(!namesOf(mergeChat(text, reply(text, [], "out", "yes"))).includes("Budi"), line);
    const kept = mergeChat(text, reply(text, [], "out", "no"));
    assert.ok(namesOf(kept).includes("Budi"), line);
    assert.equal(askedOf(kept, "out").length, 0);
  }
});

test("a cancellation without a known name is shown", () => {
  const result = mergeChat(`${FUTSAL}\n[23/12 19.05] +62 812-3456-7890: aku batal ya`);
  assert.deepEqual(result.unclearCancels, ["aku batal ya"]);
  assert.equal(namesOf(result).length, 5);
});

test("a crossed-out name is asked about", () => {
  const text = "1. Andi\n2. ~Budi~\n3. Sari";
  assert.equal(askedOf(mergeChat(text), "out")[0].key, "budi");
  assert.deepEqual(namesOf(mergeChat(text)), ["Andi", "Budi", "Sari"]);
});

test("the same name twice in one version: both stay until answered", () => {
  const text = "1. Andi\n2. Budi - 2 porsi\n3. Sari\n4. Budi - 1 porsi";
  const result = mergeChat(text);
  assert.deepEqual(namesOf(result), ["Andi", "Budi", "Sari", "Budi"]);
  assert.deepEqual(askedOf(result, "twice")[0].options.map(({ value }) => value), ["two", "Budi - 2 porsi", "Budi - 1 porsi"]);
  assert.deepEqual(namesOf(mergeChat(text, reply(text, [], "twice", "two"))), ["Andi", "Budi", "Sari", "Budi"]);
  const one = mergeChat(text, reply(text, [], "twice", "Budi - 1 porsi"));
  assert.deepEqual(one.people.map(({ text }) => text), ["Andi", "Budi - 1 porsi", "Sari"]);
});

test("a name written twice only in an older version does not vanish quietly", () => {
  const result = mergeChat("1. Budi\n2. Andi\n3. Budi\n\n1. Budi\n2. Andi");
  assert.equal(namesOf(result).filter((name) => name === "Budi").length, 2);
  assert.equal(askedOf(result, "twice").length, 1);
});

test("places: how many there are, how many are left, and too many names", () => {
  const five = mergeChat("Badminton\n1. Andi\n2. Budi\n3.\n4.\n5.");
  assert.equal(five.places, 5);
  assert.equal(listText(five), "Badminton\n1. Andi\n2. Budi\n3. \n4. \n5. ");
  const over = mergeChat("Mobil\n1. Andi\n2. Budi\n3.\n4.\n\nMobil\n1. Andi\n2. Budi\n3. Sari\n4. Dodi\n\nMobil\n1. Andi\n2. Budi\n3. Eko\n4. Wati");
  assert.equal(over.places, 4);
  assert.equal(over.overCount, 2);
  assert.equal(namesOf(over).length, 6);
});

test("places written in words", () => {
  const result = mergeChat("Futsal, maks 3 orang\n1. Andi\n2. Budi\n3. Sari\n\nFutsal, maks 3 orang\n1. Andi\n2. Budi\n3. Dodi");
  assert.deepEqual([result.places, result.overCount], [3, 1]);
});

test("a last empty number only invites the next one: no fixed number of places", () => {
  const result = mergeChat("Arisan\n1. Ani\n2. Beti\n3.\n\nArisan\n1. Ani\n2. Cici\n3.");
  assert.deepEqual(namesOf(result), ["Ani", "Beti", "Cici"]);
  assert.equal(result.overCount, 0);
});

test("two different lists in one paste: ask, do not mix", () => {
  const text = "Futsal Jumat\n1. Andi\n2. Budi\n3. Sari\n\nPesan nasi box\n1. Eko\n2. Wati\n3. Tuti";
  const result = mergeChat(text);
  assert.equal(result.questions[0].type, "list");
  assert.deepEqual(result.people, []);
  const [first, second] = result.questions[0].options;
  assert.match(first.label, /Futsal Jumat/);
  assert.deepEqual(namesOf(mergeChat(text, reply(text, [], "list", first.value))), ["Andi", "Budi", "Sari"]);
  assert.deepEqual(namesOf(mergeChat(text, reply(text, [], "list", second.value))), ["Eko", "Wati", "Tuti"]);
  assert.equal(namesOf(mergeChat(text, reply(text, [], "list", "all"))).length, 6);
});

test("the same friends on another day are another list", () => {
  const result = mergeChat("Futsal Jumat\n1. Andi\n2. Budi\n3. Sari\n\nFutsal Sabtu\n1. Andi\n2. Budi\n3. Dodi");
  assert.equal(result.questions[0].type, "list");
});

test("a changed title is still the same list, and the newest title counts", () => {
  const result = mergeChat("[23/12 18.40] A: Futsal kurang 3\n1. Andi\n2. Budi\n[23/12 18.45] B: Futsal kurang 2\n1. Andi\n2. Budi\n3. Sari");
  assert.deepEqual(result.header, ["Futsal kurang 2"]);
  assert.deepEqual(namesOf(result), ["Andi", "Budi", "Sari"]);
});

test("talk above a version does not become the title", () => {
  const result = mergeChat("*Futsal Jumat*\n1. Andi\n2. Budi\n\noke aku lanjut ya\n\n*Futsal Jumat*\n1. Andi\n2. Budi\n3. Sari");
  assert.deepEqual(result.header, ["*Futsal Jumat*"]);
  assert.deepEqual(result.otherLines.map(({ text }) => text), ["oke aku lanjut ya"]);
});

test("a version without its title does not take the title away", () => {
  const result = mergeChat("[23/12 18.40] A: Futsal Jumat\n1. Andi\n2. Budi\n[23/12 18.45] B: 1. Andi\n2. Budi\n3. Sari");
  assert.deepEqual(result.header, ["Futsal Jumat"]);
});

test("someone who sends only their own line is added and marked", () => {
  const result = mergeChat("[23/12 18.40] A: Futsal\n1. Andi\n2. Budi\n[23/12 18.45] Sari: 3. Sari");
  assert.deepEqual(namesOf(result), ["Andi", "Budi", "Sari"]);
  assert.equal(result.people[2].status, "separate");
});

test("other lines of the newest version stay where they were", () => {
  const result = mergeChat("[23/12 18.40] A: Makan siang\n1. Andi\nmeja 2:\n2. Budi\n\nBayar ke Rina ya\n[23/12 18.45] B: Makan siang\n1. Andi\nmeja 2:\n2. Budi\n3. Sari\n\nBayar ke Rina ya");
  assert.equal(listText(result), "Makan siang\n1. Andi\nmeja 2:\n2. Budi\n3. Sari\n\nBayar ke Rina ya");
});

test("nothing pasted, nothing found", () => {
  assert.equal(mergeChat("").versionCount, 0);
  assert.equal(listText(mergeChat("halo")), "");
});
