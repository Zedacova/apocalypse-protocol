import { describe, expect, it } from 'vitest';
import { MENU_TRACK, ROUND_PLAYLIST, TRACKS, trackForRound } from '../src/client/audio/Music';

describe('trilhas sonoras', () => {
  it('menu toca Stillness Between the Stones e as rodadas iniciais The Last Shelter', () => {
    expect(TRACKS[MENU_TRACK].title).toBe('Stillness Between the Stones');
    for (const r of [0, 1, 2, 3, 5]) expect(TRACKS[trackForRound(r)].title).toBe('The Last Shelter');
  });
  it('a lista por rodada está em ordem e toda rodada tem uma faixa', () => {
    expect(ROUND_PLAYLIST[0].from).toBe(1);
    for (let i = 1; i < ROUND_PLAYLIST.length; i++) expect(ROUND_PLAYLIST[i].from).toBeGreaterThan(ROUND_PLAYLIST[i - 1].from);
    for (let r = 1; r <= 60; r++) expect(TRACKS[trackForRound(r)]).toBeDefined();
  });
});
