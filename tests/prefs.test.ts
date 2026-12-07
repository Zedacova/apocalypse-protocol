import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, sanitizePrefs } from '../src/client/prefs';

describe('preferências de áudio', () => {
  it('trilha sonora tem volume padrão e não vem silenciada', () => {
    const p = sanitizePrefs(null);
    expect(p.soundtrack).toBe(DEFAULT_PREFS.soundtrack);
    expect(p.soundtrackMuted).toBe(false);
  });
  it('mantém o volume e o silenciar escolhidos e limita valores inválidos', () => {
    expect(sanitizePrefs({ soundtrack: 0.25, soundtrackMuted: true })).toMatchObject({ soundtrack: 0.25, soundtrackMuted: true });
    expect(sanitizePrefs({ soundtrack: 7 }).soundtrack).toBe(1);
    expect(sanitizePrefs({ soundtrack: -1 }).soundtrack).toBe(0);
    expect(sanitizePrefs({ soundtrack: Number.NaN }).soundtrack).toBe(DEFAULT_PREFS.soundtrack);
  });
  it('preferências antigas (sem os campos novos) continuam válidas', () => {
    const old = { name: 'Ana', volume: 0.5, music: 0.3 } as Parameters<typeof sanitizePrefs>[0];
    expect(sanitizePrefs(old)).toMatchObject({ name: 'Ana', volume: 0.5, music: 0.3, soundtrack: 0.7, soundtrackMuted: false });
  });
});
