// a clump of seaweed rooted on the tank floor. Each strand grows straight up
// and sways side to side, swaying more toward the tip, like it's floating
// in the current. Nothing eats it and it isn't in the quadtree, but mantis
// shrimp can hide inside a clump, where fish can't find them.
class Seaweed {
  constructor(x, numStrands) {
    let floorTop = height - borderSize - floorHeight;
    this.x = x;
    this.floorTop = floorTop;

    this.strands = [];
    for (let i = 0; i < numStrands; i++) {
      this.strands.push({
        x: x + random(-18, 18),          // spread the strands out a little
        y: floorTop + random(2, 10),     // root just below the top of the floor
        length: random(120, 600),        // how tall the strand is
        phase: random(TWO_PI),           // so the strands don't sway in sync
      });
    }

    // how high the clump reaches (its tallest strand), for hiding
    this.tallest = max(this.strands.map(s => s.length));
    this.hideWidth = 24;     // how far from the clump's center still counts as inside it

    this.numPoints = 16;     // points along each strand (more = smoother)
    this.swaySpeed = 0.02;   // how fast it sways
    this.swayAmount = 18;    // how far the tip moves side to side (px)
    this.waveTightness = 0.25; // how wavy the strand is along its length
  }

  // is the point (x, y) inside this clump? (used for mantis shrimp hiding)
  hides(x, y) {
    return abs(x - this.x) < this.hideWidth &&
           y < this.floorTop + 10 &&
           y > this.floorTop - this.tallest * 0.8;
  }

  // a random spot low down inside the clump, for a shrimp to hide in
  randomHidingSpot() {
    return createVector(this.x + random(-10, 10), this.floorTop - random(10, 80));
  }

  display() {
    noFill();
    strokeCap(ROUND);
    // gradient up the strand (t is how far up: 0 = root, 1 = tip):
    //   root → dark red        #400200 → #5F0300   (t 0 to redStarts)
    //   dark red               #5F0300             (redStarts to brightStarts) most of the strand
    //   dark red → bright red  #5F0300 → #A70C07   (brightStarts to redEnds)
    //   bright red → green     #A70C07 → #D3FFAF   (redEnds to the tip)
    let rootColor = color("#400200");
    let darkRed = color("#5F0300");
    let brightRed = color("#A70C07");
    let tipColor = color("#D3FFAF");
    let redStarts = 0.2;
    let brightStarts = 0.65;
    let redEnds = 0.85;

    for (let s of this.strands) {
      let prevX = s.x;
      let prevY = s.y;

      for (let j = 1; j <= this.numPoints; j++) {
        let t = j / this.numPoints; // 0 at the root, 1 at the tip

        // the root stays still and the sway grows toward the tip
        let angle = frameCount * this.swaySpeed + s.phase + j * this.waveTightness;
        let x = s.x + sin(angle) * this.swayAmount * t;
        let y = s.y - t * s.length;

        // thick at the root, thin at the tip, and the color shifts up the strand
        if (t < redStarts) {
          stroke(lerpColor(rootColor, darkRed, t / redStarts));
        } else if (t < brightStarts) {
          stroke(darkRed);
        } else if (t < redEnds) {
          stroke(lerpColor(darkRed, brightRed, (t - brightStarts) / (redEnds - brightStarts)));
        } else {
          stroke(lerpColor(brightRed, tipColor, (t - redEnds) / (1 - redEnds)));
        }
        strokeWeight(lerp(5, 1.5, t));
        line(prevX, prevY, x, y);

        prevX = x;
        prevY = y;
      }
    }

    strokeWeight(1); // reset so the quadtree lines stay thin
  }
}
