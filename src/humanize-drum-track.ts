import type { NoteEvent } from "@hum2music/core";
import { computeDrumHumanization } from "./drum-humanization.ts";
import { insertGhostNotes } from "./ghost-notes.ts";
import { deriveHumanizeParams } from "./humanize-params.ts";
import { createSeededRandom, deriveSeed } from "./rng.ts";
import { applySwing } from "./timing.ts";

const BEATS_PER_BAR = 4;

export interface HumanizeDrumTrackOptions {
  humanizeAmount: number;
  seed: number;
  /**
   * When humanizing one bar at a time out of a larger track (e.g. a
   * caller varying intensity per song section), pass that bar's index so
   * each bar draws its own random stream - a drum pattern typically
   * repeats identically bar to bar, so reusing the same stream per call
   * would give every repeat the exact same jitter.
   */
  barIndex?: number;
}

/**
 * Drum-specific humanization: ghost-note insertion, then
 * computeDrumHumanization per hit (seeded timing/velocity jitter, damped
 * on downbeats per PRD §10.5) plus swing, instead of humanizeMelody's
 * generic pipeline - articulation, dynamic arc, and vibrato are
 * melodic-instrument concepts that don't apply to a short percussion hit.
 */
export function humanizeDrumTrack(notes: NoteEvent[], options: HumanizeDrumTrackOptions): NoteEvent[] {
  const params = deriveHumanizeParams(options.humanizeAmount, "drums");
  if (params.timingJitterMs <= 0 && params.velocityJitterAmount <= 0 && params.swingAmount <= 0 && params.ghostNoteProbability <= 0) {
    return notes;
  }

  const random = createSeededRandom(deriveSeed(options.seed, "drums", options.barIndex ?? 0));
  const withGhostNotes = insertGhostNotes(notes, params.ghostNoteProbability, random);

  const humanized = withGhostNotes.map((note) => {
    const beatPositionInBar = note.startBeat % BEATS_PER_BAR;
    const hit = computeDrumHumanization(params, beatPositionInBar, random);
    const existingOffsetMs = note.expression?.timingOffsetMs ?? 0;

    return {
      ...note,
      velocity: clampVelocity(note.velocity + hit.velocityOffset),
      expression: { ...note.expression, timingOffsetMs: existingOffsetMs + hit.timingOffsetMs },
    };
  });

  return applySwing(humanized, params.swingAmount);
}

function clampVelocity(velocity: number): number {
  return Math.min(127, Math.max(1, Math.round(velocity)));
}
