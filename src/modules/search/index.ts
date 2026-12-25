/** @format */

import { SEARCH_STATE_KEY } from './constants';

import type { SearchEntry } from './types';

/**
 * Publish what the session sidebar search may match in your tile. Call it
 * whenever your content changes (and once on ready). The entries are stored
 * with the tile, so search works even while the tile is off screen and
 * unmounted. The host caps the list (200 entries, 64 KB serialized); over the
 * cap, nothing is indexed.
 */
export function setSearchable(entries: SearchEntry[]): void {
  window.Overseer.state.set(SEARCH_STATE_KEY, entries);
}
