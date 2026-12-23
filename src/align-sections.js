// Which section of an older version is which section of the result.
import { isMaybeSame, nameKey } from "./names.js";

const PLAIN = { key: "", label: "", isKnown: false, heading: [], isInNewest: true };
const namesIn = (version, { start, count }) => version.entries.slice(start, start + count).map(({ name }) => nameKey(name));

/**
 * { sections, find(versionIndex, position), partOf(version, key), unclear }. `sections` in their order: the newest
 * version's, with those that are gone from it where they stood. `unclear` are the versions (someone's own line) where
 * nothing says which section is meant.
 */
export function alignSections(versions, newest) {
  if (versions.every(({ sections }) => sections.length === 1)) {
    return { isSectioned: false, sections: [PLAIN], find: () => "", partOf: (version) => version.sections[0], unclear: new Set() };
  }
  const result = newest.sections.map((section, i) => ({ ...section, isInNewest: true, isFirst: i === 0 }));
  const keys = new Map([[newest, newest.sections.map(({ key }) => key)]]);
  const unclear = new Set();
  const isOwnLine = (version) => version.isPartial && !version.sections[0].isKnown;
  for (const version of [...versions].reverse()) {
    if (version === newest || isOwnLine(version)) continue;
    keys.set(version, matchSections(version, result, newest));
    addGone(version, keys.get(version), result);
  }
  versions.forEach((version, index) => {
    if (!isOwnLine(version) || version === newest) return;
    const list = versions.slice(0, index).findLast((other) => keys.has(other) && !other.isPartial) ?? newest;
    const [{ firstNumber }] = version.sections;
    const fitting = list.sections.map((section, i) => ({ section, key: keys.get(list)[i] })).filter(({ section }) => isNextNumber(section, firstNumber));
    if (fitting.length !== 1) unclear.add(index);
    keys.set(version, [fitting[0]?.key ?? result[0].key]);
  });
  const find = (versionIndex, position) => {
    const version = versions[versionIndex];
    const at = version.sections.findLastIndex(({ start, count }) => count > 0 && start <= position);
    return keys.get(version)[at];
  };
  return { isSectioned: true, sections: result, find, partOf: (version, key) => version.sections[keys.get(version).indexOf(key)], unclear };
}

const isNextNumber = ({ firstNumber, count, lastNumber }, number) => number !== null && number >= (firstNumber || 1) + count && number <= lastNumber + 1;

function matchSections(version, result, newest) {
  const own = version.sections.map(({ key }) => key);
  const isFree = ({ key }) => !own.includes(key);
  const matched = own.map((key) => (result.some((section) => section.key === key) ? key : null));
  const overlap = (section, key) => {
    const target = newest.sections.find((other) => other.key === key);
    const names = target ? new Set(namesIn(newest, target)) : new Set();
    const mine = namesIn(version, section);
    return mine.filter((name) => names.has(name)).length / Math.max(1, mine.length);
  };
  // A heading with a typing mistake.
  version.sections.forEach(({ label, isKnown }, i) => {
    if (matched[i] !== null || label === "") return;
    const countWords = (text) => text.trim().split(/\s+/).length;
    const alike = result.find((other) => isFree(other) && !(isKnown && other.isKnown) && other.label !== "" && countWords(other.label) === countWords(label) && isMaybeSame(other.label, label));
    if (alike) matched[i] = alike.key;
  });
  // No heading here: the section with the same people, or else the first.
  const plain = own.indexOf("");
  if (plain >= 0 && matched[plain] === null) {
    const free = result.filter(isFree);
    const best = free.reduce((top, section) => (!top || overlap(version.sections[plain], section.key) > overlap(version.sections[plain], top.key) ? section : top), null);
    if (best) matched[plain] = best.key;
  }
  // No heading in the newest version: the one section with most of its people.
  const target = result.find(({ key }) => key === "");
  if (target && isFree(target)) {
    const best = version.sections.map((section, i) => ({ section, i, score: matched[i] === null ? overlap(section, "") : 0 })).reduce((top, one) => (one.score > top.score ? one : top));
    if (best.score >= 0.5) {
      matched[best.i] = "";
      if (target.label === "") Object.assign(target, { label: best.section.label, heading: target.heading.length > 0 ? target.heading : best.section.heading });
    }
  }
  return matched.map((key, i) => key ?? own[i]);
}

// Behind the section it stood behind, or in front of the one it stood in front of.
function addGone(version, matched, result) {
  matched.forEach((key, i) => {
    if (result.some((section) => section.key === key)) return;
    const indexOf = (other) => result.findIndex((section) => section.key === other);
    const before = matched.slice(0, i).map(indexOf).findLast((index) => index >= 0) ?? -1;
    const after = matched.slice(i + 1).map(indexOf).find((index) => index >= 0) ?? result.length;
    result.splice(before >= 0 ? before + 1 : after, 0, { ...version.sections[i], isInNewest: false, isFirst: i === 0 });
  });
}
