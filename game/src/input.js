// Backstreet Derby — keyboard and mouse input.
// One job: remember what the player is holding, and hand out clean edges
// (justPressed) so the game never double-fires a pass or a shot.

export class Input {
  constructor(canvas) {
    this.down = new Set();
    this.pressed = new Set();   // keys pressed since the last frame was read
    this.mouseX = 0;
    this.mouseY = 0;
    this.mousePressed = false;  // a click since the last frame was read
    this.anyKey = false;        // any key at all, for "press a key" screens

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(event.code);
      this.down.add(event.code);
      this.anyKey = true;
    });
    window.addEventListener('keyup', (event) => {
      this.down.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.down.clear();
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
      this.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
    });
    canvas.addEventListener('mousedown', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
      this.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
      this.mousePressed = true;
      this.anyKey = true;
    });
  }

  isDown(...codes) {
    return codes.some((code) => this.down.has(code));
  }

  justPressed(...codes) {
    return codes.some((code) => this.pressed.has(code));
  }

  justClicked() {
    return this.mousePressed;
  }

  /** Call once per frame, after the game has read the edges. */
  endFrame() {
    this.pressed.clear();
    this.mousePressed = false;
    this.anyKey = false;
  }

  /** The direction the player is steering, from WASD or the arrow keys. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.isDown('KeyA', 'ArrowLeft')) x -= 1;
    if (this.isDown('KeyD', 'ArrowRight')) x += 1;
    if (this.isDown('KeyW', 'ArrowUp')) y -= 1;
    if (this.isDown('KeyS', 'ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  sprinting() {
    return this.isDown('ShiftLeft', 'ShiftRight');
  }
}
