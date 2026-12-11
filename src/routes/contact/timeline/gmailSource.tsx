// Saved Gmail conversations on the sponsor's timeline. Owned by the Gmail
// work: this file is its place to read the conversations a rep has saved on a
// sponsor and answer them as timeline items. Until then it answers nothing,
// and the Gmail chip stays hidden.
//
// The shape to answer in is TimelineItem (src/lib/timeline.ts): channel
// 'gmail', source the table's name, direction 'out' for mail the rep sent and
// 'in' for mail the sponsor sent, attempt 'tried' and 'answered' the same
// way, `text` the subject, and the messages themselves in `Fold`.

import { NOTHING, type TimelineSource } from './source';

export const gmailSource: TimelineSource<unknown> = {
  source: 'gmail_saved',
  useItems: () => NOTHING,
};
