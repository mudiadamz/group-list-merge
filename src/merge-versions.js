// Makes one list out of all versions. What is not certain becomes a question, and until it is answered nobody is left out.
import { alignSections } from "./align-sections.js";
import { noteKey } from "./entry.js";
import { findCancels } from "./find-cancels.js";
import { groupLists } from "./group-lists.js";
import { isMaybeSame, nameKey } from "./names.js";
import { countPlaces } from "./places.js";
import { lineKey, readChat } from "./read-chat.js";
import { isForBoth, isReserve, readLabel } from "./sections.js";

const EMPTY = { people: [], out: [], questions: [], header: [], footer: [], sections: [], unclearCancels: [], versionCount: 0, listTitle: "" };

/**
 * { people, out, questions, header, footer, sections, places, overCount, otherLines, unclearCancels, versionCount, isReordered, applied }.
 * A person: { id, name, text, status: "here" | "missing" | "separate", section, movedFrom, lastVersion, lastSender, change }.
 * A section: { key, label, heading, inner, people, places, emptyUntil, overCount, isInNewest, isContinued }. There is always
 * one; a plain list has one without a label. `places` and `overCount` of the whole are those of a plain list.
 */
export function mergeChat(text, answers = []) {
  const applied = new Set();
  const find = (type, key) => {
    const answer = answers.find((other) => other.type === type && other.key === key);
    if (answer) applied.add(`${type}:${key}`);
    return answer?.value;
  };
  const { versions: all, otherLines, isReordered } = readChat(text);
  const base = { ...EMPTY, otherLines, applied, isReordered, versionCount: all.length, places: null, overCount: 0 };
  if (all.length === 0) return base;

  const { versions, title, question } = chooseList(groupLists(all), all, find);
  if (question) return { ...base, questions: [question] };

  const newest = versions.findLast(({ isPartial }) => !isPartial) ?? versions.at(-1);
  const aligned = alignSections(versions, newest);
  const twice = askTwice(versions, aligned, find);
  const same = joinSame(twice.people, find);
  for (const person of same.people) describe(person, versions, newest, aligned, find);
  const ordered = aligned.sections.flatMap(({ key }) => putInOrder(same.people.filter(({ section }) => section === key), versions));

  const header = chooseHeader(versions, newest, aligned.isSectioned ? "title" : "header", find);
  const gone = askGone(aligned.sections, ordered, find);
  const isOut = ({ id, section }) => find("out", id) === "yes" || gone.dropped.has(section);
  const out = ordered.filter(isOut);
  const people = ordered.filter((person) => !isOut(person));
  const sections = finishSections(aligned, people, versions, newest, header.lines);

  otherLines.push(...findLeftLines(versions, newest, [...header.lines, ...sections.flatMap(({ heading }) => heading)], aligned.isSectioned));
  const cancels = findCancels(ordered, otherLines.filter(({ text: line }) => !readLabel(line)), [...header.lines, ...newest.footer, ...newest.inner.map((line) => line.text)]);
  const cancelQuestions = people.filter((person) => cancels.hints.has(person) && find("out", person.id) === undefined).map((person) => askCancel(person, cancels.hints.get(person)));
  return {
    ...base, people, out, sections, header: header.lines, footer: newest.footer, listTitle: title,
    versionCount: versions.length,
    questions: [...header.questions, ...gone.questions, ...askPlace(people, aligned.sections, find), ...same.questions, ...twice.questions, ...cancelQuestions],
    places: aligned.isSectioned ? null : sections[0].places, overCount: aligned.isSectioned ? 0 : sections[0].overCount,
    unclearCancels: cancels.unclear,
  };
}

// ---- Sections ---------------------------------------------------------------------

// A section that the newest version does not have: forgotten, or no longer needed?
function askGone(sections, people, find) {
  const questions = [];
  const dropped = new Set();
  for (const { key, label, isInNewest } of sections) {
    const names = people.filter((person) => person.section === key).map(({ name }) => name);
    if (isInNewest || names.length === 0) continue;
    const answer = find("section", key);
    if (answer === "drop") dropped.add(key);
    if (answer !== undefined) continue;
    questions.push({ type: "section", key, name: label, names, text: `Bagian ${label} tidak ada di versi terbaru. Masih dipakai?`, quote: names.join(", "), options: [{ label: "Masih", value: "keep" }, { label: "Sudah tidak", value: "drop" }] });
  }
  return { questions, dropped };
}

// "9. Wati" sent alone, and no section is waiting for a number 9.
function askPlace(people, sections, find) {
  return people.filter((person) => person.isPlaceUnclear && find("place", person.id) === undefined).map(({ id, name }) => (
    { type: "place", key: id, name, text: `${name} masuk bagian mana?`, options: sections.map(({ key, label }) => ({ label: label || "Bagian pertama", value: key })) }));
}

