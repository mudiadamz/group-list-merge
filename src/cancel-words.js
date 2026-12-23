// Words that say someone is no longer coming. They only lead to a question.

const CANCEL = /\b(?:batal|cancel+(?:ed)?|mundur|absen|skip|coret|dicoret|hapus|keluar|(?:ga|gak|gk|g|nggak|ngga|engga|enggak|ndak|tidak|tdk|tak)\s?(?:jadi|jd|bisa|bs|ikut|ikutan|dulu))\b/i;
const MYSELF = /\b(?:aku|ku|gw|gue|gua|saya|sy|ane|aq|ak|w)\b/i;

export const saysCancel = (text) => CANCEL.test(text);
export const saysMyself = (text) => MYSELF.test(text);
