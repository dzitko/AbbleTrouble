export type LoopCallbacks = {
  update(delta: number): void;
  render(alpha: number): void;
};

export class FixedStepLoop {
  private accumulator = 0;
  private lastTime = 0;
  private rafId: number | null = null;

  constructor(private readonly callbacks: LoopCallbacks, private readonly step: number) {}

  start(): void {
    this.stop();
    this.accumulator = 0;
    this.lastTime = performance.now();
    const tick = (time: number) => {
      this.rafId = requestAnimationFrame(tick);
      const frameTime = Math.min(0.25, (time - this.lastTime) / 1000);
      this.lastTime = time;
      this.accumulator += frameTime;

      while (this.accumulator >= this.step) {
        this.callbacks.update(this.step);
        this.accumulator -= this.step;
      }

      const alpha = this.accumulator / this.step;
      this.callbacks.render(alpha);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
