import { Injectable, OnModuleDestroy } from '@nestjs/common';

export type DispatchTimerHandle = ReturnType<typeof setTimeout>;

@Injectable()
export class DispatchTimerRegistry implements OnModuleDestroy {
  private readonly timers = new Map<string, DispatchTimerHandle>();

  register(attemptId: string, callback: () => void, delayMs: number): void {
    this.clear(attemptId);
    const handle = setTimeout(callback, delayMs);
    this.timers.set(attemptId, handle);
  }

  clear(attemptId: string): boolean {
    const handle = this.timers.get(attemptId);
    if (!handle) return false;
    clearTimeout(handle);
    this.timers.delete(attemptId);
    return true;
  }

  clearAll(): void {
    for (const handle of this.timers.values()) {
      clearTimeout(handle);
    }
    this.timers.clear();
  }

  has(attemptId: string): boolean {
    return this.timers.has(attemptId);
  }

  size(): number {
    return this.timers.size;
  }

  onModuleDestroy(): void {
    this.clearAll();
  }
}
