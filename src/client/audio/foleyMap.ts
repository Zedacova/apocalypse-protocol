/**
 * What every mechanical cue sounds like, per weapon: the viewmodel choreography (and, for other players, the
 * scripted third-person sequences below) emits cue names; each cue resolves to one or more baked foley events
 * of the gun's own size and mechanism. A revolver never plays a rifle magazine, a pump never plays a bolt.
 */
import { POLYMER_MAG, STRAIGHT_PULL, handling, shotProfile } from './weaponProfiles';
import { WEAPONS } from '../../shared/weapons';
import { SCRAP_MARKS } from '../scrapMarks';

export interface FoleyCall {
  ev: string;
  /** seconds after the cue */
  delay: number;
  gain: number;
  /** stereo position for the shooter (left hand on the belt, gun on the right) */
  pan: number;
  /** event depends on the floor it lands on */
  floor?: boolean;
}
const c = (ev: string, delay = 0, gain = 1, pan = 0, floor = false): FoleyCall => ({ ev, delay, gain, pan, floor });

/** Long-gun / pistol / launcher cues (everything but the revolvers). */
const COMMON: Record<string, FoleyCall[]> = {
  magRelease: [c('magRelease', 0, 0.9, 0.1)],
  magOut: [c('magOut', 0, 1, 0.05)],
  magPouch: [c('magPouch', 0, 0.9, -0.4)],
  magIn: [c('magIn', 0, 1, 0)],
  magSeat: [c('magSeat', 0, 1, 0.05)],
  magTap: [c('magTap', 0, 0.9, 0)],
  slideBack: [c('slideBack', 0, 1, 0.1)],
  slideFwd: [c('slideFwd', 0, 1, 0.1)],
  slideLock: [c('slideLock', 0, 1, 0.1)],
  chargeBack: [c('chargeBack', 0, 1, 0.15)],
  chargeFwd: [c('chargeFwd', 0, 1, 0.15)],
  boltLift: [c('boltLift', 0, 1, 0.25)],
  boltPull: [c('boltBack', 0, 1, 0.25)],
  boltPush: [c('boltFwd', 0, 1, 0.25)],
  boltLock: [c('boltDown', 0, 1, 0.25)],
  boltOpen: [c('boltLift', 0, 1, 0.25), c('boltBack', 0.05, 1, 0.25)],
  boltClose: [c('boltFwd', -0.05, 1, 0.25), c('boltDown', 0.02, 1, 0.25)],
  // the Garand's op-rod slamming home on a fresh clip
  boltFwd: [c('chargeFwd', 0, 1, 0.1)],
  pumpBack: [c('pumpBack', 0, 1, -0.05)],
  pumpFwd: [c('pumpFwd', 0, 1, -0.05)],
  leverOpen: [c('leverOpen', 0, 1, 0.1)],
  leverClose: [c('leverClose', 0, 1, 0.1)],
  roundIn: [c('roundIn', -0.02, 1, 0.05)],
  shellIn: [c('shellIn', -0.03, 1, 0.05)],
  shellGrab: [c('shellGrab', 0, 0.7, -0.4)],
  breakOpen: [c('breakOpen', 0, 1, 0.05)],
  extract: [c('extract', 0, 1, 0.05)],
  breakClose: [c('breakClose', 0, 1, 0.05)],
  coverOpen: [c('coverOpen', 0, 1, 0.05)],
  coverClose: [c('coverClose', 0, 1, 0.05)],
  beltLay: [c('beltLay', 0, 1, 0)],
  clipIn: [c('clipIn', -0.03, 1, 0.05)],
  strip: [c('strip', 0, 1, 0.05)],
  ping: [c('ping', 0, 0.9, 0.25)],
  cellOut: [c('cellOut', 0, 1, 0)],
  cellIn: [c('cellIn', 0, 1, 0)],
  chargeUp: [c('chargeUp', 0, 0.9, 0)],
  breechOpen: [c('breechOpen', 0, 1, -0.1)],
  breechClose: [c('breechClose', 0, 1, -0.1)],
  rocketIn: [c('rocketIn', -0.2, 1, -0.1)],
  follower: [c('follower', -0.06, 1, 0)],
  followerHome: [c('followerHome', -0.04, 1, 0)],
  collar: [c('collar', 0, 1, 0)],
  holster: [c('holster', 0, 0.9, -0.1)],
  draw: [c('draw', 0, 0.9, 0.1)],
  handle: [c('handle', 0, 0.8, 0)],
};