function finishSections({ sections, partOf, isSectioned }, people, versions, newest, header) {
  const full = versions.filter(({ isPartial }) => !isPartial);
  const takers = sections.filter(({ key }) => !isReserve(key));
  const shown = sections.map((section) => ({ ...section, people: people.filter((person) => person.section === section.key) }))
    .filter((section) => section.isInNewest || section.people.length > 0);
  return shown.map((section, i) => {
    const { key, isInNewest, isFirst } = section;
    const own = isInNewest ? partOf(newest, key) : null;
    const above = i > 0 && isInNewest ? partOf(newest, shown[i - 1].key) : null;
    let heading = section.heading;
    if (i === 0) heading = heading.slice(Math.max(0, heading.findIndex((line) => line !== "")));
    else if (isFirst) heading = ["", ...heading];
    // "maks 10 orang" in the title counts where only one section takes places.
    const isMeant = !isSectioned || (takers.length === 1 && takers[0].key === key);
    const parts = full.map((version) => partOf(version, key)).filter(Boolean);
    const { places, emptyUntil } = countPlaces(parts, own, isMeant ? [...heading, ...header] : heading);
    return {
      key, label: section.label, heading, isInNewest, people: section.people, inner: own?.inner ?? [], places, emptyUntil,
      overCount: places ? Math.max(0, section.people.length - places) : 0,
      isContinued: Boolean(above && own.firstNumber > 1 && own.firstNumber === above.lastNumber + 1),
    };
  });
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

// One person for each name, two when a version has the name twice. Between two of one name, the section decides who is who.
function askTwice(versions, { sections, find: sectionAt }, find) {
  const people = new Map();
  versions.forEach((version, versionIndex) => {
    const places = version.entries.map((entry, position) => {
      const sameName = nameKey(entry.name);
      const key = find("apart", sameName) === "yes" ? `${sameName}~${noteKey(entry.note)}` : sameName;
      const section = sectionAt(versionIndex, position);
      return { key, section, appearance: { versionIndex, position, entry, section } };
    });
    const isFree = (person) => person.appearances.at(-1).versionIndex !== versionIndex;
    const add = (place, person) => {
      person.appearances.push(place.appearance);
      place.isKnown = true;
    };
    for (const isMatch of [(person, place) => person.appearances.at(-1).section === place.section, () => true]) {
      for (const place of places) {
        if (place.isKnown) continue;
        const person = (people.get(place.key) ?? []).find((one) => isFree(one) && isMatch(one, place));
        if (person) add(place, person);
      }
    }
    for (const place of places) {
      if (place.isKnown) continue;
      const copies = people.get(place.key) ?? [];
      people.set(place.key, copies);
      copies.push({ id: copies.length === 0 ? place.key : `${place.key}#${copies.length + 1}`, key: place.key, appearances: [] });
      add(place, copies.at(-1));
    }
  });
  const questions = [];
  const labelOf = (key) => sections.find((section) => section.key === key);
  for (const [key, copies] of people) {
    if (copies.length === 1) continue;
    const standing = copies.map(({ appearances }) => ({ key: appearances.at(-1).section, text: appearances.at(-1).entry.text }));
    const isApart = new Set(standing.map((one) => one.key)).size === copies.length;
    // One name under "Nasi goreng" and under "Es teh" is somebody who takes both.
    if (isApart && standing.some((one) => isForBoth(one.key) || (!labelOf(one.key)?.isKnown && labelOf(one.key)?.label))) continue;
    const answer = find("twice", key);
    if (answer === "two") continue;
    if (answer !== undefined) {
      const chosen = isApart ? standing.findIndex((one) => one.key === answer) : -1;
      if (chosen < 0) copies[0].chosenText = answer;
      else Object.assign(copies[0], joinCopies(copies, chosen), { chosenText: standing[chosen].text, chosenSection: answer });
      copies.length = 1;
      continue;
    }
    const { name } = copies[0].appearances.at(-1).entry;
    const texts = [...new Set(standing.map(({ text }) => text))];
    const one = isApart ? standing.map(({ key: value }) => ({ label: `Satu orang, di ${labelOf(value)?.label || "bagian pertama"}`, value }))
      : texts.length === 1 ? [{ label: "Satu orang", value: texts[0] }] : texts.map((text) => ({ label: `Satu orang: ${text}`, value: text }));
    questions.push({ type: "twice", key, name, text: `${name} tertulis ${copies.length} kali di satu versi. Orangnya beda?`, options: [{ label: copies.length === 2 ? "Dua orang" : "Orangnya beda", value: "two" }, ...one] });
  }
  const order = [...people.values()].flat();
  return { people: order.sort((a, b) => comparePlaces(a.appearances[0], b.appearances[0])), questions };
}

const comparePlaces = (a, b) => a.versionIndex - b.versionIndex || a.position - b.position;

// Every version where one of them stood, and in each the place that was chosen, if they stood there too.
function joinCopies(copies, chosen) {
  const byVersion = new Map();
  for (const copy of [copies[chosen], ...copies]) for (const one of copy.appearances) if (!byVersion.has(one.versionIndex)) byVersion.set(one.versionIndex, one);
  return { appearances: [...byVersion.values()].sort(comparePlaces) };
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
        people[i] = { id, key: personKey, appearances, chosenText: b.chosenText ?? a.chosenText, chosenSection: b.chosenSection ?? a.chosenSection };
        people.splice(j, 1);
        j = i; // the joined person is compared again with everyone after it
      } else if (answer === undefined) {
        questions.push({ type: "same", key, names: [nameOf(a), nameOf(b)], text: `${nameOf(a)} dan ${nameOf(b)}: orang yang sama?`, options: [{ label: "Ya, orang yang sama", value: "yes" }, { label: "Bukan, dua orang", value: "no" }] });
      }
    }
  }
  return { people, questions: questions.filter(({ key }) => key.split("|").every((id) => people.some((person) => person.id === id))) };
}

