// Connects the page to the list. All reading and merging happens in the other modules.
import { listAnswers, setAnswer, takeBack } from "./answers.js";
import { button, byId, copyText, element } from "./dom.js";
import { EXAMPLE } from "./example.js";
import { listText } from "./list-text.js";
import { mergeChat } from "./merge-versions.js";
import { nameKey } from "./names.js";

const NAMES_IN_HEADLINE = 6;
const chat = byId("chat");
let answers = []; // nothing is stored: a new visit starts empty
let cleared = null; // what "Kosongkan" took away, to bring it back
let result = mergeChat("");

function render() {
  result = mergeChat(chat.value, answers);
  const hasText = chat.value.trim() !== "";
  const hasList = result.versionCount > 0;
  const isChosen = result.people.length > 0 || result.out.length > 0;
  byId("result").hidden = !hasList;
  byId("ready").hidden = result.people.length === 0;
  byId("summary").hidden = !isChosen;
  byId("hint").hidden = hasList;
  byId("try-example").hidden = hasText;
  byId("clear-all").hidden = !hasText;
  byId("undo-clear").hidden = hasText || !cleared;
  document.body.classList.toggle("has-list", result.people.length > 0);
  showText("message-paste", hasText && !hasList ? "Belum ketemu list-nya. List dibaca dari baris bernomor seperti “1. Andi” atau “- Andi”." : "");
  showText("message", "");
  renderSummary();
  renderQuestions();
  renderPeople();
  renderAnswers();
  renderOther();
  renderReady();
}

function showText(id, text) {
  byId(id).textContent = text;
  byId(id).hidden = text === "";
}

function answer(change, focusOn) {
  answers = setAnswer(answers, change);
  render();
  moveFocus(focusOn);
}

// The button that was tapped is gone now: go on at the next thing to look at.
function moveFocus(id) {
  const target = id ?? (result.questions.length > 0 ? "questions-title" : result.people.length > 0 ? "headline" : null);
  if (target) byId(target).focus({ preventScroll: true });
}

// ---- What came out ---------------------------------------------------------------

function renderSummary() {
  const missing = result.people.filter(({ status }) => status === "missing").map(({ name }) => name);
  const shown = missing.slice(0, NAMES_IN_HEADLINE).join(", ");
  const more = missing.length > NAMES_IN_HEADLINE ? `, dan ${missing.length - NAMES_IN_HEADLINE} lagi` : "";
  const headline = byId("headline");
  if (missing.length > 0) headline.replaceChildren(`${missing.length} nama sempat hilang: `, element("mark", { textContent: shown + more }));
  else headline.textContent = result.versionCount > 1 ? "Tidak ada nama yang hilang" : "Baru ada satu versi";
  byId("versions").textContent = result.versionCount > 1
    ? `Dari ${result.versionCount} versi. ${result.isReordered ? "Diurutkan dari jam kirimnya." : "Yang paling bawah dianggap paling baru."}`
    : "Tempel juga versi yang lain, supaya nama yang hilang ketahuan.";
  showText("over", result.overCount > 0 ? tellOver(result.people.length, result.places, result.overCount) : "");
}

function renderQuestions() {
  byId("questions").hidden = result.questions.length === 0;
  byId("question-list").replaceChildren(...result.questions.map(({ type, key, text, quote, options, name, names }) => element("li", {},
    element("p", { className: "question-text", textContent: text }),
    ...(quote ? [element("p", { className: "quote", textContent: `“${quote}”` })] : []),
    element("div", { className: "choices" }, ...options.map(({ label, value }) =>
      button(label, () => answer({ type, key, value, label: labelAnswer({ type, value, label, name, names }) }), "choice"))),
  )));
  byId("unclear").hidden = result.unclearCancels.length === 0;
  byId("unclear-list").replaceChildren(...result.unclearCancels.map((text) => element("li", { textContent: `“${text}”` })));
}