const REVOLVER: Record<string, FoleyCall[]> = {
  cock: [c('cock', 0, 1, 0.1)],
  open: [c('cylOpen', 0, 1, 0)],
  close: [c('cylClose', 0, 1, 0)],
  extract: [c('extract', 0, 1, 0), c('casesFall', 0.25, 0.9, -0.1, true)],
  eject: [c('ejectRod', 0, 1, 0), c('casesFall', 0.3, 0.9, -0.1, true)],
  case: [c('ejectRod', 0, 0.6, 0), c('casePistol', 0.28, 0.8, -0.1, true)],
  round: [c('round', 0, 1, 0)],
  seat: [c('seat', 0, 1, 0)],
  index: [c('index', 0, 1, 0)],
  spin: [c('spin', 0, 1, 0)],
  holster: COMMON.holster, draw: COMMON.draw, handle: COMMON.handle,
};

/**
 * The scrap line: every gun its own table. Shared cue names ('grab', 'pour', 'pumpBack'...) sound like what that
 * gun's hands are doing: scrap in a tin, pebbles in a tube, paintballs in a hopper. The draw carries the gun's own
 * signature rattle on top of the common draw.
 */
const own = (sig: string, dry: string, t: Record<string, FoleyCall[]>): Record<string, FoleyCall[]> => ({
  draw: [c('draw', 0, 0.8, 0.1), c(sig, 0.12, 0.9, 0.1)],
  holster: [c('holster', 0, 0.9, -0.1), c(sig, 0.05, 0.5, -0.1)],
  handle: [c('handle', 0, 0.6, 0), c(sig, 0.04, 0.6, 0)],
  dry: [c(dry, 0, 1, 0.1)],
  ...t,
});
export const SCRAP_CUES: Record<string, Record<string, FoleyCall[]>> = {
  junk: own('junkEquip', 'junkDry', {
    lidOpen: [c('junkLidOpen', 0, 1, -0.1)], lidClose: [c('junkLidClose', 0, 1, -0.1)], grab: [c('junkGrab', 0, 0.9, -0.4)], pour: [c('junkPour', 0, 1, -0.1)],
    pumpBack: [c('airPumpBack', 0, 1, -0.05)], pumpFwd: [c('airPumpFwd', 0, 1, -0.05)], hiss: [c('tankHiss', 0, 0.9, 0.1)],
  }),
  sling: own('slingEquip', 'slingDry', {
    capOpen: [c('tubeCapOpen', 0, 1, -0.1)], capClose: [c('tubeCapClose', 0, 1, -0.1)], grab: [c('pebbleGrab', 0, 0.9, -0.4)], pour: [c('pebblePour', 0, 1, -0.1)],
    stoneLoad: [c('pouchLoad', 0, 1, 0)], stretch: [c('rubberStretch', 0, 1, 0)],
  }),
  nailer: own('nailerEquip', 'nailerDry', {
    followerBack: [c('nailFollowerBack', 0, 1, 0)], stripOut: [c('nailStripOut', 0, 1, -0.05)], grab: [c('nailGrab', 0, 0.9, -0.4)], stripIn: [c('nailStripIn', 0, 1, -0.05)],
    followerSnap: [c('nailFollowerSnap', 0, 1, 0)], pumpBack: [c('airCoupler', 0, 1, 0.1)], hiss: [c('nailBleed', 0, 0.9, 0.1)],
  }),
  coconut: own('coconutEquip', 'coconutDry', {
    lift: [c('bellLift', 0, 1, 0)], grab: [c('coconutGrab', 0, 0.9, -0.4)], nutIn: [c('coconutIn', 0, 1, 0)], thump: [c('coconutThump', 0, 1, 0)],
    crank: [c('springCrank', 0, 1, 0.15)], springLock: [c('springLatch', 0, 1, 0.1)], crankHome: [c('crankHome', 0, 1, 0.15)],
  }),
  pipecannon: own('pipeEquip', 'pipeDry', {
    grab: [c('pipeGrab', 0, 0.9, -0.3)], capTurn: [c('capThread', 0, 1, -0.05)], capOff: [c('capOff', 0, 1, -0.1)], case: [c('pipeCase', 0.3, 0.9, -0.1, true)],
    chargeIn: [c('chargeIn', 0, 1, -0.05)], capOn: [c('capOn', 0, 1, -0.05)], valve: [c('gasValve', 0, 1, 0.1)], hammerCock: [c('pipeHammer', 0, 1, 0.15)],
  }),
  bottlerocket: own('rocketEquip', 'zippoDry', {
    grab: [c('rocketGrab', 0, 0.9, -0.4)], rocketIn: [c('fwRocketIn', -0.05, 1, -0.05)], zippoOpen: [c('zippoOpen', 0, 1, -0.2)], flick: [c('zippoFlick', 0, 1, -0.2)],
    ignite: [c('wickIgnite', 0, 1, 0)], zippoClose: [c('zippoClose', 0, 1, -0.2)],
  }),
  dartgun: own('dartEquip', 'dartDry', {
    magOut: [c('dartMagOut', 0, 1, -0.15)], grab: [c('dartGrab', 0, 0.9, -0.4)], magIn: [c('dartMagIn', 0, 1, -0.15)], magSlap: [c('dartMagSlap', 0, 1, -0.15)],
    pumpBack: [c('dartPumpBack', 0, 1, -0.05)], pumpFwd: [c('dartPumpFwd', 0, 1, -0.05)], hiss: [c('dartAccum', 0, 0.9, 0.05)],
  }),
  shock: own('shockEquip', 'shockDry', {
    cellOut: [c('shockCellOut', 0, 1, 0)], grab: [c('shockGrab', 0, 0.9, -0.4)], cellIn: [c('shockCellIn', 0, 1, 0)], click: [c('shockClick', 0, 1, 0)],
    crank: [c('dynamoCrank', 0, 1, 0.1)], charge: [c('capCharge', 0, 0.9, 0)],
  }),
  harpoon: own('harpoonEquip', 'harpoonDry', {
    grab: [c('spearGrab', 0, 0.9, -0.3)], spearSlide: [c('spearSlide', 0, 1, 0)], spearSeat: [c('spearSeat', 0, 1, 0)], bandStretch: [c('bandStretch', 0, 1, -0.05)],
    bandLock: [c('bandLock', 0, 1, 0)], reel: [c('reelWind', 0, 1, 0.15)],
  }),
  paint: own('paintEquip', 'paintDry', {
    lidOpen: [c('hopperOpen', 0, 1, 0)], grab: [c('podGrab', 0, 0.9, -0.4)], pour: [c('paintPour', 0, 1, 0)], lidClose: [c('hopperClose', 0, 1, 0)], shake: [c('hopperShake', 0, 1, 0)],
  }),
  doublebarrel: own('sawnEquip', 'sawnDry', {
    leverOpen: [c('sawnLever', 0, 1, 0.1)], breechOpen: [c('sawnOpen', 0, 1, 0.05)], case: [c('caseHull', 0.25, 0.9, -0.1, true)], grab: [c('sawnGrab', 0, 0.9, -0.4)],
    shellIn: [c('sawnShellIn', -0.03, 1, 0.05)], breechClose: [c('sawnClose', 0, 1, 0.05)], hammerCock: [c('sawnHammer', 0, 1, 0.1)],
  }),
  scraprevolver: own('scrapRevEquip', 'scrapRevDry', {
    cock: [c('scrapCock', 0, 1, 0.1)], open: [c('scrapGateOpen', 0, 1, 0)], close: [c('scrapGateClose', 0, 1, 0)],
    case: [c('scrapEject', 0, 0.8, 0), c('casePistol', 0.28, 0.8, -0.1, true)], eject: [c('scrapEject', 0, 1, 0), c('casesFall', 0.3, 0.9, -0.1, true)],
    extract: [c('scrapEject', 0, 1, 0), c('casesFall', 0.25, 0.9, -0.1, true)],
    round: [c('scrapRound', 0, 1, 0)], seat: [c('scrapRound', 0, 1, 0)], index: [c('scrapIndex', 0, 1, 0)], spin: [c('scrapSpin', 0, 1, 0)],
  }),
};

