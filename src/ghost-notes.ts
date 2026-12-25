import type { NoteEvent } from "@hum2music/core";

// General MIDI percussion map's snare note - the same value as
// @hum2music/arrangement's SNARE_PITCH, used here only as this function's
// default so existing callers (which all currently use the GM mapping)
// don't have to pass it explicitly. `NoteEvent` carries no instrument or
// drum-map metadata, so a caller using a non-GM drum mapping must pass its
// own snare pitch.
const GM_SNARE_PITCH = 38;
const GHOST_NOTE_OFFSET_BEATS = -0.25; // a sixteenth note before the hit it anticipates
const GHOST_NOTE_VELOCITY = 25; // quiet - well below @hum2music/arrangement's resting hi-hat velocity (55)
const GHOST_NOTE_DURATION_BEATS = 0.1;
const COLLISION_TOLERANCE_BEATS = 1e-6;

/**
 * Inserts quiet "ghost" snare hits a sixteenth note ahead of each existing
 * snare hit, with probability `ghostNoteProbability` per candidate (drawn
 * from the given seeded `random`, so reproducible for a given seed) - a
 * common funk/pop groove device. This isn't unconditional jitter (PRD
 * §10.5): a ghost note only ever fires relative to an existing snare hit's
 * position, never at an arbitrary beat. Skips any position that already
 * has a snare hit (e.g. a fill's own sixteenth-note roll), or a position
 * before beat 0, to avoid doubling up - a different drum voice (e.g. a
 * kick) at that beat is fine, since they sound together, not in conflict.
 *
 * Call this after any per-hit timing/velocity jitter pass, not before -
 * a ghost note's whole point is its deliberately quiet, precisely-placed
 * timing, which generic per-hit jitter would otherwise undermine.
 */
export function insertGhostNotes(notes: NoteEvent[], ghostNoteProbability: number, random: () => number, snarePitch = GM_SNARE_PITCH): NoteEvent[] {
  if (ghostNoteProbability <= 0) return notes;

  const ghosts: NoteEvent[] = [];
  for (const note of notes) {
    if (note.pitch !== snarePitch) continue;
    if (random() >= ghostNoteProbability) continue;

    const ghostBeat = note.startBeat + GHOST_NOTE_OFFSET_BEATS;
    if (ghostBeat < 0) continue;
    if (notes.some((other) => other.pitch === snarePitch && Math.abs(other.startBeat - ghostBeat) < COLLISION_TOLERANCE_BEATS)) continue;

    ghosts.push({ pitch: snarePitch, startBeat: ghostBeat, durationBeats: GHOST_NOTE_DURATION_BEATS, velocity: GHOST_NOTE_VELOCITY });
  }

  return ghosts.length === 0 ? notes : [...notes, ...ghosts];
}