function labelAnswer({ type, value, label, name, names }) {
  if (type === "same") return value === "yes" ? `${names.join(" dan ")}: orang yang sama` : `${names.join(" dan ")}: dua orang`;
  if (type === "out") return value === "yes" ? `${name} batal ikut` : `${name} tetap ikut`;
  if (type === "twice") return `${name}: ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
  if (type === "section") return value === "keep" ? `Bagian ${name} masih dipakai` : `Bagian ${name} tidak dipakai lagi (${names.join(", ")})`;
  if (type === "place") return `${name} masuk ${label}`;
  return `${type === "title" ? "Judul" : "List"}: ${label}`;
}

function renderPeople() {
  let total = 0;
  const parts = result.sections.map((section) => {
    const { people, isContinued } = section;
    const list = element("ol", { className: "people" }, ...people.map((person, i) => showPerson(person, (isContinued ? total : 0) + i + 1)));
    total += Math.max(people.length, section.emptyUntil);
    return result.sections.length > 1 || section.label ? element("section", { className: "part" }, ...showHeading(section), list) : list;
  });
  byId("people").replaceChildren(...parts);
}

function showHeading({ label, people, places, overCount }) {
  const count = people.length === 0 ? "belum ada nama" : `${people.length} nama`;
  const heading = element("div", { className: "part-heading" }, element("h3", { textContent: label || result.listTitle || "Bagian pertama" }), element("p", { textContent: count }));
  return overCount > 0 ? [heading, element("p", { className: "over", textContent: tellOver(people.length, places, overCount) })] : [heading];
}

const tellOver = (count, places, over) => `${count} nama untuk ${places} tempat, kelebihan ${over} nama.`;

function showPerson(person, number) {
  const { id, name, text, status, change, movedFrom } = person;
  const row = element("li", { className: status === "here" ? "person" : "person is-missing" }, element("p", { className: "name", textContent: text }));
  row.dataset.number = number;
  if (status !== "here") {
    const out = button("Batal ikut", () => answer({ type: "out", key: id, value: "yes", label: `${name} batal ikut` }, "headline"), "small");
    out.setAttribute("aria-label", `${name} batal ikut`);
    row.append(element("div", { className: "story" }, element("p", { textContent: tellMissing(person) }), out));
  }
  if (movedFrom) row.append(element("div", { className: "story" }, element("p", { textContent: `Tadinya di ${movedFrom}` })));
  if (change) row.append(element("div", { className: "story" }, element("p", { textContent: change.from ? `Catatan dulu: ${change.from}` : `Catatan baru: ${change.to}` }), ...offerNotes(person)));
  return row;
}

function tellMissing({ status, lastVersion, lastSender }) {
  const by = lastSender ? ` (dikirim ${lastSender})` : "";
  return status === "separate" ? `Ditulis terpisah${by}` : `Sempat hilang, terakhir ada di versi ke-${lastVersion}${by}`;
}

function offerNotes({ id, name, change }) {
  if (!change.from) return [];
  const buttons = [button("Pakai yang lama", () => answer({ type: "note", key: id, value: change.text, label: `${name}: pakai “${change.from}”` }, "headline"), "small")];
  if (change.to) buttons.push(button("Ini dua orang", () => answer({ type: "apart", key: nameKey(name), value: "yes", label: `${name}: dua orang` }, "headline"), "small"));
  return buttons;
}

function renderAnswers() {
  const list = listAnswers(result, answers);
  byId("answers").hidden = list.length === 0;
  byId("answer-list").replaceChildren(...list.map((given) => {
    const undo = button("Batalkan", () => {
      answers = takeBack(answers, given);
      render();
      moveFocus();
    }, "small");
    undo.setAttribute("aria-label", `Batalkan: ${given.label}`);
    return element("li", {}, element("span", { textContent: given.label }), undo);
  }));
}

function renderOther() {
  byId("other").hidden = result.otherLines.length === 0;
  byId("other-count").textContent = result.otherLines.length;
  byId("other-list").replaceChildren(...result.otherLines.map(({ sender, text }) => element("li", {}, ...(sender ? [element("b", { textContent: `${sender}: ` })] : []), text)));
}

function renderReady() {
  // The same marks WhatsApp turns into bold.
  byId("bubble").replaceChildren(...listText(result).split(/(\*[^*\n]+\*)/).filter(Boolean)
    .map((part) => (/^\*[^*]+\*$/.test(part) ? element("b", { textContent: part.slice(1, -1) }) : part)));
  const open = result.questions.length;
  showText("problem", open > 0 ? `Masih ada ${open} yang perlu dicek di atas.` : "");
  byId("bar").hidden = result.people.length === 0;
  byId("bar").classList.toggle("has-questions", open > 0);
  byId("bar-label").textContent = open > 0 ? `${open} perlu dicek` : "List lengkap";
  byId("bar-count").textContent = `${result.people.length} nama`;
  byId("bar-link").textContent = open > 0 ? "Cek dulu" : "Lihat hasilnya";
  byId("bar-link").setAttribute("href", open > 0 ? "#questions" : "#ready");
}

// ---- Buttons ---------------------------------------------------------------------

const showResult = () => {
  if (result.versionCount > 0) byId("result").scrollIntoView();
};

chat.addEventListener("input", () => {
  cleared = null;
  render();
});
chat.addEventListener("paste", () => setTimeout(() => {
  chat.blur(); // the keyboard would cover the result
  showResult();
}));

byId("try-example").addEventListener("click", () => {
  chat.value = EXAMPLE;
  answers = [];
  cleared = null;
  render();
  showResult();
  moveFocus("headline");
});

byId("clear-all").addEventListener("click", () => {
  cleared = { text: chat.value, answers };
  chat.value = "";
  answers = [];
  render();
  window.scrollTo(0, 0);
  byId("undo-clear").focus({ preventScroll: true });
});

byId("undo-clear").addEventListener("click", () => {
  chat.value = cleared.text;
  answers = cleared.answers;
  cleared = null;
  render();
  moveFocus();
});

byId("copy").addEventListener("click", async () => {
  const isCopied = await copyText(listText(result));
  showText("message", isCopied ? "Sudah disalin. Tinggal tempel di grup." : "Belum bisa disalin di sini. Tekan lama teksnya, lalu salin.");
});

byId("send").addEventListener("click", async () => {
  const text = listText(result);
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch (error) {
      if (error.name === "AbortError") return; // closed by the person
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
});

render();
byId("try-example").classList.remove("is-waiting"); // last: a tap on it works from here on
