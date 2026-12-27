# NOTES

## Status

v0.2.0, 2026-12-24. Live at https://gabung.admuiux.com since 2026-12-25 (the Vercel project group-list-merge, updated by a push to main). `docs/demo.gif` is filmed from `docs/demo-steps.json`. The steps, the first screen and the example were compared between v0.1.0 and v0.2.0 at 360, 320 and 1200 px: the same pictures, pixel for pixel.

The address stands in `index.html` (canonical, og:url, og:image), once in `README.md`, in `docs/demo-steps.json` and in the repository's homepage field. Change those when it moves.

The first address, https://mudiadamz.github.io/group-list-merge/, stays online without a redirect, as it is already shared. A push to main updates it too. `.vercelignore` keeps everything the page does not need off the Vercel address.

Tested with Node and headless Chrome on Windows 11, at 360 and 320 px wide. Not yet tried on a real phone.

## The trouble

In WhatsApp groups people sign up by copying the list and adding their own name. When two people copy the same version at the same time, one name is missing from the next version, and someone has to compare the versions by hand.

## The five checks

1. **One plain sentence**: "Tempel semua versi list dari grup WA, langsung jadi satu list yang lengkap."
2. **A link that works on a phone in ten seconds**: one page, no sign-up, no install, and a "Coba contoh" button. HTML, CSS and scripts together are 89 KB, 33 KB when compressed.
3. **Ends in something they send**: the complete list as text, copied or sent to WhatsApp.
4. **Many people meet it weekly**: futsal, arisan, orders for the office, school events. Several Indonesian guides explain this very copy-and-continue habit, for example https://kumparan.com/how-to-tekno/cara-mengisi-list-di-wa-lengkap-dengan-cara-buatnya-1zkw7KfHKiL, which says that WhatsApp has no feature for it, so it is copy and paste by hand.
5. **One thing with a twist**: https://petunjuk.id/buat-list-wa/ makes lines into a tidy list. This page takes several versions and shows who got lost between them. We found no tool that does this; it was a short search, so "we found none", not "there is none".

**What is not proven**: Threads was searched on 23 Dec 2026 and no post complaining about lost names was found. That names get lost follows from how the habit works. It is our reasoning, not something we have seen in a post.

## How it is built

- `src/message-lines.js` splits a copied chat into messages and reads the number or bullet of a line, `src/entry.js` splits a name from its note, `src/names.js` says when two names may be one person.
- `src/read-chat.js` turns the paste into versions and other lines, `src/group-lists.js` keeps different lists apart, `src/merge-versions.js` makes one list with its open questions, `src/list-text.js` writes the text to send. None of them knows about the page.
- `src/sections.js` knows the headings ("Pemain", "Tim A"), `src/align-sections.js` says which section of an older version is which one of the result, `src/one-line.js` cuts "1. Andi 2. Budi" into lines, `src/time-order.js` reads the times in the prefixes.
- `src/answers.js` holds what the person chose. An answer can always be taken back. `src/app.js` is the page. Nothing is stored.

## Done

- Copied chats with the usual WhatsApp prefixes, or versions one under another. Numbers with a dot, a bracket or nothing, number emoji, bullets, check boxes.
- Names from older versions come back behind the one they stood behind, are marked, and are named on top. "Batal ikut" takes one out, "Batalkan" brings them back.
- Questions with one-tap answers: similar names, the same name twice, someone who says they cancel or is crossed out, two lists in one paste, two titles with nothing in common.
- A changed note is shown next to the name, with "Pakai yang lama" and "Ini dua orang".
- Places: counted from the empty numbers, or read from "maks 10 orang".
- Sections: what stands together in one message is one list with sections, each with its heading, numbers and places. Who moved is one person, where the newest version puts them, with "Tadinya di Cadangan". Who is missing comes back in the section they stood in last. A section that is gone from the newest version stays in sight with a question. Someone's own line goes to the section where its number fits, otherwise the page asks.
- Without senders nobody can see where a message ends. There only the usual headings (the word list in `src/sections.js`) go on with the same list.
- Several people on one line, when the numbers go on one after another and are followed by a name.
- Versions in the order of their times, when every version has one and all can be read in one way only. "05/06" next to "06/05", "9.10" without anything that shows a 24-hour clock, December next to January without a year, or prefixes of two kinds: the pasted order stays.
- 102 `node --test` tests. For v0.2.0 the tests of the three new things were committed failing, before the code; 5 more came from pasting 34 odd chats by hand and from looking at the screenshots. 5 run over generated groups: 300 tidy plain ones and 400 tidy ones with sections, which must come out exactly right, and 600 messy ones of each kind, where every written name must be in sight.
- Checked in Chrome: the example, a pasted chat, a question answered, "batal ikut" and undo, copy, share sheet and wa.me (both simulated), clear and undo, two lists. No console error, no sideways scroll, no request to another host, nothing stored. For v0.2.0 the same again at 360 and 320 px, and Pemain with Cadangan, someone who moved, a section that is gone, a list of 25 names.
- "Coba contoh" is only shown once a tap on it works; text pasted before the script runs is kept (`tests/open-page.js` runs `app.js` for this).

