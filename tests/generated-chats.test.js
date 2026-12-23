// Made-up groups where the right answer is known: people copy an old version, add themselves and overwrite each other.
import { test } from "node:test";
import assert from "node:assert/strict";
import { listText } from "../src/list-text.js";
import { mergeChat } from "../src/merge-versions.js";
import { nameKey } from "../src/names.js";

const NAMES = "Andi,Budi Santoso,Sari,Dodi,Eko P,Wati,Bu Rina,Pak Joko,Gita,Hendra,Intan,Kiki,Lina M,Mamat,Nur Aini,Oki,Putri,Qori,Rudi RT 5,Siti,Tono,Umar,Vina,Wawan,Yanti,Zaki,Budi,Rudi,Andika,Dewi Lestari".split(",");
const TITLES = [["*Futsal Jumat*", "GOR Merpati jam 19.00"], ["Pesan nasi box", "Rp 25.000 / box"], ["ARISAN RT 5", "", "Rumah Bu Tuti, 26/12"], [], ["List ikut makrab:"]];
const NOTES = ["", "", "", " - 2 porsi", " (+1)", " ✅", " lunas", " 😊", ", bawa motor"];
const MARKS = [(n) => `${n}. `, (n) => `${n}) `, (n) => `${n} `, () => "- ", (n) => `${n}.`, (n) => `${[...String(n)].map((digit) => `${digit}\ufe0f\u20e3`).join("")} `];
const PREFIXES = [(i, who) => `[23/12 19.${10 + i}] ${who}: `, (i, who) => `23/12/26 19.${10 + i} - ${who}: `, () => ""];
const TALK = ["oke siap", "jam berapa kumpulnya?", "3 orang lagi ya", "mantap 👍", "besok hujan ga ya", "https://maps.example/gor"];

function createRandom(seed) {
  let state = seed;
  return (count) => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return Math.floor((state / 2147483648) * count);
  };
}

function createChat(seed) {
  const random = createRandom(seed);
  const pick = (list) => list[random(list.length)];
  const [title, mark, prefix] = [pick(TITLES), pick(MARKS), pick(PREFIXES)];
  const pool = [...NAMES].sort(() => random(3) - 1);
  const places = random(3) === 0 && mark(1) !== "- " ? 12 : 0;
  const line = (text) => (random(6) === 0 ? text.toUpperCase() : text);
  let versions = [pool.splice(0, 3).map((name) => name + pick(NOTES))];
  const everyone = new Map(versions[0].map((text) => [text, true]));
  const count = 3 + random(5);
  for (let i = 1; i < count; i++) {
    const source = versions[Math.max(0, versions.length - 1 - random(3))]; // sometimes not the newest
    const own = pool.shift() + pick(NOTES);
    everyone.set(own, true);
    versions.push([...source.map(line), own]);
  }
  const text = versions.map((entries, i) => {
    const lines = [...title, ...entries.map((entry, n) => mark(n + 1) + entry)];
    for (let n = entries.length + 1; n <= places; n++) lines.push(`${n}.`);
    const talk = random(2) === 0 ? `${prefix(i, "Tetangga")}${pick(TALK)}\n` : "";
    return `${prefix(i, `Anggota ${i}`)}${lines.join("\n")}\n${prefix(0, "x") ? "" : "\n"}${talk}${talk && !prefix(0, "x") ? "\n" : ""}`;
  }).join("");
  return { text, everyone: [...everyone.keys()], newest: versions.at(-1), versionCount: versions.length };
}

const bare = (entry) => nameKey(entry.split(/ - | \(| ✅| lunas| 😊|, /i)[0]);

test("300 generated groups: nobody is missing, nobody is made up, the missing ones are named", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const { text, everyone, newest, versionCount } = createChat(seed);
    let result = mergeChat(text);
    if (result.questions[0]?.type === "list") {
      result = mergeChat(text, [{ type: "list", key: "list", value: "all" }]);
      assert.fail(`seed ${seed}: one list was read as several\n${text}`);
    }
    const about = `seed ${seed}\n${text}\n=> ${listText(result)}`;
    assert.equal(result.versionCount, versionCount, about);
    assert.deepEqual(result.people.map(({ name }) => nameKey(name)).sort(), everyone.map(bare).sort(), about);
    const inNewest = new Set(newest.map(bare));
    assert.deepEqual(result.people.filter(({ status }) => status !== "here").map(({ name }) => nameKey(name)).sort(), everyone.map(bare).filter((key) => !inNewest.has(key)).sort(), about);
    assert.deepEqual(result.people.filter(({ status }) => status === "here").map(({ name }) => nameKey(name)), newest.map(bare), about);
  }
});

test("the text that comes out can be pasted again and gives the same list", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const first = mergeChat(createChat(seed).text);
    const again = mergeChat(listText(first));
    assert.deepEqual(again.people.map(({ text }) => text), first.people.map(({ text }) => text), `seed ${seed}`);
    assert.deepEqual(again.people.filter(({ status }) => status !== "here"), []);
  }
});
