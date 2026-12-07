import { describe, expect, it } from 'vitest';
import { MENU_TRACK, ROUND_PLAYLIST, TRACKS, trackForRound } from '../src/client/audio/Music';

describe('trilhas sonoras', () => {
  it('menu toca Stillness Between the Stones e as rodadas iniciais The Last Shelter', () => {
    expect(TRACKS[MENU_TRACK].title).toBe('Stillness Between the Stones');
    for (const r of [0, 1, 2, 3, 4, 5]) expect(TRACKS[trackForRound(r)!].title).toBe('The Last Shelter');
    // a partir da rodada 6 ainda não há faixa: a música sai em fade
    for (const r of [6, 7, 10, 30]) expect(trackForRound(r)).toBeNull();
  });
  it('a lista por rodada está em ordem e só aponta para faixas existentes', () => {
    expect(ROUND_PLAYLIST[0].from).toBe(1);
    for (let i = 1; i < ROUND_PLAYLIST.length; i++) expect(ROUND_PLAYLIST[i].from).toBeGreaterThan(ROUND_PLAYLIST[i - 1].from);
    for (let r = 1; r <= 60; r++) { const id = trackForRound(r); if (id) expect(TRACKS[id]).toBeDefined(); }
  });
});