/**
 * The experimental line: same idea, its own machines. Every mark of their choreographies (scrapMarks.ts) is a
 * recipe of its own (audio/labSynth.ts): tanks slosh, coils rattle, drums index, blades ring.
 */
export const LAB_CUES: Record<string, Record<string, FoleyCall[]>> = {
  acid: own('acidEquip', 'acidDry', {
    latch: [c('acidLatch', 0, 1, -0.15)], tankOut: [c('acidTankOut', 0, 1, -0.2)], grab: [c('acidGrab', 0, 0.9, -0.4)], tankIn: [c('acidTankIn', 0, 1, -0.2)],
    pumpBack: [c('acidPumpBack', 0, 1, 0)], pumpFwd: [c('acidPumpFwd', 0, 1, 0)], hiss: [c('acidPressure', 0, 0.9, 0)],
  }),
  nailgun: own('nailgunEquip', 'nailgunDry', {
    lidOpen: [c('drumLidOpen', 0, 1, -0.15)], coilOut: [c('nailCoilOut', 0, 1, -0.2)], grab: [c('nailCoilGrab', 0, 0.9, -0.4)], coilIn: [c('nailCoilIn', 0, 1, -0.2)],
    lidClose: [c('drumLidClose', 0, 1, -0.15)], motor: [c('rotorSpin', 0, 1, 0.05)],
  }),
  incinerator: own('incinEquip', 'incinDry', {
    valve: [c('fuelValve', 0, 1, -0.1)], strap: [c('cylStrap', 0, 1, -0.15)], cylOut: [c('cylOut', 0, 1, -0.2)], grab: [c('cylGrab', 0, 0.9, -0.4)],
    cylIn: [c('cylIn', 0, 1, -0.2)], gasFlow: [c('fuelFlow', 0, 1, 0)], toggle: [c('igniterToggle', 0, 1, 0.1)], ignite: [c('pilotIgnite', 0, 1, 0)],
  }),
  railgun: own('railEquip', 'railDry', {
    magOut: [c('slugMagOut', 0, 1, -0.1)], grab: [c('slugGrab', 0, 0.9, -0.4)], magIn: [c('slugMagIn', 0, 1, -0.1)], magSlap: [c('slugMagSlap', 0, 1, -0.1)],
    breaker: [c('railBreaker', 0, 1, 0.15)], charge: [c('railChargeUp', 0, 0.9, 0)],
  }),
  gaslauncher: own('gasEquip', 'gasDry', {
    gateOpen: [c('gasGateOpen', 0, 1, 0.05)], grab: [c('canGrab', 0, 0.9, -0.4)], canIn: [c('canIn', 0, 1, 0)], gateClose: [c('gasGateClose', 0, 1, 0.05)],
    pumpBack: [c('gasPumpBack', 0, 1, -0.05)], pumpFwd: [c('gasPumpFwd', 0, 1, -0.05)], hiss: [c('gasCharge', 0, 0.9, 0)],
    index: [c('drumIndex', 0, 1, 0)], indexLock: [c('drumLock', 0, 1, 0)],
  }),
  ricochet: own('ricoEquip', 'ricoDry', {
    capOpen: [c('ricoCapOpen', 0, 1, -0.05)], grab: [c('sphereGrab', 0, 0.9, -0.4)], pour: [c('spherePour', 0, 1, -0.05)], capClose: [c('ricoCapClose', 0, 1, -0.05)],
    spinUp: [c('flywheelSpin', 0, 1, 0)],
  }),
  sonic: own('sonicEquip', 'sonicDry', {
    magOut: [c('sonicCellOut', 0, 1, -0.1)], grab: [c('sonicGrab', 0, 0.9, -0.4)], magIn: [c('sonicCellIn', 0, 1, -0.1)], magSlap: [c('sonicCellSeat', 0, 1, -0.1)],
    dial: [c('sonicDial', 0, 1, 0.15)], hum: [c('sonicHum', 0, 0.9, 0)],
  }),
  sawlauncher: own('sawEquip', 'sawDry', {
    cartOut: [c('sawCartOut', 0, 1, -0.1)], grab: [c('sawGrab', 0, 0.9, -0.4)], cartIn: [c('sawCartIn', 0, 1, -0.1)], cartSeat: [c('sawCartSeat', 0, 1, -0.1)],
    bladeDrop: [c('sawBladeDrop', 0, 1, 0)], motorRev: [c('sawMotorRev', 0, 1, 0.1)],
  }),
};
Object.assign(SCRAP_CUES, LAB_CUES);

