import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Lightweight per-request Server-Timing accumulator (`ratelimit`, `auth`, `db`, `cf`, `serialize`, `total`).
 */
export class ServerTimer {
  private readonly startedAt = performance.now();
  private readonly totals = new Map<string, number>();

  add(name: string, durationMs: number): void {
    this.totals.set(name, (this.totals.get(name) ?? 0) + durationMs);
  }

  async time<T>(name: string, fn: () => Promise<T>): Promise<T> {
    const start = performance.now();
    try {
      return await fn();
    } finally {
      this.add(name, performance.now() - start);
    }
  }

  timeSync<T>(name: string, fn: () => T): T {
    const start = performance.now();
    try {
      return fn();
    } finally {
      this.add(name, performance.now() - start);
    }
  }

  toHeaderValue(): string {
    const totalMs = performance.now() - this.startedAt;
    const entries: Array<[string, number]> = [...this.totals.entries(), ['total', totalMs]];
    return entries.map(([name, dur]) => `${name};dur=${dur.toFixed(1)}`).join(', ');
  }

  flush(res: { header(name: string, value: string): unknown }): void {
    res.header('Server-Timing', this.toHeaderValue());
  }
}

const timingStorage = new AsyncLocalStorage<ServerTimer>();

export const runWithServerTimer = <T>(fn: () => T): T =>
  timingStorage.run(new ServerTimer(), fn);

export const getServerTimer = (): ServerTimer | undefined =>
  timingStorage.getStore();
