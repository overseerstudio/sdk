/** @format */

import { beforeEach, describe, expect, it, vi } from 'vitest';

type Detail = { query: string; terms: string[]; queryTerms: string[]; locator?: unknown };
type Listener = (event: { type: string; detail?: Detail }) => void;

let listeners: Record<string, Listener[]>;

const target = (query: string): Detail => ({
  query,
  terms: [query],
  queryTerms: [query],
  locator: { page: 2 },
});

/** Simulate the host dispatching `overseer:search` for the given query. */
function fire(query: string): void {
  (listeners['overseer:search'] ?? []).forEach(cb =>
    cb({ type: 'overseer:search', detail: target(query) }),
  );
}

beforeEach(() => {
  vi.resetModules();
  listeners = {};
  vi.stubGlobal('window', {
    addEventListener: (type: string, cb: Listener) => {
      (listeners[type] ??= []).push(cb);
    },
    removeEventListener: (type: string, cb: Listener) => {
      listeners[type] = (listeners[type] ?? []).filter(listener => listener !== cb);
    },
  });
});

async function loadOnSearch() {
  return (await import('./search')).onSearch;
}

describe('onSearch', () => {
  it('invokes the callback with the search detail', async () => {
    const onSearch = await loadOnSearch();
    const cb = vi.fn();
    onSearch(cb);

    fire('bandit');

    expect(cb).toHaveBeenCalledWith(target('bandit'));
  });

  it('supports multiple independent listeners', async () => {
    const onSearch = await loadOnSearch();
    const first = vi.fn();
    const second = vi.fn();
    onSearch(first);
    onSearch(second);

    fire('dragon');

    expect(first).toHaveBeenCalledWith(target('dragon'));
    expect(second).toHaveBeenCalledWith(target('dragon'));
  });

  it('returns a destroy function that unregisters only that callback', async () => {
    const onSearch = await loadOnSearch();
    const kept = vi.fn();
    const removed = vi.fn();
    onSearch(kept);
    const destroy = onSearch(removed);

    destroy();
    fire('bandit');

    expect(kept).toHaveBeenCalledTimes(1);
    expect(removed).not.toHaveBeenCalled();
  });
});