function describe(person, versions, newest, { sections, unclear }, find) {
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
  person.isPlaceUnclear = person.status === "separate" && unclear.has(last.versionIndex);
  person.section = person.chosenSection ?? (person.isPlaceUnclear ? find("place", person.id) : undefined) ?? current.section;
  person.isPlaced = person.section !== current.section;
  const movedFrom = appearances.findLast((other) => other.versionIndex < current.versionIndex)?.section ?? person.section;
  person.movedFrom = inNewest && movedFrom !== person.section ? sections.find(({ key }) => key === movedFrom)?.label ?? "" : "";
  person.change = before && person.text === current.entry.text ? { from: before.entry.note, to: current.entry.note, text: before.entry.text } : null;
}

// ---- The order, and what stands around the names ---------------------------------

// The order of the newest version, within a section. Whoever is missing there comes behind the one they stood behind.
function putInOrder(people, versions) {
  const list = people.filter(({ newestPosition }) => newestPosition >= 0).sort((a, b) => a.isPlaced - b.isPlaced || a.newestPosition - b.newestPosition);
  const added = new Set();
  const at = new Map(people.flatMap((person) => person.appearances.map(({ versionIndex, position, section }) => [`${versionIndex}:${position}`, { person, section }])));
  for (const person of people) {
    if (person.newestPosition >= 0) continue;
    const { versionIndex, position, section } = person.appearances.at(-1);
    let index = -1;
    for (let i = position - 1; i >= 0 && index < 0; i--) {
      const above = at.get(`${versionIndex}:${i}`);
      if (above?.section === section) index = list.indexOf(above.person);
    }
    if (index < 0 && (versions[versionIndex].isPartial || person.isPlaced)) index = list.length - 1;
    index++;
    while (added.has(list[index])) index++;
    list.splice(index, 0, person);
    added.add(person);
  }
  return list;
}

function chooseHeader(versions, newest, field, find) {
  const others = versions.filter((version) => version !== newest && !version.isPartial && version[field].length > 0);
  const last = others.at(-1)?.[field] ?? [];
  if (newest[field].length === 0 || last.length === 0) return { lines: newest[field].length > 0 ? newest[field] : last, questions: [] };
  const known = new Set(others.flatMap((version) => version[field].filter(Boolean).map(lineKey)));
  if (newest[field].some((line) => line !== "" && known.has(lineKey(line)))) return { lines: newest[field], questions: [] };
  const choice = find("title", "title");
  const [newText, oldText] = [newest[field].join("\n"), last.join("\n")];
  if (choice === newText || choice === oldText) return { lines: choice.split("\n"), questions: [] };
  const labelOf = (lines) => lines.filter(Boolean).join(" / ").replace(/[*_~]/g, "");
  return { lines: newest[field], questions: [{ type: "title", key: "title", text: "Judul di atas list ini beda. Pakai yang mana?", options: [{ label: labelOf(newest[field]), value: newText }, { label: labelOf(last), value: oldText }] }] };
}

// What stood around an older version and is no longer there.
function findLeftLines(versions, newest, header, isSectioned) {
  const seen = new Set([...header, ...newest.footer, ...newest.inner.map(({ text }) => text)].map((text) => text.toLowerCase()));
  const left = [];
  for (const { header: above, sections, inner, footer, sender } of versions) {
    for (const text of [...above, ...sections.slice(1).flatMap(({ heading }) => heading), ...inner.map((line) => line.text), ...footer]) {
      if (text === "" || seen.has(text.toLowerCase()) || (isSectioned && readLabel(text))) continue;
      seen.add(text.toLowerCase());
      left.push({ text, sender });
    }
  }
  return left;
}

const askCancel = ({ id, name }, quote) => ({ type: "out", key: id, name, quote, text: `${name} batal ikut?`, options: [{ label: "Ya, batal ikut", value: "yes" }, { label: "Tetap ikut", value: "no" }] });
