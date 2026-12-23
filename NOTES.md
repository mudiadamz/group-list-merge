# NOTES

## Status

v0.1.0, 2026-12-23. Live at the GitHub Pages address of this repository, so a push to main updates it. `docs/demo.gif` is filmed from `docs/demo-steps.json`.

The address stands in `index.html` (canonical, og:url, og:image), once in `README.md`, in `docs/demo-steps.json` and in the repository's homepage field. Change those when it moves.

Tested with Node and headless Chrome on Windows 11, at 360 and 320 px wide. Not yet tried on a real phone.

## The trouble

In WhatsApp groups people sign up by copying the list and adding their own name. When two people copy the same version at the same time, one name is missing from the next version, and someone has to compare the versions by hand.

## The five checks

1. **One plain sentence**: "Tempel semua versi list dari grup WA, langsung jadi satu list yang lengkap."
2. **A link that works on a phone in ten seconds**: one page, no sign-up, no install, and a "Coba contoh" button. HTML, CSS and scripts together are 58 KB, 19 KB when compressed.
3. **Ends in something they send**: the complete list as text, copied or sent to WhatsApp.
4. **Many people meet it weekly**: futsal, arisan, orders for the office, school events. Several Indonesian guides explain this very copy-and-continue habit, for example https://kumparan.com/how-to-tekno/cara-mengisi-list-di-wa-lengkap-dengan-cara-buatnya-1zkw7KfHKiL, which says that WhatsApp has no feature for it, so it is copy and paste by hand.
5. **One thing with a twist**: https://petunjuk.id/buat-list-wa/ makes lines into a tidy list. This page takes several versions and shows who got lost between them. We found no tool that does this; it was a short search, so "we found none", not "there is none".

**What is not proven**: Threads was searched on 23 Dec 2026 and no post complaining about lost names was found. That names get lost follows from how the habit works. It is our reasoning, not something we have seen in a post.

## How it is built

- `src/message-lines.js` splits a copied chat into messages and reads the number or bullet of a line, `src/entry.js` splits a name from its note, `src/names.js` says when two names may be one person.
- `src/read-chat.js` turns the paste into versions and other lines, `src/group-lists.js` keeps different lists apart, `src/merge-versions.js` makes one list with its open questions, `src/list-text.js` writes the text to send. None of them knows about the page.
- `src/answers.js` holds what the person chose. An answer can always be taken back. `src/app.js` is the page. Nothing is stored.

## Done

- Copied chats with the usual WhatsApp prefixes, or versions one under another. Numbers with a dot, a bracket or nothing, number emoji, bullets, check boxes.
- Names from older versions come back behind the one they stood behind, are marked, and are named on top. "Batal ikut" takes one out, "Batalkan" brings them back.
- Questions with one-tap answers: similar names, the same name twice, someone who says they cancel or is crossed out, two lists in one paste, two titles with nothing in common.
- A changed note is shown next to the name, with "Pakai yang lama" and "Ini dua orang".
- Places: counted from the empty numbers, or read from "maks 10 orang".
- 72 `node --test` tests. The first 44 were written and committed before any code. 16 came from trying odd pastes by hand (about 45) and from looking at the generated ones. 3 run over generated groups where the right answer is known: 300 tidy ones, which must come out exactly right, and 600 messy ones, where every written name must be in sight. 9 check the promises of the page.
- Checked in Chrome: the example, a pasted chat, a question answered, "batal ikut" and undo, copy, share sheet and wa.me (both simulated), clear and undo, two lists. No console error, no sideways scroll, no request to another host, nothing stored. The live page was checked the same way at 360 px.

## Left

- Real phones: the share sheet, pasting and the keyboard were only simulated.
- The lowest version counts as the newest. Times in the prefixes are not compared, so versions pasted in the wrong order give the wrong order of names and notes. No name is lost by it.
- Two sections in one message ("Pemain" and "Cadangan") are two lists: the person picks one at a time. The text to send then has only that section.
- "1. Andi 2. Budi" on one line, "a. Andi" and names separated by commas are not read as a list. They are shown as lines that are not in the list.
- "5 Sari" without a dot, alone in a message, is also only shown there: it looks like "5 orang". The same for a number used twice without dots when a line of text stands in between.
- A bulleted version right above a numbered one, without a name in common, is taken for a description and shown among the lines that are not in the list.
- In "1) Kabel - Budi" the thing is taken for the name and the person for the note. When Sari replaces Budi, that is shown as a changed note, not among the missing names on top. The same for "Andi, Budi" on one line.
- "Budi Santoso" in one version and "Budi Hartono" in another are two people without a question.
- An extra line under a name ("2 porsi pedas") stays in its place, but a missing name put back behind that person comes before it.
- `docs/demo.gif` does not show a question being answered.

## Hardest decision

When to ask. "Rina" and "Rini", "Andi" and "Andika" are all near typos, and in a list of thirty names there are many of them. Asking about each would bury the one question that matters. So the page only asks when the two names never stood in one version together: whoever wrote both in one list knew that they are two people. Until the answer comes both stay in the list, because one name too many is seen by the group, and one too few is the very trouble this page is for.

## The mistakes

- All 44 tests were green at the first run, and the page would still have lost people. "3 Pak Budi" without a dot was taken for an amount, because "pak" also means a pack, and "4 Mei" for a date. The tests with bare numbers happened to use names without "Pak". It showed up when reading the word list again while trying odd pastes.
- What stood around older versions disappeared without a word: a line like "Budi ga jadi ya" under the second of five versions was neither in the list nor among the unread lines. Now everything that is not in the newest version can be looked at, and is searched for cancellations.
- "3 Siti" and "3 Budi" below each other, two people with the same number, lost the second one from the list when written without dots. The tidy generated groups never made that. The messy generated groups found it: 60 of about 4980 names were only among the unread lines.
- After that fix 29 were left, and these notes already said that those were lines sent alone. Looking at them showed something else: whole versions were unread, because a line of text stood between "1 Andi" and "2 Budi", or because a bulleted version was pasted next to numbered ones. Now 4 are left, all of them visible among the unread lines.
- The first preview picture came out in the wrong font, because of a quote inside a quote. Seen on the picture, not in a test.
