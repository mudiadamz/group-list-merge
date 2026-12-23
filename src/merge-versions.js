// Makes one list out of all versions. What is not certain becomes a question, and until it is answered nobody is left out.
import { noteKey } from "./entry.js";
import { findCancels } from "./find-cancels.js";
import { groupLists } from "./group-lists.js";
import { isMaybeSame, nameKey } from "./names.js";
import { countPlaces } from "./places.js";
import { lineKey, readChat } from "./read-chat.js";

const EMPTY = { people: [], out: [], questions: [], header: [], footer: [], inner: [], places: null, emptyUntil: 0, overCount: 0, unclearCancels: [], versionCount: 0, listTitle: "" };

/**
 * { people, out, questions, header, footer, inner, places, overCount, otherLines, unclearCancels, versionCount, applied }.
 * A person: { id, name, text, status: "here" | "missing" | "separate", lastVersion, lastSender, change }.
 */
export function mergeChat(text, answers = []) {
  const applied = new Set();
  const find = (type, key) => {
    const answer = answers.find((other) => other.type === type && other.key === key);
    if (answer) applied.add(`${type}:${key}`);
    return answer?.value;
  };
  const { versions: all, otherLines } = readChat(text);
  const base = { ...EMPTY, otherLines, applied, versionCount: all.length };
  if (all.length === 0) return base;

  const { versions, title, question } = chooseList(groupLists(all), all, find);
  if (question) return { ...base, questions: [question] };

  const newest = versions.findLast(({ isPartial }) => !isPartial) ?? versions.at(-1);
  const twice = askTwice(versions, find);
  const same = joinSame(twice.people, find);
  for (const person of same.people) describe(person, versions, newest, find);
  const ordered = putInOrder(same.people, versions, newest);

  const header = chooseHeader(versions, newest, find);
  otherLines.push(...findLeftLines(versions, newest, header.lines));
  const cancels = findCancels(ordered, otherLines, [...header.lines, ...newest.footer, ...newest.inner.map((line) => line.text)]);
  const out = ordered.filter(({ id }) => find("out", id) === "yes");
  const people = ordered.filter((person) => !out.includes(person));
  const cancelQuestions = people.filter((person) => cancels.hints.has(person) && find("out", person.id) === undefined).map((person) => askCancel(person, cancels.hints.get(person)));
  const places = countPlaces(versions, newest, header.lines);
  return {
    ...base, people, out, header: header.lines, footer: newest.footer, inner: newest.inner, listTitle: title,
    versionCount: versions.length,
    questions: [...header.questions, ...same.questions, ...twice.questions, ...cancelQuestions],
    ...places, overCount: places.places ? Math.max(0, people.length - places.places) : 0,
    unclearCancels: cancels.unclear,
  };
}

function chooseList(lists, all, find) {
  if (lists.length === 1) return lists[0];
  const choice = find("list", "list");
  if (choice === "all") return { versions: all, title: "" };
  const chosen = lists.find(({ id }) => id === choice);
  if (chosen) return chosen;
  const countNames = ({ versions }) => new Set(versions.flatMap(({ entries }) => entries.map(({ name }) => nameKey(name)))).size;
  const options = lists.map((list) => {
    const first = list.versions.at(-1).entries.slice(0, 2).map(({ name }) => name).join(", ");
    return { label: `${list.title || `List ${first}`} (${countNames(list)} nama)`, value: list.id };
  });
  return { question: { type: "list", key: "list", text: `Ada ${lists.length} list yang beda. Mau pakai yang mana?`, options: [...options, { label: "Ini satu list yang sama", value: "all" }] } };
}

// ---- Who is who ------------------------------------------------------------------

// One person for each name, two when a version has the name twice.
function askTwice(versions, find) {
  const people = new Map();
  versions.forEach((version, versionIndex) => {
    const counts = new Map();
    version.entries.forEach((entry, position) => {
      const sameName = nameKey(entry.name);
      const key = find("apart", sameName) === "yes" ? `${sameName}~${noteKey(entry.note)}` : sameName;
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      const id = count === 1 ? key : `${key}#${count}`;
      if (!people.has(id)) people.set(id, { id, key, appearances: [] });
      people.get(id).appearances.push({ versionIndex, position, entry });
    });
  });
  const questions = [];
  for (const { id, key } of [...people.values()]) {
    if (id !== `${key}#2`) continue;
    const answer = find("twice", key);
    if (answer === "two") continue;
    const copies = [...people.values()].filter((person) => person.key === key);
    const texts = [...new Set(copies.map(({ appearances }) => appearances.at(-1).entry.text))];
    if (answer !== undefined) {
      copies[0].chosenText = answer;
      copies.slice(1).forEach((copy) => people.delete(copy.id));
      continue;
    }
    const { name } = copies[0].appearances.at(-1).entry;
    const one = texts.length === 1 ? [{ label: "Satu orang", value: texts[0] }] : texts.map((text) => ({ label: `Satu orang: ${text}`, value: text }));
    questions.push({ type: "twice", key, name, text: `${name} tertulis ${copies.length} kali di satu versi. Orangnya beda?`, options: [{ label: copies.length === 2 ? "Dua orang" : "Orangnya beda", value: "two" }, ...one] });
  }
  return { people: [...people.values()], questions };
}

