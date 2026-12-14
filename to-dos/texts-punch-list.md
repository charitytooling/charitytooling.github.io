---
name: "Texts: what is left to finish, mend and walk"
number: 20
phase: 2
title: Text delivery and consent
stage: Live checks
group: gated
status: Phone and setup checks underway. SMS consent and delivery rehearsed locally. Live sending awaits approval.
summary: >
  Texts on a charity's line (card #7, step 5) are built, merged, deployed and switched off.
  The registration at Twilio is filled in and waits on the owner to submit it. This card is the
  list of what is left: the owner's own steps, three small mends, and the looks nobody has
  taken yet because no text has been sent from the app.
next: Owner to include links in the campaign and submit for carrier review.
size: S
blocker: Twilio's approval of the texting campaign, which takes days to weeks after the owner submits it. Until then every text from the number is refused, so nothing about sending can be proved.
---

# Texts: what is left to finish, mend and walk (#20)

Card #7 has how texts were built: "Texts: start here, 2026-12-11" under its "Pick up here", and "Step 5, texts, as built". The building session's fuller note is `handoff-notes/texts-build.md`, outside the repo. This card is only the list.

## Where it stands (2026-12-11)

- Merged: pull requests 229, 235, 236, 237, 249, 270 and 278. Deployed: the functions `phone-text` and `text-webhook`. Run: the migrations `20261211100000_text_messages.sql` and `20261211180000_text_terms.sql`. The line's texts switch is off.
- Proved with a real text: one text sent to the line from the owner's phone arrived and was kept. Nothing else.
- At Twilio: the number's "A message comes in" address is set, a messaging service holds the number, the brand is approved, and the campaign form is filled in to "Review and submit". It was not submitted when this was written.
- The terms and privacy pages the campaign asks for are live on the charity's own website. The owner's two other charity websites have them too.

## The owner's steps

These are also on the Owner's list, card #24 (`to-dos/owners-list.md`), with what waits on Twilio.

1. **Submit the campaign at Twilio.** It starts a vetting fee and then a monthly fee on the Twilio account, so it is the owner's press. If the form has timed out it is typed again; what went in is described on the charity's own terms page (how people agree, the first text, STOP and HELP) and in the building session's note.
2. **Decide whether the organization's name in the campaign description should carry its leading "The"**, as the brand, the website and the sample messages do. It is on the form's first page.
3. **Move the line to the first charity**, from the Phone line card of the charity that holds it: "Move this line to another charity". The moved line is a new line with every switch off.
4. **Read the wording of the new terms and privacy pages** on the three websites. It is a draft that says how the texting works; no lawyer has read it.

## Mends

- **One of the three websites titles its terms page "Terms of Use".** Twilio accepts "Terms & Conditions" or "Terms of Service". It matters only if that organization registers a line of its own. The page is in the owner's repository for that website, not in this one.
- **The replies Twilio sends to START and HELP are Twilio's own words**, not the opt-in message written into the campaign. They can be set on the messaging service at Twilio. No code.
- **The three picks nobody had answered: the owner keeps all three as built (2026-12-11, "Keep all three as built").** A text does not count as contact; a reply from a number nobody knows notifies nobody; no pictures are sent, and one that comes in is counted and not kept. Nothing is owed for them. Each is one line in `supabase/functions/_shared/texts.ts` or beside it, should the answer ever change.

- **Mended 2026-12-11, and seen at 18:26 UTC by the browser walker (1050 wide, light: the one text under "Texts to file" reads to the minute, no seconds anywhere on the page): times on the Calls page read to the minute.** A walker, as the owner on the live site, saw a text's time under "Texts to file" with seconds, where History writes times to the minute. Every time on the Calls page, calls and texts, is now written as History writes it. The site alone, in pull request 296. The same walk found this card naming the Phone line card's label "What it needs first"; the label under Texts reads "What they need first", and the walk list below now says so.

## Walk now (no approval needed)

