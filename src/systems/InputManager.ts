import { save } from '@/systems/SaveManager';
import type { KeyBindings } from '@/types';

/**
 * Global input abstraction supporting:
 *  - Keyboard (default WASD / Arrows + user-rebindable keys stored in SaveManager)
 *  - On-screen touch controls
 *  - Standard HTML5 Gamepad (Left stick / D-pad, A=Jump, X=Primary, Y=Secondary, B/LB=Strike, RB/RT=Dash, Start=Pause)
 *  - Automatic keyboard vs gamepad prompt glyph detection (§5.3)
 */

const BASE_LEFT = ['ArrowLeft', 'KeyA'];
const BASE_RIGHT = ['ArrowRight', 'KeyD'];
const BASE_DOWN = ['ArrowDown', 'KeyS'];
const BASE_JUMP = ['Space', 'KeyZ', 'KeyW', 'ArrowUp'];
const BASE_DASH = ['ShiftLeft', 'ShiftRight', 'KeyC'];
const BASE_PRIMARY = ['KeyE', 'KeyJ'];
const BASE_SECONDARY = ['KeyQ', 'KeyK'];
const BASE_STRIKE = ['KeyF', 'KeyX', 'KeyL'];

export function formatKeyGlyph(code: string): string {
  return code
    .replace(/^Key/, '')
    .replace(/^Digit/, '')
    .replace(/^Arrow/, '')
    .replace('ShiftLeft', 'SHIFT')
    .replace('ShiftRight', 'SHIFT')
    .replace('Space', 'SPC')
    .toUpperCase();
}

const NO_TOUCH = {
  left: false,
  right: false,
  jump: false,
  dash: false,
  primary: false,
  strike: false,
};
export type TouchAction = keyof typeof NO_TOUCH;

class InputManager {
  private held = new Set<string>();
  private jumpQueued = false;
  private dashQueued = false;
  private primaryQueued = false;
  private secondaryQueued = false;
  private strikeQueued = false;
  private assistQueued: 1 | 2 | 3 | null = null;

  private touch = { ...NO_TOUCH };
  private padPrev = { jump: false, dash: false, primary: false, secondary: false, strike: false };
  private _usingGamepad = false;
  private captureNextCallback: ((code: string) => void) | null = null;

  constructor() {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('gamepadconnected', () => {
      this._usingGamepad = true;
    });
  }

  get usingGamepad(): boolean {
    this.pollGamepadTriggers();
    return this._usingGamepad;
  }

  /** Wait for the next key press to rebind an action in Settings (§5.3). */
  captureNextKey(cb: (code: string) => void): void {
    this.captureNextCallback = cb;
  }

  cancelKeyCapture(): void {
    this.captureNextCallback = null;
  }

  private keysFor(action: keyof KeyBindings, fallbacks: string[]): string[] {
    const custom = save.settings.bindings?.[action];
    return custom ? [...new Set([custom, ...fallbacks])] : fallbacks;
  }

  glyphFor(action: 'jump' | 'dash' | 'primary' | 'secondary' | 'strike'): string {
    if (this._usingGamepad) {
      switch (action) {
        case 'jump':
          return '(A)';
        case 'primary':
          return '(X)';
        case 'secondary':
          return '(Y)';
        case 'dash':
          return '(RB)';
        case 'strike':
          return '(B)';
      }
    }
    const code = save.settings.bindings?.[action] ?? 'KeyE';
    return formatKeyGlyph(code);
  }

  private isCapturedCode(code: string): boolean {
    const b = save.settings.bindings;
    return (
      BASE_LEFT.includes(code) ||
      BASE_RIGHT.includes(code) ||
      BASE_DOWN.includes(code) ||
      BASE_JUMP.includes(code) ||
      BASE_DASH.includes(code) ||
      BASE_PRIMARY.includes(code) ||
      BASE_SECONDARY.includes(code) ||
      BASE_STRIKE.includes(code) ||
      Object.values(b).includes(code)
    );
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    this._usingGamepad = false;

    if (this.captureNextCallback) {
      event.preventDefault();
      if (event.code !== 'Escape') {
        const cb = this.captureNextCallback;
        this.captureNextCallback = null;
        cb(event.code);
      } else {
        this.captureNextCallback = null;
      }
      return;
    }

    if (event.code === 'Digit1' && !event.repeat) this.assistQueued = 1;
    if (event.code === 'Digit2' && !event.repeat) this.assistQueued = 2;
    if (event.code === 'Digit3' && !event.repeat) this.assistQueued = 3;

    if (this.isCapturedCode(event.code)) {
      if (event.repeat) return;
      this.held.add(event.code);
      if (this.keysFor('jump', BASE_JUMP).includes(event.code)) this.jumpQueued = true;
      if (this.keysFor('dash', BASE_DASH).includes(event.code)) this.dashQueued = true;
      if (this.keysFor('primary', BASE_PRIMARY).includes(event.code)) this.primaryQueued = true;
      if (this.keysFor('secondary', BASE_SECONDARY).includes(event.code))
        this.secondaryQueued = true;
      if (this.keysFor('strike', BASE_STRIKE).includes(event.code)) this.strikeQueued = true;
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (this.isCapturedCode(event.code)) {
      this.held.delete(event.code);
    }
  };

  private onBlur = (): void => {
    this.held.clear();
    this.touch = { ...NO_TOUCH };
  };

  /** Analog deadzone from Settings → Gamepad Deadzone. */
  private get deadzone(): number {
    return save.settings.stickDeadzone ?? 0.3;
  }

  private activePad(): Gamepad | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    try {
      const pads = navigator.getGamepads();
      for (const pad of pads) {
        if (pad && pad.connected) return pad;
      }
    } catch {
      // Ignore permissions errors.
    }
    return null;
  }

