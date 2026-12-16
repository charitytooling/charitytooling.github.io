---
name: "Personal outreach macros"
title: Personal outreach macros
number: 46
phase: 4
group: review
stage: Deployed
status: Merged in PR #409 and on the live site since December 16. Signed-in use not checked yet.
summary: >
  A rep can assemble a personalized email or text from frequently used snippets.
next: Sign in on a phone and try the same introduction and charity fact with two people. Review browser-only storage.
size: M
blocker: none
---

# Personal outreach macros (#46)

Merged in PR #409 as `f6067fc` and deployed to the website on December 16, 2026. The email and text composers share the macro library with **Settings → My macros**. A rep can write, edit and delete snippets. The saved wording keeps field names. Current values appear in the preview and in the editable draft. Removing a macro leaves existing messages alone.

## Review on a phone

1. In the fictional preview, start an email to Alex. Tap **Macros**, try the example and save it. Add a second macro using **Insert a field → What we do**.
2. Choose both in order, check the preview and insert. The subject, earlier wording and signature should survive. Review the draft without sending.
3. Start a text to Lee. Choose the same snippets in reverse order. Check the new name and order. Try a missing fact and a text over the character limit. Each should block insertion and preserve the draft.
4. Switch charities and open **Settings → My macros**. Check the library is separate. Return to the first charity and edit or delete a snippet.

## Evidence and limits

The macro script checks cover missing and forbidden fields, signatures, account and charity separation, conflicting tabs, corrupted storage and failed saves. The phone walkthrough uses fictional records in Chromium and WebKit and blocks outgoing messages. In Safari on an iPhone 17 Pro simulator with iOS 26.4, creating macros, inserting them in both orders, the missing-fact block and separate charity lists also passed. Signed-in use on the live site, a physical phone and real sends remain unchecked.

This first version saves snippets per rep and charity in local browser storage. Anyone with access to the browser's stored data can read the wording. Avoid confidential details. Clearing site data removes the library. There is no synchronization, model training or automatic sending. No database or service change is required. See [rep assistance](rep-assistance.md) for the proposed next step.
