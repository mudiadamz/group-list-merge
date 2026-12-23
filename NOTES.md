# NOTES

## The trouble

In WhatsApp groups people sign up by copying the list and adding their own name. When two people copy the same version at the same time, one name is missing from the next version, and someone has to compare the versions by hand.

## The five checks

1. **One plain sentence**: "Tempel semua versi list dari grup WA, langsung jadi satu list yang lengkap."
2. **A link that works on a phone in ten seconds**: one page, no sign-up, no install, and a "Coba contoh" button.
3. **Ends in something they send**: the complete list as text, copied or sent to WhatsApp.
4. **Many people meet it weekly**: futsal, arisan, orders for the office, school events. Several Indonesian guides explain this very copy-and-continue habit, for example https://kumparan.com/how-to-tekno/cara-mengisi-list-di-wa-lengkap-dengan-cara-buatnya-1zkw7KfHKiL, which says that WhatsApp has no feature for it, so it is copy and paste by hand.
5. **One thing with a twist**: https://petunjuk.id/buat-list-wa/ makes lines into a tidy list. This page takes several versions and shows who got lost between them. We found no tool that does this; it was a short search, so "we found none", not "there is none".

**What is not proven**: Threads was searched on 23 Dec 2026 and no post complaining about lost names was found. That names get lost follows from how the habit works. It is our reasoning, not something we have seen in a post.

## Plan

- `src/read-chat.js` turns the paste into versions and other lines, `src/group-lists.js` keeps different lists apart, `src/merge-versions.js` makes one list with its open questions, `src/list-text.js` writes the text to send. None of them knows about the page.
- `src/answers.js` holds what the person chose. An answer can always be taken back.
- `src/app.js` is the page. Nothing is stored.
