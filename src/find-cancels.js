// Who said they are not coming, or was crossed out. Only a reason to ask.
import { saysCancel, saysMyself } from "./cancel-words.js";
import { coreWords, isMaybeSame, nameKey } from "./names.js";

/** { hints: Map of person to quote, unclear: lines without a known name }. */
export function findCancels(people, otherLines, listLines) {
  const hints = new Map();
  const unclear = [];
  const read = ({ text, sender }) => {
    const words = coreWords(`. ${text}`);
    let found = people.filter(({ name }) => coreWords(name).every((word) => words.includes(word)));
    if (found.length === 0) found = people.filter(({ name }) => coreWords(name)[0]?.length > 2 && words.includes(coreWords(name)[0]));
    if (sender && (found.length === 0 || saysMyself(text))) found = [...found, ...findSender(people, sender)];
    for (const person of found) if (!hints.has(person)) hints.set(person, text);
    return found.length > 0;
  };
  for (const line of otherLines) if (saysCancel(line.text) && !read(line)) unclear.push(line.text);
  for (const text of listLines) if (saysCancel(text)) read({ text, sender: "" });
  for (const person of people) {
    const { entry } = person.appearances.at(-1);
    if (entry.isCancelled && !hints.has(person)) hints.set(person, entry.text);
  }
  return { hints, unclear };
}

function findSender(people, sender) {
  const same = people.filter(({ name }) => nameKey(name) === nameKey(sender));
  return same.length > 0 ? same : people.filter(({ name }) => isMaybeSame(name, sender));
}
