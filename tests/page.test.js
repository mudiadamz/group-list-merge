// Promises of the page that can be checked in its files.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { EXAMPLE } from "../src/example.js";
import { mergeChat } from "../src/merge-versions.js";
import { missingOf } from "./helpers.js";
import { openPage } from "./open-page.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const html = read("index.html");
const scripts = readdirSync(new URL("../src/", import.meta.url)).map((name) => [name, read(`src/${name}`)]);

test("nothing is loaded from or sent to another host", () => {
  const policy = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)[1];
  assert.equal(policy, "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'");
  const loading = html.replace(/<link rel="canonical"[^>]*>/, ""); // names the page's own address, loads nothing
  for (const [, url] of loading.matchAll(/<(?:script|link|img|a)\b[^>]*?(?:src|href)="([^"]+)"/g)) assert.match(url, /^(?:\.\/|#)/);
  assert.doesNotMatch(read("styles.css"), /url\(/);
  for (const [name, code] of scripts) {
    assert.doesNotMatch(code, /\b(?:fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource)\b/, name);
    // The one address in the code opens WhatsApp when the person taps "Kirim".
    assert.doesNotMatch(code.replace("https://wa.me/?text=", ""), /https?:\/\//, name);
  }
});

test("nothing is stored, and the page says so", () => {
  for (const [name, code] of scripts) assert.doesNotMatch(code, /localStorage|sessionStorage|indexedDB|document\.cookie/, name);
  assert.match(html, /<p class="privacy">Semuanya tetap di HP kamu\. Tidak ada yang dikirim atau disimpan\.<\/p>/);
});

test("pasted text never becomes HTML", () => {
  for (const [name, code] of scripts) assert.doesNotMatch(code, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(/, name);
});

test("the rules know nothing about the page", () => {
  for (const [name, code] of scripts) if (!["app.js", "dom.js"].includes(name)) assert.doesNotMatch(code, /\b(?:document|window|navigator)\b/, name);
});

test("no lookbehind in regular expressions: iPhones before iOS 16.4 cannot load it", () => {
  for (const [name, code] of scripts) assert.doesNotMatch(code, /\(\?<[=!]/, name);
});

test("every element the code asks for is in the page", () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
  for (const [name, code] of scripts) for (const [, id] of code.matchAll(/(?:byId|showText)\("([^"]+)"/g)) assert.ok(ids.has(id), `${name}: ${id}`);
});

test("language, icons, a label for the box and a type for every button", () => {
  assert.match(html, /<html lang="id">/);
  assert.match(html, /<label for="chat">/);
  const icons = [...html.matchAll(/rel="(?:icon|apple-touch-icon)"[^>]*href="\.\/([^"]+)"/g)];
  assert.equal(icons.length, 2);
  for (const [, icon] of icons) assert.ok(statSync(new URL(`../${icon}`, import.meta.url)).size > 0, icon);
  for (const [tag] of html.matchAll(/<button\b[^>]*>/g)) assert.match(tag, /type="button"/);
});

test("a shared link shows a picture of the right size, at the page's own address", () => {
  const live = html.match(/<link rel="canonical" href="([^"]+)">/)[1];
  const tag = (name) => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]+)"`))?.[1];
  assert.equal(tag("og:url"), live);
  assert.ok(tag("og:image").startsWith(live));
  const png = readFileSync(new URL(`../${tag("og:image").slice(live.length)}`, import.meta.url));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
});

test("the example shows what the page is for: two names are back, one question", () => {
  const result = mergeChat(EXAMPLE);
  assert.deepEqual(missingOf(result), ["Sari", "Dodi"]);
  assert.deepEqual(result.questions.map(({ text }) => text), ["Budi batal ikut?"]);
});

test("text pasted before the script runs is kept and read", async () => {
  const text = "1. Andi\n2. Budi";
  const page = await openPage({ early: { chat: text }, focused: "chat" });
  assert.equal(page.byId("chat").value, text);
  assert.equal(page.byId("result").hidden, false);
  assert.equal(page.byId("bar-count").textContent, "2 nama");
  assert.equal(page.focused(), "chat");
});

test("the example is only offered once a tap on it works, and its room is kept until then", async () => {
  assert.match(read("styles.css"), /\.is-waiting \{ visibility: hidden; \}/);
  const page = await openPage();
  const example = page.byId("try-example");
  assert.equal(page.wasWaiting, true);
  assert.equal(example.classList.contains("is-waiting"), false);
  example.fire("click");
  assert.notEqual(page.byId("chat").value, "");
  assert.match(read("src/app.js"), /render\(\);[\s\S]*classList\.remove\("is-waiting"\);[^\n]*\n\}?\s*$/);
});
