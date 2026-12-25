/** @format */

import type { DestroyFunction } from '../listeners/types';

type StateUpdateEventDetail = {
  /** Every value the tile has saved, or null if it has none. */
  state: Record<string, unknown> | null;
};

declare global {
  interface WindowEventMap {
    'overseer:state.update': CustomEvent<StateUpdateEventDetail>;
  }
}

export function getState<T>(key: string): Promise<T | null> {
  return window.Overseer.state.get<T>(key);
}

export function setState<T>(key: string, value: T): void {
  window.Overseer.state.set<T>(key, value);
}

/**
 * Overseer state changed
 * Provide a callback function to be executed when an undo, a redo, or a sync
 * from another computer changes the state of the tile. Your extension stays
 * open when this happens, so use the callback to show the new values. It does
 * not run for your own `setState`.
 *
 * Returns a function that can be used to unsubscribe the callback.
 *
 * @param callback Invoked with every value the tile has saved, or null if it has none.
 * @returns Function
 */
export function onStateChanged(
  callback: (state: Record<string, unknown> | null) => void,
): DestroyFunction {
  const handler = (event: CustomEvent<StateUpdateEventDetail>) => callback(event.detail.state);

  window.addEventListener('overseer:state.update', handler);

  return () => {
    window.removeEventListener('overseer:state.update', handler);
  };
}