- "Texts to file" on the Calls page, with the one real text: seen, filed on a sponsor, set aside and put back.
  - Seen only, 2026-12-11 17:53 UTC, by the browser walker, as the owner, 1050 wide light and 375 wide dark: the heading counts one number, the one text is there, and "File it under a sponsor" and "Not a sponsor" are 48 px tall at 375. Neither was pressed: filing, setting aside and putting back are writes and wait on the owner's typed word. Small: the text's time shows seconds, where History and the Activity page show minutes.
  - Seen again, 2026-12-13 17:13 UTC, by the browser walker, as the owner, first sandbox charity, 1280 by 800, dark, on the build `index-D2GXRJjv.js`: the page has one heading under its title, "Texts to file (from 1 number)", the one text with its time to the minute, "File it under a sponsor" (196 by 48) and "Not a sponsor" (136 by 48), and no unfiled call. Nothing runs off. Neither button was pressed: the owner's typed line for the one real text was not given this run, so filing, setting aside and putting back still wait on it.
  - On a phone, 2026-12-13, 17:46 UTC, the phone walker: seen only, and it passes. On an iPhone 17 Pro simulator (iOS 26.4.1, 402 points wide, the run's own macOS account), in Safari, as the first test account, first sandbox charity, dark, on a build from before pull request 381: the title "Calls and texts that came in", then "Texts to file (from 1 number)", the one text with its time to the minute, and "File it under a sponsor" and "Not a sponsor" each 48 points tall. Nothing runs off once the page is at its usual size (it was first drawn still zoomed from the email Body box, the fault mended in pull request 381). Nothing was pressed. No number is written here.
- A text in a sponsor's History, once that one is filed.
- A second text from the owner's phone to the line, to show texts still arrive now that the number sits in a messaging service.
- The new pages on the three websites in a browser, at a phone's width, and their footer links.
  - Seen 2026-12-12 03:48 to 03:50 UTC by the browser walker, at 375 by 812 as a touch device, light. Each of the three websites' home pages carries footer links to a privacy page and a terms page; both answer on each site, and all six are dated "Last updated: December 11, 2026". Each privacy page has a "Text messages" section and each terms page an "SMS Terms" section. All six name STOP and HELP and carry the sentence "We do not sell or share your SMS opt-in data or personal information with third parties for marketing purposes."; each terms page says message and data rates may apply. Nothing runs off sideways on the six pages or the three home pages (0 px, no element past the edge), and the words are 16 or 17 px. Links pressed: on two sites the footer's terms link from the privacy page, and on one of those the footer's Home; on the third, the privacy page's own "SMS Terms" link, which lands on that section. The other footer links were read, not pressed, and the pages they name were opened by address. One site titles its terms page "Terms of Use", as the mend above says. Small, not judged: the footer links are 16 to 18 px tall with no wider press area, and the websites have no dark theme (one page was looked at in dark and stays light). Not read for meaning: the wording, which is the owner's step 4. The three addresses are not written in this repo; the walker took them from the charities' mail domains on Admin.
- The Phone line card since pull request 278: with a line and without one, at a phone's and a computer's width, in light and dark. Each "How to find it" and "What they need first" opens and closes.
  - Seen 2026-12-11 17:50 to 17:54 UTC by the browser walker, as the owner, each at 1050 and 375 wide, light and dark. With a line (the first sandbox charity): "What they need first" under calls coming in and under texts, and "What this is for" under the name box, each closed to start, opens and closes; the labels are 44 px tall at 375; nothing runs off. Call here is on there, so no label shows under it. Without a line, a sandbox charity: "Phone line: none", "Add this charity's line" opens the form, its two "How to find it" open and close, and Cancel shuts the form with nothing saved. Without a line, not a sandbox (looked at, two folds pressed, nothing else): "Phone line: not set up", with "What to do at Twilio first" and "Then, to set up Call here", both open and close. Not seen: "Getting carriers to trust the number", which shows only on a line of a charity that is not a sandbox, and there is none. No switch, "Move the line", "Retire this line", "Save name" or "Add the line" was pressed.
  - Seen again, 2026-12-13 17:10 UTC, by the browser walker, with a line (the first sandbox charity), 1280 by 800 dark and 375 by 812 light, on the build `index-D2GXRJjv.js`: the card reads as before, with a fourth fold since card #7's live words ("What they need first" under calls coming in, under texts and under live words, and "What this is for"), each closed and 44 tall at 375. The buttons are "Turn Call here off", "Turn calls coming in on", "Turn texts on", "Save name" (off), "Turn live words on", "Move the line" (off) and "Retire this line", each 48 or 50 tall. None was pressed.
- After the line is moved: the new charity's card, Call here turned back on, and one call to show calls still go out.

## Walk after Twilio approves

Each of these needs the owner's word at that moment, and the only text sent is to the owner's own phone.

- Turn the line's texts switch on. Send one text: it leaves, and its status in History reaches "Delivered".
- Reply STOP from that phone: the composer says the number asked to stop and will not send. Reply START: it sends again.
- Reply with ordinary words: the reply lands on the sponsor, and a real phone with the app installed gets a notification.
- The Text button and the composer in the installed iPhone app.

## Not needed unless something changes

- The in-app pages at `/#/texts/<line id>` (pull request 270) are not used by this registration. They show "not set up" until a name is saved on a line's card. If one is ever used, look at all three signed out.

## What closes this card

The campaign is approved, the line is on the first charity with texts on, one text has been sent and delivered, STOP and START have been seen to work, and each look above is written down as seen.
