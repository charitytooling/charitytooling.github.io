// What a channel hands the sponsor's timeline (src/lib/timeline.ts has the
// item's shape and the rules). One small file per channel, next to this one.
//
// To add a channel: fill in its own file here (texts: textSource.tsx, saved
// Gmail conversations: gmailSource.tsx). Nothing else in History changes: the
// timeline already asks both, files their items under their own chip, and
// draws `Fold` under each one.

import type { ReactNode } from 'react';
import type { Teammate } from '@/lib/relationships';
import type { TimelineItem, TimelineRead, TimelineScope } from '@/lib/timeline';

// What a fold is told about the page it is drawn on.
export type TimelineCtx = {
  // The signed-in rep, and whether they are an admin of this charity.
  userId: string | null;
  isAdmin: boolean;
  charityId: string;
  // The people on this sponsor, to name who an item was with.
  people: { id: string; first_name: string | null; last_name: string | null; email: string | null }[];
  // The charity's reps, to name who did it.
  teammates: Teammate[];
};

export type TimelineSource<D> = {
  // The table the items are read from. Every item this source answers carries
  // it as `item.source`, and starts its `key` with it.
  source: string;
  // A hook: reads the channel's rows for the scope and answers them as items.
  // It must answer an empty list, and never throw, while its table does not
  // exist or cannot be read, and for a scope it does not serve.
  useItems: (scope: TimelineScope) => TimelineRead<D>;
  // What is drawn under an item's line and words: a text's delivery line, a
  // saved conversation's messages. Leave it out when the line says it all.
  Fold?: (props: { item: TimelineItem<D>; ctx: TimelineCtx; open: boolean }) => ReactNode;
};

// For a source with nothing to show yet.
export const NOTHING: TimelineRead<never> = { items: [], loading: false };