export function cueEvents(weapon: string, cue: string): FoleyCall[] {
  const scrap = SCRAP_CUES[weapon];
  if (scrap) return scrap[cue] ?? [];
  const kind = handling(weapon);
  if (kind === 'revolver') { const rc = revolverCue(weapon, cue); return REVOLVER[rc] ?? COMMON[rc] ?? []; }
  // the pan-fed gun has no belt to lay on the tray
  if (cue === 'beltLay' && shotProfile(weapon).mech !== 'belt') return [];
  if (cue === 'magDrop') return [c(POLYMER_MAG.has(weapon) ? 'magDropP' : 'magDropS', 0, 0.85, -0.1, true)];
  // the slide-action rifle's slide is a pump
  if (kind === 'pump' && (cue === 'slideBack' || cue === 'slideFwd')) return COMMON[cue === 'slideBack' ? 'pumpBack' : 'pumpFwd'];
  if (STRAIGHT_PULL.has(weapon) && (cue === 'boltLift' || cue === 'boltLock')) return [];
  if (STRAIGHT_PULL.has(weapon) && cue === 'boltOpen') return [c('boltBack', 0, 1, 0.25)];
  if (STRAIGHT_PULL.has(weapon) && cue === 'boltClose') return [c('boltFwd', -0.05, 1, 0.25)];
  return COMMON[cue] ?? [];
}

