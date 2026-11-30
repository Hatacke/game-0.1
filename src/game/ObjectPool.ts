/**
 * Generic zero-GC Object Pool & Adaptive Frame Budget Monitor
 * Used by CombatEngine to keep 60 FPS stable during intense particle/projectile storms.
 */

export class ObjectPool<T> {
  private readonly freeList: T[] = [];
  private readonly factory: () => T;
  private readonly reset: (item: T) => void;
  private readonly maxSize: number;
  private active = 0;

  constructor(
    factory: () => T,
    reset: (item: T) => void,
    initialCapacity = 64,
    maxSize = 512
  ) {
    this.factory = factory;
    this.reset = reset;
    this.maxSize = maxSize;

    const prewarm = Math.min(initialCapacity, maxSize);
    for (let i = 0; i < prewarm; i++) {
      this.freeList.push(this.factory());
    }
  }

  acquire(): T {
    this.active += 1;
    const reused = this.freeList.pop();
    if (reused !== undefined) {
      return reused;
    }
    return this.factory();
  }

  release(item: T): void {
    if (this.active > 0) this.active -= 1;
    this.reset(item);
    if (this.freeList.length < this.maxSize) {
      this.freeList.push(item);
    }
  }

  releaseBatch(items: T[]): void {
    for (let i = 0; i < items.length; i++) {
      this.release(items[i]);
    }
    items.length = 0;
  }

  get activeCount(): number {
    return this.active;
  }

  get pooledCount(): number {
    return this.freeList.length;
  }
}

/**
 * Monitors rolling frame delta to adapt particle budget automatically so FPS stays locked near 60.
 */
export class FrameBudgetMonitor {
  private avgMs = 16.6;
  private highFpsMode = false;

  setHighFpsMode(enabled: boolean): void {
    this.highFpsMode = enabled;
  }

  recordFrame(dtSeconds: number): void {
    const ms = Math.min(60, Math.max(4, dtSeconds * 1000));
    this.avgMs = this.avgMs * 0.92 + ms * 0.08;
  }

  getEstimatedFps(): number {
    return Math.round(1000 / Math.max(8, this.avgMs));
  }

  getParticleLimit(): number {
    if (this.highFpsMode) return 110;
    if (this.avgMs > 24) return 120;
    if (this.avgMs > 19.5) return 175;
    return 240;
  }

  getBurstScale(): number {
    if (this.highFpsMode) return 0.55;
    if (this.avgMs > 24) return 0.6;
    if (this.avgMs > 19.5) return 0.8;
    return 1.0;
  }
}
