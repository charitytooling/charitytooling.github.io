// The channels that are not part of the app's first tables, in the order
// their items are asked for. Each one fills in its own file; the sponsor's
// History and the charity's Activity page both ask them all, on every draw.

import { gmailSource } from './gmailSource';
import type { TimelineSource } from './source';
import { textSource } from './textSource';

// Each source knows its own row; the list does not need to. `any` here lets a
// source be declared with its row's type (TimelineSource<ItsRow>) and still
// join the list: the timeline hands each fold only the items that source made.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const MORE_SOURCES: TimelineSource<any>[] = [textSource, gmailSource];
