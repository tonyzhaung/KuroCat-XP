export const EXPERIENCE_STORAGE_KEY = 'kurocat_xp_progress_v1';
const ACTIVITY_WINDOW_MS = 15_000;
const MAX_TICK_GAP_MS = 2_500;
const MOUSE_DISTANCE_PX = 16;
const MOUSE_AWARD_INTERVAL_MS = 1_000;
const XP_PER_LEVEL = 50;
const MILLI_XP_PER_LEVEL = XP_PER_LEVEL * 1_000;

export interface ExperienceTotals {
  activeMs: number;
  keyPresses: number;
  mouseAwards: number;
}

export function readExperience(raw: string | null): ExperienceTotals {
  const empty = { activeMs: 0, keyPresses: 0, mouseAwards: 0 };
  if (!raw) return empty;
  try {
    const record = JSON.parse(raw) as Partial<ExperienceTotals> | null;
    const count = (value: unknown): number =>
      typeof value === 'number' && Number.isFinite(value) && value > 0
        ? Math.min(Math.floor(value), Number.MAX_SAFE_INTEGER / 300)
        : 0;
    return {
      activeMs: count(record?.activeMs),
      keyPresses: count(record?.keyPresses),
      mouseAwards: count(record?.mouseAwards),
    };
  } catch {
    return empty;
  }
}

export function experienceLevel(totals: ExperienceTotals) {
  const milliXp = Math.floor(totals.activeMs / 5) + 100 * (totals.keyPresses + totals.mouseAwards);
  return {
    level: 1 + Math.floor(milliXp / MILLI_XP_PER_LEVEL),
    progress: (milliXp % MILLI_XP_PER_LEVEL) / 1_000,
    required: XP_PER_LEVEL,
  };
}

export class ExperienceTracker {
  private readonly totals: ExperienceTotals;
  private lastTickAt: number | null = null;
  private previouslyAwake = false;
  private lastActivityAt: number | null = null;
  private mouseAnchor: { x: number; y: number } | null = null;
  private lastMouseAwardAt = -Infinity;

  constructor(totals: ExperienceTotals) {
    this.totals = { ...totals };
  }

  tick(now: number, awake: boolean): void {
    if (this.lastTickAt !== null) {
      const gap = now - this.lastTickAt;
      if (gap < 0 || gap > MAX_TICK_GAP_MS) {
        this.resetActivity();
      } else if (awake && this.previouslyAwake && this.lastActivityAt !== null) {
        const activeUntil = Math.min(now, this.lastActivityAt + ACTIVITY_WINDOW_MS);
        this.totals.activeMs += Math.max(0, activeUntil - this.lastTickAt);
      }
    }
    this.lastTickAt = now;
    this.previouslyAwake = awake;
  }

  resetActivity(): void {
    this.lastTickAt = null;
    this.previouslyAwake = false;
    this.lastActivityAt = null;
    this.mouseAnchor = null;
  }

  noteActivity(now: number): void {
    this.lastActivityAt = now;
  }

  noteKey(now: number): void {
    this.noteActivity(now);
    this.totals.keyPresses += 1;
  }

  noteMouseMove(now: number, x: number, y: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (!this.mouseAnchor) {
      this.mouseAnchor = { x, y };
      return;
    }
    if (Math.hypot(x - this.mouseAnchor.x, y - this.mouseAnchor.y) < MOUSE_DISTANCE_PX) return;
    this.mouseAnchor = { x, y };
    this.noteActivity(now);
    if (now - this.lastMouseAwardAt >= MOUSE_AWARD_INTERVAL_MS) {
      this.lastMouseAwardAt = now;
      this.totals.mouseAwards += 1;
    }
  }

  snapshot(): ExperienceTotals {
    return { ...this.totals };
  }
}
