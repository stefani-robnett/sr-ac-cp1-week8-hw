// a speck of "marine snow" that sinks very slowly from the top of the tank,
// drifting side to side, and piles up along the top edge of the floor.
// hungry fish eat it on the way down; hungry worms eat it once it has landed.
class Sediment {
  constructor(x, y) {
    this.position = createVector(x, y);
    this.size = 4;                       // diameter in px
    this.sinkSpeed = random(0.12, 0.25); // px per frame downward (very slow)
    this.driftAmount = 0.3;              // how far it can wander side to side each frame
    this.noiseOffset = random(1000);     // so every speck drifts differently

    this.landed = false;
    this.landedAt = 0;        // time (ms) it touched down
    this.lifeOnFloor = 60000; // settled specks fade away after this long (ms) if nothing eats them
    this.fadeTime = 3000;     // how long (ms) the fade takes at the end

    this.eaten = false;
  }

  update() {
    if (this.landed) return;

    // smooth side-to-side drift using Perlin noise
    let drift = (noise(this.noiseOffset + frameCount * 0.005) - 0.5) * 2 * this.driftAmount;
    this.position.x += drift;
    this.position.x = constrain(this.position.x, borderSize + this.size, width - borderSize - this.size);

    this.position.y += this.sinkSpeed;

    // land on top of whatever has already piled up in this column
    let col = Sediment.columnAt(this.position.x);
    if (this.position.y >= Sediment.restingY(col)) {
      // if a neighboring column is noticeably lower, roll into it instead,
      // so the pile spreads out like sand rather than growing thin towers
      let lowest = col;
      for (let n of [col - 1, col + 1]) {
        if (n >= 0 && n < Sediment.pile.length &&
            Sediment.pile[n] < Sediment.pile[lowest] - Sediment.layerStep) {
          lowest = n;
        }
      }
      if (lowest !== col) {
        this.position.x = Sediment.columnCenter(lowest);
        col = lowest;
      }

      this.position.y = Sediment.restingY(col);
      Sediment.pile[col] += Sediment.layerStep; // so specks landing this same frame stack on top
      this.landed = true;
      this.landedAt = millis();
    }
  }

  // ---- the pile on top of the floor ----
  // the floor is split into narrow columns. Sediment.pile[i] is how high (px)
  // the sediment is stacked above the floor's top edge in column i.

  static floorTop() {
    return height - borderSize - floorHeight;
  }

  static columnAt(x) {
    let col = floor((x - borderSize) / Sediment.columnWidth);
    return constrain(col, 0, Sediment.pile.length - 1);
  }

  static columnCenter(col) {
    return borderSize + (col + 0.5) * Sediment.columnWidth;
  }

  // the y a new speck's center comes to rest at in this column
  static restingY(col) {
    return Sediment.floorTop() - Sediment.speckRadius - Sediment.pile[col];
  }

  // rebuild the pile heights from the specks that are on the floor right now,
  // so the pile shrinks when specks are eaten or fade away. Call once per frame.
  static updatePile(specks) {
    let cols = ceil((width - borderSize * 2) / Sediment.columnWidth);
    Sediment.pile = new Array(cols).fill(0);
    for (let speck of specks) {
      if (!speck.landed || speck.isGone()) continue;
      let col = Sediment.columnAt(speck.position.x);
      let heightHere = Sediment.floorTop() - Sediment.speckRadius - speck.position.y + Sediment.layerStep;
      Sediment.pile[col] = max(Sediment.pile[col], heightHere);
    }
  }

  // eaten by a fish or a worm: it disappears right away
  getEaten() {
    this.eaten = true;
  }

  // landed long enough ago that it has completely faded out
  isGone() {
    return this.eaten || (this.landed && millis() - this.landedAt > this.lifeOnFloor);
  }

  insertInto(tree) {
    tree.insert(new Point(this.position.x, this.position.y, this));
  }

  display() {
    // fully visible until the last fadeTime ms on the floor, then fades out
    let alpha = 255;
    if (this.landed) {
      let timeLeft = this.lifeOnFloor - (millis() - this.landedAt);
      alpha = map(timeLeft, 0, this.fadeTime, 0, 255, true);
    }

    // the color shifts as it sinks: #00FFFE at the top of the tank,
    // #5F5FFE by the time it reaches the floor (and on the floor)
    let depth = map(this.position.y, borderSize, Sediment.floorTop(), 0, 1, true);
    let c = lerpColor(Sediment.topColor, Sediment.bottomColor, depth);
    c.setAlpha(alpha);

    noStroke();
    fill(c);
    circle(this.position.x, this.position.y, this.size);
  }
}

// shared pile settings
Sediment.columnWidth = 4;  // px wide per pile column
Sediment.speckRadius = 2;  // half of the 4px speck size
Sediment.layerStep = 2.5;  // how much each landed speck raises its column (less than 4 so specks overlap a bit)
Sediment.pile = [];
Sediment.topColor = null;    // set in setupColors(), since color() needs p5 to be running
Sediment.bottomColor = null;

// make the two snow colors once, instead of every speck every frame
Sediment.setupColors = function () {
  Sediment.topColor = color("#00FFFE");
  Sediment.bottomColor = color("#5F5FFE");
};
