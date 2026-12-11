// Texts on the sponsor's timeline. Owned by the texts work (to-do card #7,
// step 5): this file is its place to read the charity's text messages and
// answer them as timeline items. Until then it answers nothing, and the Texts
// chip stays hidden.
//
// The shape to answer in is TimelineItem (src/lib/timeline.ts): channel
// 'text', source the table's name, direction 'out' or 'in', outcome in plain
// words ("Delivered", "Not delivered", "Asked to stop"), attempt 'tried' for
// one sent and 'answered' for one that came in.

import { NOTHING, type TimelineSource } from './source';

export const textSource: TimelineSource<unknown> = {
  source: 'text_messages',
  useItems: () => NOTHING,
};
