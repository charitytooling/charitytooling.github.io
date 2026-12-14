// Keep the draft and require a History check even when this attempt stopped.
// A teammate or an earlier attempt may already have sent the same message.
export class OutreachReview extends Error {
  static fromCode(code: string | undefined) {
    if (code === 'duplicate-outreach') {
      return new OutreachReview('This message may already be on its way. Identical sends are paused for one minute. Check History before trying again.');
    }
    if (code === 'outreach-check-unavailable') {
      return new OutreachReview('We stopped this attempt because we couldn’t check for duplicates. Check History before trying again.');
    }
    return null;
  }
}