## Left

- Real phones: the share sheet, pasting and the keyboard were only simulated.
- Where the times leave a doubt, the lowest version counts as the newest. Pasted in the wrong order, names and notes then stand in the wrong order. No name is lost by it.
- Headings of their own choice ("Ayam geprek", "Es teh") in a paste without senders are still different lists, and the person picks one. With senders they are sections.
- A renamed heading ("Cadangan" to "Tambahan") is a section that is gone: the page asks. Only typing mistakes and a few usual words for the same thing are matched.
- When someone was moved up and the next person copied an older version, the newest version still decides. "Tadinya di Pemain" is the only hint.
- Names below a heading without numbers or bullets are not read as people. They stay in the text, or are shown among the lines that are not in the list.
- "a. Andi", "1 Andi 2 Budi" on one line without dots, and names separated by commas are not read as a list.
- "5 Sari" without a dot, alone in a message, is also only shown there: it looks like "5 orang". The same for a number used twice without dots when a line of text stands in between.
- A bulleted version right above a numbered one, without a name in common, is taken for a description and shown among the lines that are not in the list.
- In "1) Kabel - Budi" the thing is taken for the name and the person for the note. When Sari replaces Budi, that is shown as a changed note, not among the missing names on top. The same for "Andi, Budi" on one line.
- "Budi Santoso" in one version and "Budi Hartono" in another are two people without a question.
- An extra line under a name ("2 porsi pedas") stays in its place, but a missing name put back behind that person comes before it.
- `docs/demo.gif` does not show a question being answered.

## Hardest decision

When to ask. "Rina" and "Rini", "Andi" and "Andika" are all near typos, and in a list of thirty names there are many of them. Asking about each would bury the one question that matters. So the page only asks when the two names never stood in one version together: whoever wrote both in one list knew that they are two people. Until the answer comes both stay in the list, because one name too many is seen by the group, and one too few is the very trouble this page is for.

## The mistakes

- v0.2.0: a single name without a dot above the next heading ("1 Budi", then "Cadangan") was taken for a line of the title. The tidy generated groups found it at number 167; no test written by hand had it.
- v0.2.0: "Lapangan 2 & 3" in a title was read as a team, so the reserves were called "Lapangan 2 & 3, Waiting list". Seen when pasting odd chats.
- v0.2.0: "Pindah dari Pemain" said more than we know: the newest version may only be a copy of an old one. It now says where the person stood before, no more.
- v0.2.0: after "Sudah tidak" for the reserves, the heading "Pemain" went from the page too, though it was still in the text. Seen on a screenshot.
- All 44 tests were green at the first run, and the page would still have lost people. "3 Pak Budi" without a dot was taken for an amount, because "pak" also means a pack, and "4 Mei" for a date. The tests with bare numbers happened to use names without "Pak". It showed up when reading the word list again while trying odd pastes.
- What stood around older versions disappeared without a word: a line like "Budi ga jadi ya" under the second of five versions was neither in the list nor among the unread lines. Now everything that is not in the newest version can be looked at, and is searched for cancellations.
- "3 Siti" and "3 Budi" below each other, two people with the same number, lost the second one from the list when written without dots. The tidy generated groups never made that. The messy generated groups found it: 60 of about 4980 names were only among the unread lines.
- After that fix 29 were left, and these notes already said that those were lines sent alone. Looking at them showed something else: whole versions were unread, because a line of text stood between "1 Andi" and "2 Budi", or because a bulleted version was pasted next to numbered ones. Now 4 are left, all of them visible among the unread lines.
- The first preview picture came out in the wrong font, because of a quote inside a quote. Seen on the picture, not in a test.