/** Revolver top-break of the Lodestar opens like a break action. */
export function revolverCue(weapon: string, cue: string): string {
  if (weapon === 'lodestar' && (cue === 'open' || cue === 'close')) return cue === 'open' ? 'breakOpen' : 'breakClose';
  return cue;
}

/** Hammer, striker or bolt falling on an empty chamber. */
export function dryEvent(weapon: string): string {
  const own = SCRAP_CUES[weapon]?.dry;
  if (own) return own[0].ev;
  const k = handling(weapon);
  if (k === 'energy') return 'dryEnergy';
  if (weapon === 'warden' || weapon === 'lancet' || weapon === 'wraith') return 'dryStriker';
  if (k === 'revolver' || k === 'lever' || k === 'break' || k === 'pump' || weapon === 'marshal' || weapon === 'revenant' || weapon === 'garrison') return 'dryHammer';
  return 'dryBolt';
}

export const foleySize = (weapon: string) => shotProfile(weapon).size;

/**
 * Third-person reload: the cues of the viewmodel choreography (Viewmodel.reloadPose) at their fractions of the
 * reload time, simplified to what can be heard from a few metres away.
 */
export function reloadScript(weapon: string, empty: boolean, rounds: number): [number, string][] {
  const n = Math.max(1, rounds);
  const k = handling(weapon);
  const def = WEAPONS[weapon];
  const spread = (a: number, b: number, cue: string) => Array.from({ length: n }, (_, i) => [a + ((i + 0.88) / n) * (b - a), cue] as [number, string]);
  const mag = (a: number, b: number): [number, string][] => [[a + (b - a) * 0.04, 'magRelease'], [a + (b - a) * 0.2, 'magOut'], [a + (b - a) * 0.4, 'magPouch'], [a + (b - a) * 0.62, 'magIn'], [a + (b - a) * 0.82, 'magSeat']];
  if (weapon === 'scraprevolver') return [[0.08, 'open'], ...spread(0.14, 0.86, 'case').slice(0, Math.min(n, 5)).flatMap(([t]) => [[t, 'case'], [t + 0.04, 'round'], [t + 0.07, 'index']] as [number, string][]), [0.92, 'close']];
  const own = SCRAP_MARKS[weapon];
  if (own) return own.reload(empty, n);
  switch (k) {
    case 'revolver': return [[0.08, 'open'], [0.2, weapon === 'lodestar' ? 'extract' : 'eject'], ...spread(0.35, 0.78, weapon === 'drifter' || weapon === 'sovereign' ? 'round' : 'seat').slice(0, weapon === 'drifter' || weapon === 'sovereign' ? n : 1), [0.88, 'close']];
    case 'pistol': return [[0.11, 'magRelease'], [0.13, 'magOut'], [0.16, 'magDrop'], [0.3, 'magPouch'], [0.52, 'magIn'], [0.66, 'magSeat'], ...(empty ? [[0.8, 'slideFwd'] as [number, string]] : [])];
    case 'smg': case 'rifle': {
      if (def?.enbloc) return [[0.19, 'ping'], [0.58, 'clipIn'], [0.655, 'boltFwd']];
      const b = empty ? 0.62 : 0.8;
      return [...mag(0.1, b), ...(empty ? [[0.7, 'chargeBack'], [0.77, 'chargeFwd']] as [number, string][] : [])];
    }
    case 'lmg': return [[0.12, 'coverOpen'], ...mag(0.2, 0.64), ...(shotProfile(weapon).mech === 'belt' ? [[0.68, 'beltLay'] as [number, string]] : []), [0.77, 'coverClose'], ...(empty ? [[0.84, 'chargeBack'], [0.89, 'chargeFwd']] as [number, string][] : [])];
    case 'pump': return [...spread(0.08, empty ? 0.8 : 0.95, weapon === 'pilgrim' ? 'roundIn' : 'shellIn'), ...(empty ? [[0.86, 'pumpBack'], [0.93, 'pumpFwd']] as [number, string][] : [])];
    case 'bolt':
      if (weapon === 'huntsman') return [[0.1, 'boltOpen'], [0.45, 'clipIn'], [0.6, 'strip'], [0.86, 'boltClose']];
      return [...mag(0.08, empty ? 0.6 : 0.82), ...(empty ? [[0.66, 'boltOpen'], [0.86, 'boltClose']] as [number, string][] : [])];
    case 'lever':
      if (weapon === 'deadwood') return [[0.06, 'leverOpen'], ...spread(0.15, 0.84, 'shellIn'), [0.93, 'leverClose']];
      if (weapon === 'goldcrest') return [[0.16, 'follower'], [0.27, 'collar'], ...spread(0.32, 0.66, 'roundIn'), [0.7, 'collar'], [0.76, 'followerHome'], ...(empty ? [[0.85, 'leverOpen'], [0.96, 'leverClose']] as [number, string][] : [])];
      return [...spread(0.1, empty ? 0.8 : 0.95, 'roundIn'), ...(empty ? [[0.85, 'leverOpen'], [0.96, 'leverClose']] as [number, string][] : [])];
    case 'break': return [[0.08, 'breakOpen'], [0.2, 'extract'], ...spread(0.3, 0.82, 'shellIn'), [0.9, 'breakClose']];
    case 'tubeAuto': return [...spread(0.08, empty ? 0.8 : 0.95, 'shellIn'), ...(empty ? [[0.868, 'chargeBack'], [0.919, 'chargeFwd']] as [number, string][] : [])];
    case 'rocket': return [[0.1, 'breechOpen'], [0.7, 'rocketIn'], [0.86, 'breechClose']];
    case 'launcher': return [[0.08, 'breakOpen'], ...Array.from({ length: 6 }, (_, i) => [0.16 + ((i + 0.55) / 6) * 0.7, 'shellIn'] as [number, string]), [0.9, 'breakClose']];
    case 'energy': return [[0.12, 'cellOut'], [0.55, 'cellIn'], [0.7, 'chargeUp']];
  }
  return [];
}

