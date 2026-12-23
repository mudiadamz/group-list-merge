import { setAnswer } from "../src/answers.js";
import { mergeChat } from "../src/merge-versions.js";

export const namesOf = (result) => result.people.map(({ name }) => name);
export const missingOf = (result) => result.people.filter(({ status }) => status === "missing").map(({ name }) => name);
export const sectionsOf = (result) => result.sections.map(({ label, people }) => [label, people.map(({ name }) => name)]);
export const askedOf = (result, type) => result.questions.filter((question) => question.type === type);

/** Answer the first question of a type with the option that has this value. */
export function reply(text, answers, type, value) {
  const question = askedOf(mergeChat(text, answers), type)[0];
  if (!question) throw new Error(`no question of type ${type}`);
  if (!question.options.some((option) => option.value === value)) throw new Error(`no option ${value}`);
  return setAnswer(answers, { type, key: question.key, value });
}

export const FUTSAL = `[23/12 18.40] Budi: *Futsal Jumat*
GOR Merpati jam 19.00
1. Andi
2. Budi
[23/12 18.55] Rina: *Futsal Jumat*
GOR Merpati jam 19.00
1. Andi
2. Budi
3. Rina
[23/12 19.01] Sari: *Futsal Jumat*
GOR Merpati jam 19.00
1. Andi
2. Budi
3. Rina
4. Sari
[23/12 19.01] Dodi: *Futsal Jumat*
GOR Merpati jam 19.00
1. Andi
2. Budi
3. Rina
4. Dodi`;
