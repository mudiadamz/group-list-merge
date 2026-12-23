// Which version is newest: the times in the prefixes, but only when they leave no doubt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeChat } from "../src/merge-versions.js";
import { missingOf } from "./helpers.js";

const LISTS = ["Futsal\n1. Andi\n2. Sari", "Futsal\n1. Andi\n2. Dodi"];
/** Two versions with these prefixes: is the second one, "Dodi", the newest? */
const lostBy = (first, second) => missingOf(mergeChat(`${first}${LISTS[0]}\n${second}${LISTS[1]}`));
const inOrder = ["Sari"];
const turned = ["Dodi"];

test("versions pasted in the wrong order are put in order by their times", () => {
  for (const [first, second] of [
    ["[23/12 19.10] A: ", "[23/12 19.02] B: "], ["[24/12 07.10] A: ", "[23/12 19.02] B: "], ["[19.10, 23/12/2026] A: ", "[19.02, 23/12/2026] B: "],
    ["23/12/26 19.10 - A: ", "23/12/26 19.02 - B: "], ["12/23/26, 7:02 PM - A: ", "12/23/26, 11:02 AM - B: "], ["[23/12/26, 19.02.15] A: ", "[23/12/26, 19.02.05] B: "],
    ["[01/01/27 00.10] A: ", "[31/12/26 23.50] B: "], ["12/23/26, 12:05 PM - A: ", "12/23/26, 11:55 AM - B: "], ["12/23/26, 1:05 AM - A: ", "12/23/26, 12:55 AM - B: "],
    ["[05/06 19.10] A: ", "[05/06 19.02] B: "], // which day it is does not matter
  ]) assert.deepEqual(lostBy(first, second), turned, first + second);
  assert.equal(mergeChat(`[23/12 19.10] A: ${LISTS[0]}\n[23/12 19.02] B: ${LISTS[1]}`).isReordered, true);
  assert.equal(mergeChat(`[23/12 19.02] A: ${LISTS[0]}\n[23/12 19.10] B: ${LISTS[1]}`).isReordered, false);
});

test("in doubt the pasted order stays", () => {
  for (const [first, second] of [
    ["[05/06/26 19.10] A: ", "[06/05/26 19.02] B: "], // day or month first
    ["[23/12 9.10] A: ", "[23/12 7.02] B: "], // morning or evening
    ["[1/1 19.10] A: ", "[31/12 19.02] B: "], // without the year
    ["[23/12 19.10] A: ", "23/12/26 19.02 - B: "], // from two phones
    ["[23/12 19.10] A: ", "[12/23 19.02] B: "], ["[23/12 19.10] A: ", "[23/12 19.10] B: "], ["[23/12 25.10] A: ", "[23/12 19.10] B: "], ["[31/02 19.10] A: ", "[23/01 19.10] B: "],
  ]) assert.deepEqual(lostBy(first, second), inOrder, first + second);
  const noTime = `${LISTS[0]}\n\n[23/12 19.10] A: Futsal\n1. Andi\n2. Eko\n[23/12 19.02] B: ${LISTS[1]}`;
  assert.deepEqual(missingOf(mergeChat(noTime)), ["Sari", "Eko"]);
});
