const INTERVAL_MS = 1000;
const TIMEOUT_MS = 4000;

/** One round trip at a time, only while the HUD asks for the reading. */
export class Ping {
  private readonly send: (sequence: number) => void;
  private sequence = 0;
  private sentAt: number | null = null;
  private awaitingReply = false;
  private value: number | null = null;

  constructor(send: (sequence: number) => void) {
    this.send = send;
  }

  reset(): void {
    this.sentAt = null;
    this.awaitingReply = false;
    this.value = null;
  }

  read(nowMs: number): number | null {
    if (this.sentAt !== null && nowMs - this.sentAt >= TIMEOUT_MS) {
      this.reset();
    }

    if (this.sentAt === null || (!this.awaitingReply && nowMs - this.sentAt >= INTERVAL_MS)) {
      this.sequence += 1;
      this.sentAt = nowMs;
      this.awaitingReply = true;
      this.send(this.sequence);
    }

    return this.value;
  }

  receive(sequence: number, nowMs: number): void {
    if (!this.awaitingReply || this.sequence !== sequence || this.sentAt === null) {
      return;
    }

    this.value = Math.round(nowMs - this.sentAt);
    this.awaitingReply = false;
  }
}
