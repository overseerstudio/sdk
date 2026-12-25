/** @format */

/**
 * One searchable unit of your extension's content. `locator` is yours: the
 * host hands it back untouched in `onSearch` when the user opens your tile
 * from a search result, so put whatever lets you jump to the content there
 * (a page number, a record id, a section slug).
 */
export type SearchEntry = {
  text: string;
  locator?: unknown;
};
