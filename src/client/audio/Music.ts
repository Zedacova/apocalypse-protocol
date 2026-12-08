/**
 * Music director: which track plays where.
 *
 * - Menu, lobby, settings and results: MENU_TRACK.
 * - Inside a match: the track ROUND_PLAYLIST assigns to the current round, through the rounds and the calm
 *   between them (softer during a round, a little louder between rounds). Moving into another range of the
 *   playlist crossfades to its track; a range with no track fades the music out.
 * - A range with several tracks plays them in rotation: when one reaches its ending, the next starts over
 *   its ring-out (first, second, first...), through rounds and calm alike. Each match starts the rotation
 *   from its first track.
 * - While O Colosso (the boss) is alive: BOSS_TRACK, from its beginning, over whatever the round had; when
 *   he falls, the round's music comes back where it left off.
 * - Game over: OVER_TRACK starts from the top while the zombies dance, and keeps playing on the results
 *   screen; leaving the results goes back to the menu track.
 * - Loading a match fades the menu out; a match always starts its track from the beginning, and coming back
 *   to the menu restarts the menu track.
 *
 * To add a track: put the mp3 in assets/music, add it to TRACKS (loudness from
 * `ffmpeg -i file.mp3 -af ebur128 -f null -`) and give it a range (or a place in a rotation) in ROUND_PLAYLIST.
 */
import { PHASE_ACTIVE, PHASE_INTERMISSION, PHASE_OVER, PHASE_PREGAME } from '../../shared/protocol';
import stillnessUrl from '../assets/music/stillness-between-the-stones.mp3?url';
import ironMawUrl from '../assets/music/iron-maw-closing.mp3?url';
import heavySteelUrl from '../assets/music/beneath-the-heavy-steel.mp3?url';
import titanUrl from '../assets/music/titan-at-the-threshold.mp3?url';
import amebaUrl from '../assets/music/ameba-mode-on.mp3?url';
import { Soundtrack, type MoodOptions, type MusicMood } from './Soundtrack';

export const TRACKS = {
  // ends on a quiet coda that belongs to the piece: let it play, loop only under the final fade
  stillness: new Soundtrack(stillnessUrl, 'Stillness Between the Stones', { lufs: -11.8, tailDb: 24 }),
  // both close on a decaying coda: the next track of the rotation enters under its last ~4 s
  ironMaw: new Soundtrack(ironMawUrl, 'Iron Maw Closing', { lufs: -12.9, tailDb: 18 }),
  heavySteel: new Soundtrack(heavySteelUrl, 'Beneath the Heavy Steel', { lufs: -13.4, tailDb: 18 }),
  // hard stop followed by a short reverb tail: the next loop starts as soon as the music falls away
  titan: new Soundtrack(titanUrl, 'Titan at the Threshold', { lufs: -12.4, tailDb: 9 }),
  // ends on a hard stop: loops straight away
  ameba: new Soundtrack(amebaUrl, 'Ameba Mode On', { lufs: -11.8, tailDb: 9 }),
};
export type TrackId = keyof typeof TRACKS;

export const MENU_TRACK: TrackId = 'stillness';
/** plays while O Colosso is alive */
export const BOSS_TRACK: TrackId = 'titan';
/** plays when the team falls and the zombies dance, through the results screen */
export const OVER_TRACK: TrackId = 'ameba';

/**
 * Tracks of each range of rounds, by first round of the range (sorted): one track loops, several play in
 * rotation, none = no music in that range.
 */
export const ROUND_PLAYLIST: { from: number; tracks: TrackId[] }[] = [
  { from: 1, tracks: ['ironMaw', 'heavySteel'] }, // a partida inteira: as duas se alternam
];

export function tracksForRound(round: number): TrackId[] {
  let ids = ROUND_PLAYLIST[0].tracks;
  for (const r of ROUND_PLAYLIST) if (Math.max(1, round) >= r.from) ids = r.tracks;
  return ids;
}

/** the track that opens the range of this round (null = silence) */
export function trackForRound(round: number): TrackId | null { return tracksForRound(round)[0] ?? null; }

