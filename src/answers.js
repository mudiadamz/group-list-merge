// What the person chose. An answer is { type, key, value, label }, and there is one for each type and key.

const isFor = (answer, { type, key }) => answer.type === type && answer.key === key;

export const setAnswer = (answers, answer) => [...answers.filter((other) => !isFor(other, answer)), answer];
export const takeBack = (answers, answer) => answers.filter((other) => !isFor(other, answer));

/** The answers that had something to say about this result. */
export const listAnswers = (result, answers) => answers.filter(({ type, key }) => result.applied.has(`${type}:${key}`));
