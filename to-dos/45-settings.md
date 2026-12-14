---
name: "One Settings menu"
title: One Settings menu
number: 45
phase: 3
group: building
stage: Tested locally
status: Tested offline on codex/ct-settings. Owner review pending.
summary: >
  Use one gear to find personal preferences, inboxes and calendars for the current charity, shared charity controls and platform tools.
next: Find an inbox and invite a teammate on a phone, then check which charity each task affects.
size: M
blocker: none
---

# One Settings menu (#45)

Open the [fictional preview](../scripts/standin-walkthrough.html) with
`npm run preview:meetings` and choose **Explore Settings as a charity admin**.
No real invitation or email is needed for review.

- Find your signature, the Google address you sign in with and the inboxes
  you read for this charity. Check which controls cover all your charities.
- Open the named charity to find Team & invitations. Check the name above
  the form before making a change. Open Sending name & address and compare
  it with My Google inboxes.
- As a rep at one charity who manages another, open the second team.
  The charity in the top bar should stay the same. A rep with no admin
  role should see only personal settings and their work at the active charity.
- Check that only platform admins see Platform tools and sign-in requests.

[Mobile tests](../docs/testing.md) exercise role visibility, returning to a
sponsor, keyboard focus, drafts within Settings and saving changes for the
intended charity with simulated responses. Switching accounts or reloading
the app ends the editing session. Real provider checks stay on their own
cards, including [charity mailboxes](charity-mailboxes.md).
