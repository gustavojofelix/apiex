import { Signal, signal } from '@angular/core';

export interface Loaded<T> {
  /** Undefined until the first load finishes. */
  readonly value: Signal<T | undefined>;
  readonly failed: Signal<boolean>;
  reload(): Promise<void>;
}

/** Runs an async read immediately and exposes the result as signals. */
export function load<T>(read: () => Promise<T>): Loaded<T> {
  const value = signal<T | undefined>(undefined);
  const failed = signal(false);
  const reload = async () => {
    try {
      value.set(await read());
      failed.set(false);
    } catch (error) {
      console.error(error);
      failed.set(true);
    }
  };
  void reload();
  return { value, failed, reload };
}
