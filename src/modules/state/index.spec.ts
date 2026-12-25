/** @format */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { onStateChanged } from './index';

type State = Record<string, unknown> | null;
type Listener = (event: { detail: { state: State } }) => void;

let listeners: Record<string, Listener[]>;

/** Simulate the host telling the page what the tile has saved after an undo. */
function fire(state: State): void {
  (listeners['overseer:state.update'] ?? []).forEach(listener => listener({ detail: { state } }));
}

beforeEach(() => {
  listeners = {};
  vi.stubGlobal('window', {
    addEventListener: (type: string, listener: Listener) => {
      (listeners[type] ??= []).push(listener);
    },
    removeEventListener: (type: string, listener: Listener) => {
      listeners[type] = (listeners[type] ?? []).filter(each => each !== listener);
    },
  });
});

describe('onStateChanged', () => {
  it('invokes the callback with every value of the tile, or null', () => {
    const callback = vi.fn();
    onStateChanged(callback);

    fire({ selection: 'goblin', page: 2 });
    fire(null);

    expect(callback.mock.calls).toEqual([[{ selection: 'goblin', page: 2 }], [null]]);
  });

  it('returns a function that removes only that callback', () => {
    const kept = vi.fn();
    const removed = vi.fn();
    onStateChanged(kept);
    const destroy = onStateChanged(removed);

    destroy();
    fire({ selection: 'lich' });

    expect(kept).toHaveBeenCalledTimes(1);
    expect(removed).not.toHaveBeenCalled();
  });
});
