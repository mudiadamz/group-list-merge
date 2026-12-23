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

// Every version in its own style, own lines sent alone, numbers used twice, titles left out or with talk above them.
function createMessyChat(seed) {
  const random = createRandom(seed * 7919);
  const pick = (list) => list[random(list.length)];
  const pool = [...NAMES].sort(() => random(3) - 1);
  const isCopied = random(2) === 0;
  const title = pick(TITLES);
  let current = pool.splice(0, 2 + random(3));
  const everyone = [...current];
  const parts = [];
  for (let i = 0; i < 4 + random(5) && pool.length > 0; i++) {
    const mark = pick(MARKS);
    const own = pool.shift();
    everyone.push(own);
    const before = isCopied ? `[23/12 19.${10 + i}] Anggota ${i}: ` : "";
    if (random(5) === 0 && current.length > 1) parts.push(`${before}${current.length + 1}. ${own}`); // only their own line
    else {
      const previous = random(3) === 0 ? current.slice(0, Math.max(1, current.length - 1)) : current;
      const isTwice = random(6) === 0 && mark(1) !== "- ";
      const next = [...previous, own];
      const lines = next.map((name, n) => mark(isTwice && n === next.length - 1 ? n : n + 1) + name + pick(NOTES));
      if (random(5) === 0) lines.splice(1 + random(lines.length), 0, "yang belum bayar segera ya");
      const top = random(5) === 0 ? [] : random(6) === 0 ? ["aku ikut ya", ...title] : title;
      parts.push(before + [...top, ...lines, ...(random(5) === 0 ? ["", "Yang ikut lanjutkan ya"] : [])].join("\n"));
      current = next;
    }
    if (random(3) === 0) parts.push(`${isCopied ? "[23/12 19.40] Tetangga: " : ""}${pick(TALK)}`);
  }
  return { text: parts.join(isCopied ? "\n" : "\n\n"), everyone };
}

test("600 messy groups: every name is in the list, or somewhere the person can see it", () => {
  let listed = 0;
  let total = 0;
  for (let seed = 1; seed <= 600; seed++) {
    const { text, everyone } = createMessyChat(seed);
    let result = mergeChat(text);
    if (result.questions[0]?.type === "list") result = mergeChat(text, [{ type: "list", key: "list", value: "all" }]);
    const keys = new Set(result.people.map(({ name }) => nameKey(name)));
    const visible = nameKey([...result.people.flatMap(({ text: own, change }) => [own, change?.from ?? ""]), ...result.otherLines.map((line) => line.text), listText(result)].join(" "));
    const written = new Set(text.split("\n").map((line) => bare(line.replace(/^\[.*?\] [^:]*: /, "").replace(/^(?:- |(?:\d\ufe0f\u20e3)+ |\d+[.)]? ?)/u, ""))));
    for (const name of everyone) {
      // The first few can be cut off before anyone copies them: only names that were written count.
      if (!written.has(nameKey(name))) continue;
      total++;
      if (keys.has(nameKey(name))) listed++;
      assert.ok(visible.includes(nameKey(name)), `seed ${seed}: ${name}\n${text}\n=> ${listText(result)}`);
    }
  }
  assert.ok(listed / total > 0.99, `${listed} of ${total} names are in the list`);
});

const HEADINGS = [["Pemain", "Cadangan"], ["*Kiper*", "*Pemain*", "*Cadangan*"], ["Tim A:", "Tim B:"], ["HADIR", "TIDAK HADIR"], ["Dewasa", "Anak"], ["Pemain (maks 10 orang)", "Waiting list"], ["", "Cadangan"]];

