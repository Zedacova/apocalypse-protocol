/**
 * Music director: which track plays where.
 *
 * - Menu, lobby, settings and results: MENU_TRACK.
 * - Inside a match: the track ROUND_PLAYLIST assigns to the current round, through the rounds and the calm
 *   between them (softer during a round, a little louder between rounds). Moving into another range of the
 *   playlist crossfades to its track; a range with no track (null) fades the music out.
 * - Loading a match fades the menu out; a match always starts its track from the beginning, and coming back
 *   to the menu restarts the menu track.
 *
 * To add a track: put the mp3 in assets/music, add it to TRACKS (loudness from
 * `ffmpeg -i file.mp3 -af ebur128 -f null -`) and give it a range in ROUND_PLAYLIST.
 */
import { PHASE_ACTIVE, PHASE_INTERMISSION, PHASE_OVER, PHASE_PREGAME } from '../../shared/protocol';
import lastShelterUrl from '../assets/music/the-last-shelter.mp3?url';
import stillnessUrl from '../assets/music/stillness-between-the-stones.mp3?url';
import { Soundtrack, type MoodOptions, type MusicMood } from './Soundtrack';

export const TRACKS = {
  // hard stop followed by a reverb tail: the next loop starts as soon as the music falls away
  lastShelter: new Soundtrack(lastShelterUrl, 'The Last Shelter', { lufs: -13.3, tailDb: 9 }),
  // ends on a quiet coda that belongs to the piece: let it play, loop only under the final fade
  stillness: new Soundtrack(stillnessUrl, 'Stillness Between the Stones', { lufs: -11.8, tailDb: 24 }),
};
export type TrackId = keyof typeof TRACKS;

export const MENU_TRACK: TrackId = 'stillness';

/** Track of each range of rounds, by first round of the range (sorted); null = no music in that range. */
export const ROUND_PLAYLIST: { from: number; track: TrackId | null }[] = [
  { from: 1, track: 'lastShelter' }, // rodadas 1 a 5
  { from: 6, track: null }, // sem faixa ainda: as próximas músicas entram aqui
];

export function trackForRound(round: number): TrackId | null {
  let id: TrackId | null = ROUND_PLAYLIST[0].track;
  for (const r of ROUND_PLAYLIST) if (Math.max(1, round) >= r.from) id = r.track;
  return id;
}

class MusicDirector {
  private active: TrackId | null = null;
  private freshMatch = false;

  attach(ctx: AudioContext, dest: AudioNode) { for (const t of Object.values(TRACKS)) t.attach(ctx, dest); }

  setVolume(volume: number, muted: boolean) { for (const t of Object.values(TRACKS)) t.setVolume(volume, muted); }

  /** the track that should be sounding now (null = silence) */
  get current(): TrackId | null { return this.active; }
  track(id: TrackId) { return TRACKS[id]; }
  /** tracks scheduled or sounding right now, with their voices (a track's loop overlap counts 2) */
  get voices() { return Object.entries(TRACKS).filter(([, t]) => t.voiceCount > 0).map(([id, t]) => ({ id, voices: t.voiceCount })); }

  menu(opts: MoodOptions = {}) { this.play(MENU_TRACK, 'menu', opts); }

  /** a match is being built: fade everything out; the match's track will start from its beginning */
  loading() { this.freshMatch = true; this.play(null, 'silent'); }

  /** called with every snapshot of a match */
  match(round: number, phase: number) {
    if (phase === PHASE_OVER) { this.play(null, 'silent'); return; }
    const mood: MusicMood = phase === PHASE_ACTIVE ? 'round' : phase === PHASE_INTERMISSION || phase === PHASE_PREGAME ? 'calm' : 'silent';
    const id = trackForRound(round);
    const restart = this.freshMatch;
    this.freshMatch = false;
    if (!id) { this.play(null, 'silent'); return; }
    this.play(id, mood, restart ? { restart: true } : {});
  }

  private play(id: TrackId | null, mood: MusicMood, opts: MoodOptions = {}) {
    this.active = mood === 'silent' ? null : id;
    for (const [tid, t] of Object.entries(TRACKS) as [TrackId, Soundtrack][]) {
      if (tid === id && mood !== 'silent') t.setMood(mood, opts);
      else t.setMood('silent');
    }
  }
}

export const music = new MusicDirector();