// "Budi" in one version and "Budi S" in another. Names that stood in one version together are two people.
function joinSame(list, find) {
  const people = [...list];
  const questions = [];
  const nameOf = (person) => person.appearances.at(-1).entry.name;
  const wereTogether = (a, b) => a.appearances.some(({ versionIndex }) => b.appearances.some((other) => other.versionIndex === versionIndex));
  for (let i = 0; i < people.length; i++) {
    for (let j = i + 1; j < people.length; j++) {
      const [a, b] = [people[i], people[j]];
      if (nameKey(nameOf(a)) === nameKey(nameOf(b)) || !isMaybeSame(nameOf(a), nameOf(b)) || wereTogether(a, b)) continue;
      const key = [a.id, b.id].sort().join("|");
      const answer = find("same", key);
      if (answer === "yes") {
        const appearances = [...a.appearances, ...b.appearances].sort((x, y) => x.versionIndex - y.versionIndex);
        const { id, key: personKey } = appearances.at(-1) === b.appearances.at(-1) ? b : a;
        people[i] = { id, key: personKey, appearances, chosenText: b.chosenText ?? a.chosenText };
        people.splice(j, 1);
        j = i; // the joined person is compared again with everyone after it
      } else if (answer === undefined) {
        questions.push({ type: "same", key, names: [nameOf(a), nameOf(b)], text: `${nameOf(a)} dan ${nameOf(b)}: orang yang sama?`, options: [{ label: "Ya, orang yang sama", value: "yes" }, { label: "Bukan, dua orang", value: "no" }] });
      }
    }
  }
  return { people, questions: questions.filter(({ key }) => key.split("|").every((id) => people.some((person) => person.id === id))) };
}

function describe(person, versions, newest, find) {
  const { appearances } = person;
  const last = appearances.at(-1);
  const inNewest = appearances.find(({ versionIndex }) => versions[versionIndex] === newest);
  const current = inNewest ?? last;
  const before = appearances.findLast((other) => other.versionIndex < current.versionIndex && noteKey(other.entry.note) !== noteKey(current.entry.note));
  person.name = current.entry.name;
  person.text = find("note", person.id) ?? person.chosenText ?? current.entry.text;
  person.status = inNewest ? "here" : appearances.every(({ versionIndex }) => versions[versionIndex].isPartial) ? "separate" : "missing";
  person.newestPosition = inNewest?.position ?? -1;
  person.lastVersion = last.versionIndex + 1;
  person.lastSender = versions[last.versionIndex].sender;
  person.change = before && person.text === current.entry.text ? { from: before.entry.note, to: current.entry.note, text: before.entry.text } : null;
}

// ---- The order, and what stands around the names ---------------------------------

// The order of the newest version. Whoever is missing there comes behind the one they stood behind.
function putInOrder(people, versions, newest) {
  const list = people.filter(({ newestPosition }) => newestPosition >= 0).sort((a, b) => a.newestPosition - b.newestPosition);
  const added = new Set();
  const at = new Map(people.flatMap((person) => person.appearances.map(({ versionIndex, position }) => [`${versionIndex}:${position}`, person])));
  for (const person of people) {
    if (person.newestPosition >= 0) continue;
    const { versionIndex, position } = person.appearances.at(-1);
    let index = -1;
    for (let i = position - 1; i >= 0 && index < 0; i--) index = list.indexOf(at.get(`${versionIndex}:${i}`));
    if (index < 0 && versions[versionIndex].isPartial) index = list.length - 1;
    index++;
    while (added.has(list[index])) index++;
    list.splice(index, 0, person);
    added.add(person);
  }
  return list;
}

function chooseHeader(versions, newest, find) {
  const others = versions.filter((version) => version !== newest && !version.isPartial && version.header.length > 0);
  const last = others.at(-1)?.header ?? [];
  if (newest.header.length === 0 || last.length === 0) return { lines: newest.header.length > 0 ? newest.header : last, questions: [] };
  const known = new Set(others.flatMap(({ header }) => header.filter(Boolean).map(lineKey)));
  if (newest.header.some((line) => line !== "" && known.has(lineKey(line)))) return { lines: newest.header, questions: [] };
  const choice = find("title", "title");
  const [newText, oldText] = [newest.header.join("\n"), last.join("\n")];
  if (choice === newText || choice === oldText) return { lines: choice.split("\n"), questions: [] };
  const labelOf = (lines) => lines.filter(Boolean).join(" / ").replace(/[*_~]/g, "");
  return { lines: newest.header, questions: [{ type: "title", key: "title", text: "Judul di atas list ini beda. Pakai yang mana?", options: [{ label: labelOf(newest.header), value: newText }, { label: labelOf(last), value: oldText }] }] };
}

// What stood around an older version and is no longer there.
function findLeftLines(versions, newest, header) {
  const seen = new Set([...header, ...newest.footer, ...newest.inner.map(({ text }) => text)].map((text) => text.toLowerCase()));
  const left = [];
  for (const { header: above, inner, footer, sender } of versions) {
    for (const text of [...above, ...inner.map((line) => line.text), ...footer]) {
      if (text === "" || seen.has(text.toLowerCase())) continue;
      seen.add(text.toLowerCase());
      left.push({ text, sender });
    }
  }
  return left;
}

const askCancel = ({ id, name }, quote) => ({ type: "out", key: id, name, quote, text: `${name} batal ikut?`, options: [{ label: "Ya, batal ikut", value: "yes" }, { label: "Tetap ikut", value: "no" }] });
