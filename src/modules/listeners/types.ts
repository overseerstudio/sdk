/** @format */

declare global {
  interface WindowEventMap {
    'overseer:config.update': CustomEvent<OverseerEventDetail>;
    'overseer:ready': CustomEvent<OverseerEventDetail>;
    'overseer:search': CustomEvent<OverseerSearchEventDetail>;
    'overseer:shortcut': CustomEvent<OverseerShortcutEventDetail>;
  }
}

export type CallbackFunction = (params: CustomEvent<OverseerEventDetail<object>>) => void;

export type DestroyFunction = () => void;

export type OverseerEventDetail<T extends object = object> = {
  config: T;
  extensionId: string;
  language: string;
  state: Record<string, unknown> | null;
};

export type OverseerSearchEventDetail = {
  /** The sidebar search input active when the user clicked this tile. */
  query: string;
  /** Indexed terms the query matched, lowercased without diacritics. */
  terms: string[];
  /** The query terms those indexed terms satisfied. */
  queryTerms: string[];
  /** The `locator` of the matching entry you passed to `setSearchable`, if any. */
  locator?: unknown;
};

export type OverseerShortcutEventDetail = {
  id: string;
};