/**
 * Hand-cycled actions after a shot, at their fractions of the cycle (matches the viewmodel cycle in
 * Viewmodel.update: pump back 0.3-0.55 / forward 0.6-0.85, lever thrown 0.1-0.42 / closed 0.5-0.84,
 * bolt up 0.2, back 0.36, forward 0.62, down 0.84).
 */
export function cycleScript(weapon: string): [number, string][] {
  const own = SCRAP_MARKS[weapon];
  if (own) return own.cycleMarks ?? [];
  switch (handling(weapon)) {
    case 'pump': return [[0.3, 'pumpBack'], [0.6, 'pumpFwd']];
    case 'lever': return [[0.1, 'leverOpen'], [0.5, 'leverClose']];
    case 'bolt': return [[0.2, 'boltLift'], [0.36, 'boltPull'], [0.62, 'boltPush'], [0.84, 'boltLock']];
  }
  return [];
}

/** Every foley event a weapon can produce (prewarmed when the gun is equipped). */
export function weaponFoley(weapon: string): string[] {
  const k = handling(weapon);
  const cues = new Set<string>(['holster', 'draw', 'handle']);
  const base = SCRAP_CUES[weapon] ? Object.keys(SCRAP_CUES[weapon])
    : k === 'revolver'
    ? ['cock', 'open', 'close', 'extract', 'eject', 'case', 'round', 'seat', 'index', 'spin']
    : [...reloadScript(weapon, true, 2).map((x) => x[1]), ...reloadScript(weapon, false, 2).map((x) => x[1]), ...cycleScript(weapon).map((x) => x[1]),
      'magRelease', 'magOut', 'magPouch', 'magIn', 'magSeat', 'magTap', 'magDrop', 'slideBack', 'slideFwd', 'slideLock', 'chargeBack', 'chargeFwd', 'shellGrab'];
  for (const b of base) cues.add(b);
  const evs = new Set<string>([dryEvent(weapon)]);
  for (const cue of cues) for (const e of cueEvents(weapon, cue)) evs.add(e.ev);
  return [...evs];
}
