// The channels that are not part of the app's first tables, in the order
// their items are asked for. Each one fills in its own file; the sponsor's
// History and the charity's Activity page both ask them all, on every draw.

import { gmailSource } from './gmailSource';
import type { TimelineSource } from './source';
import { textSource } from './textSource';

export const MORE_SOURCES: TimelineSource<unknown>[] = [textSource, gmailSource];
