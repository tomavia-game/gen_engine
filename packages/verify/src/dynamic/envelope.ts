import { sideEnvelope } from "@gen/spec";

type Envelope = ReturnType<typeof sideEnvelope>;

export class EnvelopeMemo {
  private held: { key: string; envelope: Envelope } | null = null;

  get(player: Parameters<typeof sideEnvelope>[0], abilities: string[]): Envelope {
    const key = abilities.join(",");
    if (this.held?.key !== key) this.held = { key, envelope: sideEnvelope(player, abilities) };
    return this.held!.envelope;
  }
}
