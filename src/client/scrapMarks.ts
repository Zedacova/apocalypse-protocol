/**
 * The scrap line's handling choreography as data: at which fraction of a reload (or of the hand-cycle after a
 * shot) each mechanical cue happens. The viewmodel scripts (render/scrapModels.ts) animate to these marks and
 * the audio plays the same marks for other players (audio/foleyMap.ts), so first and third person never drift.
 */
export type Marks = [number, string][];

/** n fetch-and-put loops spread over [t0, t1]: the hand grabs at 25 % of each loop and puts at `at`. */
export function marksLoop(t0: number, t1: number, n: number, grab: string, put: string, at = 0.8): Marks {
  const out: Marks = [];
  for (let k = 0; k < n; k++) out.push([t0 + ((k + 0.25) / n) * (t1 - t0), grab], [t0 + ((k + at) / n) * (t1 - t0), put]);
  return out;
}

export interface ScrapMarks {
  reload(empty: boolean, rounds: number): Marks;
  /** hand cycle after each shot (seconds of the cycle, and its cues) */
  cycle?: number;
  cycleMarks?: Marks;
}

export const SCRAP_MARKS: Record<string, ScrapMarks> = {
  junk: {
    cycle: 0.5, cycleMarks: [[0.12, 'pumpBack'], [0.5, 'pumpFwd'], [0.8, 'hiss']],
    reload: () => [[0.1, 'lidOpen'], ...marksLoop(0.18, 0.72, 3, 'grab', 'pour', 0.72), [0.76, 'lidClose'], [0.84, 'pumpBack'], [0.9, 'pumpFwd'], [0.97, 'hiss']],
  },
  sling: {
    cycle: 0.7, cycleMarks: [[0.3, 'stoneLoad'], [0.62, 'stretch']],
    reload: (empty) => [[0.08, 'capOpen'], ...marksLoop(0.14, 0.62, 2, 'grab', 'pour', 0.7), [0.68, 'capClose'], ...(empty ? [[0.8, 'stoneLoad'], [0.92, 'stretch']] as Marks : [])],
  },
  nailer: {
    reload: (empty) => [[0.12, 'followerBack'], [0.22, 'stripOut'], [0.4, 'grab'], [0.62, 'stripIn'], [0.72, 'followerSnap'], ...(empty ? [[0.86, 'pumpBack'], [0.92, 'hiss']] as Marks : [])],
  },
  coconut: {
    reload: () => [[0.1, 'lift'], [0.22, 'grab'], [0.5, 'nutIn'], [0.57, 'thump'], [0.68, 'grab'], [0.74, 'crank'], [0.8, 'springLock'], [0.9, 'crankHome']],
  },
  pipecannon: {
    reload: () => [[0.07, 'grab'], [0.13, 'capTurn'], [0.21, 'capTurn'], [0.29, 'capOff'], [0.35, 'case'], [0.44, 'grab'], [0.58, 'chargeIn'], [0.64, 'capOn'], [0.7, 'capTurn'], [0.78, 'capTurn'], [0.88, 'valve'], [0.95, 'hammerCock']],
  },
  bottlerocket: {
    reload: (empty, rounds) => {
      const n = Math.max(1, Math.min(4, empty ? 4 : rounds));
      return [...marksLoop(0.1, 0.74, n, 'grab', 'rocketIn', 0.82), [0.8, 'zippoOpen'], [0.86, 'flick'], [0.89, 'ignite'], [0.96, 'zippoClose']];
    },
  },
  dartgun: {
    reload: (empty) => [[0.1, 'magOut'], [0.28, 'grab'], [0.46, 'magIn'], [0.52, 'magSlap'], ...(empty ? [[0.64, 'pumpBack'], [0.71, 'pumpFwd'], [0.78, 'pumpBack'], [0.85, 'pumpFwd'], [0.92, 'hiss']] as Marks : [])],
  },
  shock: {
    reload: (empty) => [[0.1, 'cellOut'], [0.3, 'grab'], [0.5, 'cellIn'], [0.56, 'click'], ...(empty ? [[0.68, 'crank'], [0.76, 'crank']] as Marks : []), [0.86, 'charge']],
  },
  harpoon: {
    reload: () => [[0.08, 'grab'], [0.3, 'spearSlide'], [0.44, 'spearSeat'], [0.54, 'grab'], [0.66, 'bandStretch'], [0.78, 'bandLock'], [0.9, 'reel']],
  },
  paint: {
    reload: () => [[0.08, 'lidOpen'], [0.22, 'grab'], [0.4, 'pour'], [0.5, 'pour'], [0.6, 'pour'], [0.7, 'lidClose'], [0.8, 'shake'], [0.88, 'shake']],
  },
  doublebarrel: {
    reload: (empty) => [[0.07, 'leverOpen'], [0.16, 'breechOpen'], [0.24, 'case'], ...(empty ? [[0.27, 'case']] as Marks : []), [0.42, 'grab'], [0.58, 'shellIn'], ...(empty ? [[0.64, 'shellIn']] as Marks : []), [0.76, 'breechClose'], [0.86, 'hammerCock'], ...(empty ? [[0.93, 'hammerCock']] as Marks : [])],
  },
  // ---- experimental line (uncommons): render/labModels.ts animates to these
  acid: {
    reload: () => [[0.08, 'latch'], [0.2, 'tankOut'], [0.4, 'grab'], [0.54, 'tankIn'], [0.66, 'latch'], [0.8, 'pumpBack'], [0.85, 'pumpFwd'], [0.89, 'pumpBack'], [0.94, 'pumpFwd'], [0.97, 'hiss']],
  },
  nailgun: {
    reload: () => [[0.1, 'lidOpen'], [0.24, 'coilOut'], [0.46, 'grab'], [0.6, 'coilIn'], [0.8, 'lidClose'], [0.9, 'motor']],
  },
  incinerator: {
    reload: () => [[0.1, 'valve'], [0.24, 'strap'], [0.3, 'cylOut'], [0.44, 'grab'], [0.52, 'cylIn'], [0.57, 'strap'], [0.68, 'valve'], [0.74, 'gasFlow'], [0.86, 'toggle'], [0.89, 'ignite']],
  },
  railgun: {
    reload: () => [[0.14, 'magOut'], [0.44, 'grab'], [0.58, 'magIn'], [0.62, 'magSlap'], [0.8, 'breaker'], [0.86, 'charge']],
  },
  gaslauncher: {
    cycle: 0.45, cycleMarks: [[0.15, 'index'], [0.66, 'indexLock']],
    reload: (empty, rounds) => {
      const n = Math.max(1, Math.min(4, empty ? 4 : rounds));
      return [[0.08, 'gateOpen'], ...marksLoop(0.14, 0.72, n, 'grab', 'canIn', 0.82), [0.78, 'gateClose'], [0.88, 'pumpBack'], [0.92, 'pumpFwd'], [0.96, 'hiss']];
    },
  },
  ricochet: {
    reload: () => [[0.1, 'capOpen'], ...marksLoop(0.16, 0.7, 2, 'grab', 'pour', 0.7), [0.78, 'capClose'], [0.88, 'spinUp']],
  },
  sonic: {
    reload: () => [[0.14, 'magOut'], [0.44, 'grab'], [0.58, 'magIn'], [0.62, 'magSlap'], [0.78, 'dial'], [0.84, 'dial'], [0.9, 'hum']],
  },
  sawlauncher: {
    reload: (empty) => [[0.14, 'cartOut'], [0.44, 'grab'], [0.58, 'cartIn'], [0.64, 'cartSeat'], ...(empty ? [[0.82, 'bladeDrop']] as Marks : []), [0.88, 'motorRev']],
  },
};