// People add themselves to a section or move themselves, often in a copy that is not the newest.
function createSectionedChat(seed, isMessy = false) {
  const random = createRandom(seed * 104729);
  const pick = (list) => list[random(list.length)];
  const [title, headings, commonMark, prefix] = [pick(TITLES.filter((lines) => lines.length > 0)), pick(HEADINGS), pick(MARKS), pick(PREFIXES)];
  const gap = random(2) === 0 ? [""] : [];
  const pool = [...NAMES].sort(() => random(3) - 1);
  const versions = [headings.map((_, i) => pool.splice(0, i === 0 ? 3 : 1 + random(2)))];
  const lastSection = new Map();
  const written = [];
  const count = 3 + random(5);
  for (let i = 1; i < count; i++) {
    const next = versions[Math.max(0, versions.length - 1 - random(3))].map((names) => [...names]);
    const from = random(next.length);
    if (random(3) === 0 && next[from].length > 1) next[(from + 1) % next.length].push(next[from].pop()); // somebody moves
    else next[random(next.length)].push(pool.shift());
    versions.push(next);
  }
  const text = versions.map((sections, i) => {
    const mark = isMessy ? pick(MARKS) : commonMark;
    const lines = isMessy && random(5) === 0 ? [] : [...title];
    let shown = sections.map((names, s) => ({ names, s }));
    if (isMessy && random(5) === 0) shown = shown.filter(({ s }) => s !== shown.length - 1); // a section left out
    for (const { names, s } of shown) {
      if (s > 0 || headings[0] === "") lines.push(...(s > 0 ? gap : []));
      if (headings[s] !== "") lines.push(isMessy && random(4) === 0 ? headings[s].toUpperCase() : headings[s]);
      names.forEach((name, n) => lines.push(mark(n + 1) + name + (isMessy ? pick(NOTES) : "")));
      if (isMessy && random(6) === 0) lines.push("yang belum bayar segera ya");
      for (const name of names) {
        lastSection.set(name, s);
        written.push(name);
      }
    }
    const talk = isMessy && random(3) === 0 ? `\n${prefix(i, "Tetangga") || "\n"}${pick(TALK)}` : "";
    return `${prefix(i, `Anggota ${i}`)}${lines.join("\n")}${talk}`;
  }).join(prefix(0, "x") ? "\n" : "\n\n");
  return { text, headings, newest: versions.at(-1), lastSection, versionCount: versions.length, written: new Set(written) };
}

test("400 generated groups with sections: everybody once, in the section where they stood last", () => {
  for (let seed = 1; seed <= 400; seed++) {
    const { text, headings, newest, lastSection, versionCount } = createSectionedChat(seed);
    const result = mergeChat(text);
    const about = `seed ${seed}\n${text}\n=> ${listText(result)}`;
    assert.equal(result.versionCount, versionCount, about);
    assert.equal(result.sections.length, headings.length, about);
    headings.forEach((_, s) => {
      const { people } = result.sections[s];
      assert.deepEqual(people.map(({ name }) => nameKey(name)).sort(), [...lastSection].filter(([, section]) => section === s).map(([name]) => nameKey(name)).sort(), about);
      assert.deepEqual(people.filter(({ status }) => status === "here").map(({ name }) => nameKey(name)), newest[s].map(nameKey), about);
    });
    const again = mergeChat(listText(result));
    assert.deepEqual(again.sections.map(({ people }) => people.map((person) => person.text)), result.sections.map(({ people }) => people.map((person) => person.text)), about);
  }
});

test("600 messy groups with sections: every written name is in sight", () => {
  let listed = 0;
  let total = 0;
  for (let seed = 1; seed <= 600; seed++) {
    const { text, written } = createSectionedChat(seed, true);
    let result = mergeChat(text);
    if (result.questions[0]?.type === "list") result = mergeChat(text, [{ type: "list", key: "list", value: "all" }]);
    const keys = new Set(result.people.map(({ name }) => nameKey(name)));
    const visible = nameKey([...result.people.map((person) => person.text), ...result.otherLines.map((line) => line.text)].join(" "));
    const sent = nameKey(listText(result));
    for (const name of written) {
      total++;
      if (keys.has(nameKey(name)) && sent.includes(nameKey(name))) listed++;
      assert.ok(visible.includes(nameKey(name)), `seed ${seed}: ${name}\n${text}\n=> ${listText(result)}`);
    }
  }
  assert.ok(listed / total > 0.99, `${listed} of ${total} names are in the list`);
});
