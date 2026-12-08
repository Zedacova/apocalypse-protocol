import { describe, expect, it } from 'vitest';
import { BOSS_TRACK, MENU_TRACK, ROUND_PLAYLIST, TRACKS, trackForRound, tracksForRound } from '../src/client/audio/Music';

describe('trilhas sonoras', () => {
  it('menu toca Stillness Between the Stones e as rodadas iniciais The Last Shelter', () => {
    expect(TRACKS[MENU_TRACK].title).toBe('Stillness Between the Stones');
    for (const r of [0, 1, 2, 3, 4, 5]) {
      expect(tracksForRound(r)).toHaveLength(1);
      expect(TRACKS[trackForRound(r)!].title).toBe('The Last Shelter');
    }
  });
  it('a partir da rodada 6, Iron Maw Closing e Beneath the Heavy Steel se alternam', () => {
    for (const r of [6, 7, 10, 30, 99]) {
      expect(tracksForRound(r).map((id) => TRACKS[id].title)).toEqual(['Iron Maw Closing', 'Beneath the Heavy Steel']);
    }
  });
  it('O Colosso tem a própria música: Titan at the Threshold, fora da lista por rodada', () => {
    expect(TRACKS[BOSS_TRACK].title).toBe('Titan at the Threshold');
    for (const r of ROUND_PLAYLIST) expect(r.tracks).not.toContain(BOSS_TRACK);
  });
  it('a lista por rodada está em ordem e só aponta para faixas existentes', () => {
    expect(ROUND_PLAYLIST[0].from).toBe(1);
    for (let i = 1; i < ROUND_PLAYLIST.length; i++) expect(ROUND_PLAYLIST[i].from).toBeGreaterThan(ROUND_PLAYLIST[i - 1].from);
    for (let r = 1; r <= 60; r++) for (const id of tracksForRound(r)) expect(TRACKS[id]).toBeDefined();
  });
});