class MusicDirector {
  private active: TrackId | null = null;
  private freshMatch = false;
  /** tracks of the current range and which of them is playing */
  private rotation: TrackId[] = [];
  private turn = 0;
  private bossOn = false;

  constructor() {
    for (const [id, t] of Object.entries(TRACKS) as [TrackId, Soundtrack][]) t.handoff = (when) => this.next(id, when);
  }

  attach(ctx: AudioContext, dest: AudioNode) { for (const t of Object.values(TRACKS)) t.attach(ctx, dest); }

  setVolume(volume: number, muted: boolean) { for (const t of Object.values(TRACKS)) t.setVolume(volume, muted); }

  /** the track that should be sounding now (null = silence) */
  get current(): TrackId | null { return this.active; }
  track(id: TrackId) { return TRACKS[id]; }
  /** tracks scheduled or sounding right now, with their voices (a track's loop overlap counts 2) */
  get voices() { return Object.entries(TRACKS).filter(([, t]) => t.voiceCount > 0).map(([id, t]) => ({ id, voices: t.voiceCount })); }

  menu(opts: MoodOptions = {}) { this.play(MENU_TRACK, 'menu', opts); }

  /** a match is being built: fade everything out; the match's track will start from its beginning */
  loading() { this.freshMatch = true; this.bossOn = false; this.play(null, 'silent'); }

  /** fetch and decode the game-over track ahead of time (a player is down) */
  prepareGameOver() { void TRACKS[OVER_TRACK].load(); }

  /** the team fell: the dance track, from its beginning, once the game-over stinger has rung */
  gameOver() {
    if (this.active === OVER_TRACK) return;
    this.bossOn = false;
    this.play(OVER_TRACK, 'menu', { restart: true, delay: 0.8 });
  }

  /** called with every snapshot of a match; `boss`: O Colosso is alive */
  match(round: number, phase: number, boss = false) {
    if (phase === PHASE_OVER) { this.gameOver(); return; }
    const mood: MusicMood = phase === PHASE_ACTIVE ? 'round' : phase === PHASE_INTERMISSION || phase === PHASE_PREGAME ? 'calm' : 'silent';
    const list = tracksForRound(round);
    const restart = this.freshMatch;
    this.freshMatch = false;
    if (boss) {
      // every appearance of the boss starts his theme from the top
      const first = !this.bossOn;
      this.bossOn = true;
      if (restart) { this.rotation = list; this.turn = 0; }
      this.play(BOSS_TRACK, mood === 'silent' ? 'round' : mood, first ? { restart: true } : {});
      return;
    }
    this.bossOn = false;
    if (restart || list.length !== this.rotation.length || list.some((t, i) => t !== this.rotation[i])) { this.rotation = list; this.turn = 0; }
    const id = list[this.turn] ?? null;
    if (!id) { this.play(null, 'silent'); return; }
    // the rest of the rotation must be decoded before the current track reaches its ending
    if (list.length > 1) for (const t of list) void TRACKS[t].load();
    this.play(id, mood, restart ? { restart: true } : {});
  }

  /** a track of the rotation reaches its ending: start the next one over its ring-out */
  private next(from: TrackId, when: number): boolean {
    if (this.active !== from || this.rotation.length < 2 || this.rotation[this.turn] !== from) return false;
    const turn = (this.turn + 1) % this.rotation.length;
    const to = this.rotation[turn];
    if (!TRACKS[to].startAt(when, TRACKS[from].currentMood)) return false;
    this.turn = turn;
    this.active = to;
    return true;
  }

  private play(id: TrackId | null, mood: MusicMood, opts: MoodOptions = {}) {
    this.active = mood === 'silent' ? null : id;
    // a ring-out left by the rotation keeps playing under the next track; any other change silences it
    const inRotation = mood !== 'silent' && id !== null && this.rotation.includes(id);
    for (const [tid, t] of Object.entries(TRACKS) as [TrackId, Soundtrack][]) {
      if (tid === id && mood !== 'silent') t.setMood(mood, opts);
      else if (inRotation && this.rotation.includes(tid)) t.setMood('silent');
      else t.hush();
    }
  }
}

export const music = new MusicDirector();
