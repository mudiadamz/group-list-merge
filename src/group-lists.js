// Keeps different lists in one paste apart: futsal is not the lunch order.
import { nameKey } from "./names.js";
import { lineKey } from "./read-chat.js";

const DAY = /\b(senin|selasa|rabu|kamis|jumat|jum'at|sabtu|ahad)\b/g; // "minggu" is also "week"
const MONTHS = "jan|feb|mar|apr|mei|jun|jul|agu|agt|sep|okt|nov|des";
const DATE = new RegExp(`\\b(\\d{1,2})\\s?(?:[/-]\\s?(\\d{1,2})|(${MONTHS})[a-z]*)\\b`, "g");

/** [{ id, title, versions }], in the order in which they appear. */
export function groupLists(versions) {
  const lists = [];
  for (const version of versions) {
    const described = describe(version);
    const ranked = lists.map((list) => ({ list, score: likeness(described, list) })).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score);
    const home = ranked[0]?.list ?? (version.isPartial ? lists.at(-1) : undefined);
    if (home) home.members.push(described);
    else lists.push({ members: [described] });
  }
  const ids = new Set();
  return lists.map(({ members }) => {
    const titled = members.findLast(({ isTitled }) => isTitled) ?? members.findLast(({ version }) => version.header.length > 0);
    const title = titled?.version.header.find(Boolean) ?? "";
    let id = lineKey(title) || nameKey(members[0].version.entries[0].name);
    while (ids.has(id)) id += "+";
    ids.add(id);
    return { id, title: title.replace(/[*_~]/g, "").trim(), versions: members.map(({ version }) => version) };
  });
}

function describe(version) {
  const title = version.title.filter(Boolean).map(lineKey);
  return {
    version, isTitled: title.length > 0, titles: new Set(title), days: findDays(version.header),
    keys: new Set(version.entries.map(({ name }) => nameKey(name))),
    headings: new Set(version.sections.filter(({ isKnown }) => isKnown).map(({ key }) => key)),
  };
}

// 0: another list. More: the same one, the more the surer.
function likeness(one, { members }) {
  const union = (field) => new Set(members.flatMap((member) => [...member[field]]));
  const [keys, titles, days] = [union("keys"), union("titles"), union("days")];
  if (one.days.size > 0 && days.size > 0 && ![...one.days].some((day) => days.has(day))) return 0;
  const headings = union("headings");
  const isTitled = members.some((member) => member.isTitled);
  // Every list can have "Pemain": the heading only says something where one of the two has no title.
  const isSameTitle = [...one.titles].some((title) => titles.has(title)) || (!(one.isTitled && isTitled) && [...one.headings].some((key) => headings.has(key)));
  const isSameMessage = one.version.message !== null && members.some(({ version }) => version.message === one.version.message);
  if (isSameMessage && !isSameTitle && one.isTitled) return 0;
  const smallest = Math.min(one.keys.size, keys.size);
  const overlap = [...one.keys].filter((key) => keys.has(key)).length / smallest;
  if (isSameTitle) return overlap > 0 || smallest < 3 ? 2 + overlap : 0;
  const hasBothTitles = one.version.header.length > 0 && members.some(({ version }) => version.header.length > 0);
  return overlap >= (hasBothTitles ? 0.5 : 0.3) ? overlap : 0;
}

function findDays(header) {
  const text = header.join("\n").toLowerCase();
  const days = [...text.matchAll(DAY)].map(([, day]) => day.replace("'", ""));
  const dates = [...text.matchAll(DATE)].map(([, day, month, name]) => `${Number(day)}/${month ? Number(month) : MONTHS.split("|").indexOf(name)}`);
  return new Set(dates.length > 0 ? dates : days);
}
