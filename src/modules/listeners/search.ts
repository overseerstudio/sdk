/** @format */

import type { DestroyFunction, OverseerSearchEventDetail } from './types';

/**
 * Register a callback for sidebar search navigation. When a user clicks your
 * tile in the session sidebar's search results, the host dispatches
 * `overseer:search` with the query, the terms that matched and the `locator`
 * of the matching entry you published with `setSearchable` — use it to route
 * to the matching content inside your extension (scroll to a section, open a
 * page, etc.).
 *
 * Returns a function that can be used to unregister the callback.
 *
 * @param callback Invoked with the search detail when the tile is opened from search results.
 * @returns Function
 */
export function onSearch(callback: (detail: OverseerSearchEventDetail) => void): DestroyFunction {
  const handler = (event: CustomEvent<OverseerSearchEventDetail>) => callback(event.detail);

  window.addEventListener('overseer:search', handler);

  return () => {
    window.removeEventListener('overseer:search', handler);
  };
}
