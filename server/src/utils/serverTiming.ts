/**
 * Lightweight Server-Timing helper for recording per-operation checkpoints
 * (`db`, `serialize`, etc.) and emitting the standard `Server-Timing` header.
 */
export class ServerTimer {
  private readonly startedAt = performance.now();
  private readonly marks: Array<[string, number]> = [];

  async time<T>(name: string, fn: () => Promise<T>): Promise<T> {
    const start = performance.now();
    try {
      return await fn();
    } finally {
      this.marks.push([name, performance.now() - start]);
    }
  }

  timeSync<T>(name: string, fn: () => T): T {
    const start = performance.now();
    try {
      return fn();
    } finally {
      this.marks.push([name, performance.now() - start]);
    }
  }

  flush(res: { header(name: string, value: string): unknown }): void {
    const totalMs = performance.now() - this.startedAt;
    const entries: Array<[string, number]> = [...this.marks, ['total', totalMs]];
    const header = entries
      .map(([name, dur]) => `${name};dur=${dur.toFixed(1)}`)
      .join(', ');
    res.header('Server-Timing', header);
  }
}