  private pollGamepadTriggers(): void {
    const pad = this.activePad();
    if (!pad) return;

    const j = Boolean(pad.buttons[0]?.pressed);
    const p = Boolean(pad.buttons[2]?.pressed);
    const s = Boolean(pad.buttons[3]?.pressed);
    const k = Boolean(pad.buttons[1]?.pressed || pad.buttons[4]?.pressed);
    const d = Boolean(pad.buttons[5]?.pressed || pad.buttons[7]?.pressed);

    if (j || p || s || d || k || Math.abs(pad.axes[0] ?? 0) > this.deadzone) {
      this._usingGamepad = true;
    }

    if (j && !this.padPrev.jump) this.jumpQueued = true;
    if (p && !this.padPrev.primary) this.primaryQueued = true;
    if (s && !this.padPrev.secondary) this.secondaryQueued = true;
    if (d && !this.padPrev.dash) this.dashQueued = true;
    if (k && !this.padPrev.strike) this.strikeQueued = true;

    this.padPrev.jump = j;
    this.padPrev.primary = p;
    this.padPrev.secondary = s;
    this.padPrev.dash = d;
    this.padPrev.strike = k;
  }

  get left(): boolean {
    const pad = this.activePad();
    const padLeft = Boolean(pad && ((pad.axes[0] ?? 0) < -this.deadzone || pad.buttons[14]?.pressed));
    return this.touch.left || padLeft || this.keysFor('left', BASE_LEFT).some((k) => this.held.has(k));
  }

  get right(): boolean {
    const pad = this.activePad();
    const padRight = Boolean(pad && ((pad.axes[0] ?? 0) > this.deadzone || pad.buttons[15]?.pressed));
    return (
      this.touch.right || padRight || this.keysFor('right', BASE_RIGHT).some((k) => this.held.has(k))
    );
  }

  get up(): boolean {
    const pad = this.activePad();
    const padUp = Boolean(pad && ((pad.axes[1] ?? 0) < -(this.deadzone + 0.05) || pad.buttons[12]?.pressed));
    return padUp || this.held.has('ArrowUp') || this.held.has('KeyW');
  }

  get down(): boolean {
    const pad = this.activePad();
    const padDown = Boolean(pad && ((pad.axes[1] ?? 0) > this.deadzone + 0.05 || pad.buttons[13]?.pressed));
    return padDown || this.keysFor('down', BASE_DOWN).some((k) => this.held.has(k));
  }

  get jumpHeld(): boolean {
    const pad = this.activePad();
    const padJump = Boolean(pad?.buttons[0]?.pressed);
    return (
      this.touch.jump || padJump || this.keysFor('jump', BASE_JUMP).some((k) => this.held.has(k))
    );
  }

  consumeJump(): boolean {
    this.pollGamepadTriggers();
    if (!this.jumpQueued) return false;
    this.jumpQueued = false;
    return true;
  }

  consumeDash(): boolean {
    this.pollGamepadTriggers();
    if (!this.dashQueued) return false;
    this.dashQueued = false;
    return true;
  }

  consumePrimary(): boolean {
    this.pollGamepadTriggers();
    if (!this.primaryQueued) return false;
    this.primaryQueued = false;
    return true;
  }

  consumeSecondary(): boolean {
    this.pollGamepadTriggers();
    if (!this.secondaryQueued) return false;
    this.secondaryQueued = false;
    return true;
  }

  consumeStrike(): boolean {
    this.pollGamepadTriggers();
    if (!this.strikeQueued) return false;
    this.strikeQueued = false;
    return true;
  }

  consumeAssist(): 1 | 2 | 3 | null {
    const v = this.assistQueued;
    this.assistQueued = null;
    return v;
  }

  setTouch(action: TouchAction, down: boolean): void {
    this.touch[action] = down;
    if (action === 'jump' && down) this.jumpQueued = true;
    if (action === 'dash' && down) this.dashQueued = true;
    if (action === 'primary' && down) this.primaryQueued = true;
    if (action === 'strike' && down) this.strikeQueued = true;
  }

  /** Flush transient input buffers on respawn/scene transitions (§10.3). */
  clearTransient(): void {
    this.jumpQueued = false;
    this.dashQueued = false;
    this.primaryQueued = false;
    this.secondaryQueued = false;
    this.strikeQueued = false;
    this.assistQueued = null;
  }

  destroy(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}

export const input = new InputManager();
