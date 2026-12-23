export interface VoiceSlot {
  id: number;
  sound: string;
  priority: number;
  start: number;
  end: number;
}

export interface VoiceVerdict {
  ok: boolean;
  id: number;
  steal: VoiceSlot[];
  gain: number;
}

export interface VoicePolicy {
  maxVoices: number;
  perSound: Record<string, number>;
  defaultPerSound: number;
  mergeWindow: number;
}

export const DEFAULT_POLICY: VoicePolicy = {
  maxVoices: 24,
  defaultPerSound: 4,
  mergeWindow: 0.03,
  perSound: {
    step: 2, blip: 2, ui_move: 2, orbit: 2, spawn: 2, auto_shot: 3, enemy_shot: 3, enemy_attack: 3,
    hit: 5, kill: 4, tell: 3, explosion: 3, pickup_currency: 4, heartbeat: 1,
  },
};

export class VoiceAllocator {
  private active: VoiceSlot[] = [];
  private nextId = 1;

  constructor(private policy: VoicePolicy = DEFAULT_POLICY) {}

  get count(): number {
    return this.active.length;
  }

  request(sound: string, priority: number, start: number, end: number): VoiceVerdict {
    this.active = this.active.filter((v) => v.end > start);
    const same = this.active.filter((v) => v.sound === sound);
    if (same.some((v) => Math.abs(v.start - start) < this.policy.mergeWindow)) {
      return { ok: false, id: 0, steal: [], gain: 0 };
    }
    const steal: VoiceSlot[] = [];
    const cap = this.policy.perSound[sound] ?? this.policy.defaultPerSound;
    if (same.length >= cap) {
      const oldest = same.reduce((a, b) => (b.start < a.start ? b : a));
      steal.push(oldest);
      this.remove(oldest);
    }
    if (this.active.length >= this.policy.maxVoices) {
      let victim: VoiceSlot | null = null;
      for (const v of this.active) {
        if (v.priority > priority) continue;
        if (!victim || v.priority < victim.priority || (v.priority === victim.priority && v.start < victim.start)) victim = v;
      }
      if (!victim) return { ok: false, id: 0, steal, gain: 0 };
      steal.push(victim);
      this.remove(victim);
    }
    const stacked = this.active.filter((v) => v.sound === sound).length;
    const slot: VoiceSlot = { id: this.nextId++, sound, priority, start, end };
    this.active.push(slot);
    return { ok: true, id: slot.id, steal, gain: 1 / Math.sqrt(1 + 0.6 * stacked) };
  }

  private remove(v: VoiceSlot) {
    this.active = this.active.filter((x) => x !== v);
  }

  clear() {
    this.active = [];
  }
}
