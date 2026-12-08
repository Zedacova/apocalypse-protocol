/// <reference lib="webworker" />
/**
 * Renders sound-bank entries off the main thread: the game never stalls while a weapon's layers are baked.
 * Request: { id, keys, sr } → reply: { id, items: [{ key, sr, ch }] } (channel buffers transferred, not copied).
 */
import { render } from './synth';

const ctx = self as unknown as DedicatedWorkerGlobalScope;
ctx.onmessage = (e: MessageEvent<{ id: number; keys: string[]; sr: number }>) => {
  const { id, keys, sr } = e.data;
  for (const key of keys) {
    const r = render(key, sr);
    // one reply per key: the first layers of a weapon become playable while the rest are still rendering
    ctx.postMessage({ id, items: [{ key, sr: r.sr, ch: r.ch }] }, r.ch.map((c) => c.buffer as ArrayBuffer));
  }
  ctx.postMessage({ id, done: true });
};
