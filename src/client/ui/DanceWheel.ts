import { DANCES } from '../../shared/dances';
import { el } from './Hud';

/**
 * Radial dance picker shown while B is held: the mouse pushes a cursor away from the centre and the
 * slice it points at is chosen on release (number keys pick directly).
 */
export class DanceWheel {
  readonly root: HTMLElement;
  private items: HTMLElement[] = [];
  private dot: HTMLElement;
  private label: HTMLElement;
  private x = 0;
  private y = 0;
  /** highlighted dance, -1 when the cursor is still in the centre */
  selected = -1;
  open = false;

  static readonly RADIUS = 120;
  static readonly DEAD_ZONE = 28;

  constructor(parent: HTMLElement) {
    this.root = el('div', 'dance-wheel', parent);
    const ring = el('div', 'dw-ring', this.root);
    DANCES.forEach((d, i) => {
      const a = DanceWheel.angleOf(i);
      const it = el('div', 'dw-item', ring);
      it.style.left = `${50 + Math.sin(a) * 38}%`;
      it.style.top = `${50 - Math.cos(a) * 38}%`;
      el('b', '', it, String(i + 1));
      el('span', '', it, d.name);
      this.items.push(it);
    });
    this.dot = el('div', 'dw-dot', ring);
    this.label = el('div', 'dw-label', ring, 'Mova o mouse e solte B');
  }

  /** Direction of slice i: the first one straight up, then clockwise. */
  static angleOf(i: number) { return (i / DANCES.length) * Math.PI * 2; }

  /** Slice under a cursor offset (screen pixels, +y down), or -1 inside the dead zone. */
  static pick(x: number, y: number): number {
    if (Math.hypot(x, y) < DanceWheel.DEAD_ZONE) return -1;
    const a = Math.atan2(x, -y); // 0 up, clockwise positive
    const step = (Math.PI * 2) / DANCES.length;
    return ((Math.round(a / step) % DANCES.length) + DANCES.length) % DANCES.length;
  }

  show(last: number) {
    this.open = true;
    this.x = this.y = 0;
    this.selected = -1;
    this.root.classList.add('on');
    this.items.forEach((it, i) => it.classList.toggle('last', i === last));
    this.render();
  }

  hide() {
    this.open = false;
    this.root.classList.remove('on');
  }

  move(dx: number, dy: number) {
    this.x += dx; this.y += dy;
    const l = Math.hypot(this.x, this.y);
    if (l > DanceWheel.RADIUS) { this.x *= DanceWheel.RADIUS / l; this.y *= DanceWheel.RADIUS / l; }
    this.selected = DanceWheel.pick(this.x, this.y);
    this.render();
  }

  private render() {
    this.items.forEach((it, i) => it.classList.toggle('sel', i === this.selected));
    this.dot.style.transform = `translate(calc(-50% + ${this.x * 0.6}px), calc(-50% + ${this.y * 0.6}px))`;
    this.label.textContent = this.selected >= 0 ? DANCES[this.selected].name : 'Mova o mouse e solte B';
  }

  dispose() { this.root.remove(); }
}
