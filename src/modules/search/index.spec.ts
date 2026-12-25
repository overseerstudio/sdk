/** @format */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SEARCH_STATE_KEY } from './constants';

import { setSearchable } from './index';

const set = vi.fn();

beforeEach(() => {
  set.mockClear();
  vi.stubGlobal('window', { Overseer: { state: { set } } });
});

describe('setSearchable', () => {
  it('writes the entries to the reserved tile-state key', () => {
    const entries = [{ text: 'Bandit', locator: { page: 2 } }, { text: 'Goblin' }];
    setSearchable(entries);
    expect(set).toHaveBeenCalledWith(SEARCH_STATE_KEY, entries);
  });

  it('uses the key the host indexes', () => {
    expect(SEARCH_STATE_KEY).toBe('overseer:search');
  });
});
