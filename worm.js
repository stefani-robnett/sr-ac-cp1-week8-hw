// a small worm that wiggles along the tank floor.
// hungry fish (isEating) hunt it down and eat it. Worms get hungry too, and
// then crawl up to the sediment piled on top of the floor and eat it.
class Worm {
  constructor(x, y) {
    this.position = createVector(x, y); // where the head is; y is the middle of the wiggle
    this.dir = random([-1, 1]);         // 1 = crawling right, -1 = crawling left
    this.crawlSpeed = 0.3;              // px per frame along the floor

    this.numSegments = 12;   // number of body segments
    this.spacing = 2;        // horizontal distance between segments
    this.wiggleSpeed = 0.08; // how fast the worm wiggles
    this.amplitude = 4;      // height of the wiggle wave
    this.frequency = 0.3;    // tightness of the curves
    this.phase = random(TWO_PI); // so the worms don't all wiggle in sync

    // hunger works like the fish: every now and then a worm randomly gets hungry
    // and goes looking for sediment. It stops when it eats some or gives up.
    this.isEating = false;
    this.eatingUntil = 0;        // the time (ms) this worm gives up looking
    this.hungerChance = 0.001;   // chance per frame that a full worm gets hungry
    this.smellRadius = 120;      // how far away a hungry worm notices settled sediment
    this.climbSpeed = 0.2;       // px per frame the worm moves up or down
    this.homeY = y;              // the depth it drifts back to when it isn't hungry

    this.eaten = false;
    this.eatenAt = 0;        // time (ms) it was bitten; it stays red for dieTime before disappearing
    this.dieTime = 500;
    this.segments = [];      // the current {x, y, thickness} of every segment, head first
    this.computeSegments();
  }

  // how long the worm's body is from head to tail
  bodyLength() {
    return (this.numSegments - 1) * this.spacing;
  }

  // the body trails behind the head, so when the worm turns around the head
  // moves to where the tail was and the body stays put
  turnAround() {
    this.position.x -= this.dir * this.bodyLength();
    this.dir *= -1;
  }

  // bitten by a fish or a mantis shrimp: it turns red and stops moving
  getEaten() {
    if (this.eaten) return;
    this.eaten = true;
    this.eatenAt = millis();
  }

  // eaten and red long enough: remove it
  isGone() {
    return this.eaten && millis() - this.eatenAt > this.dieTime;
  }

  update() {
    if (this.eaten) return; // frozen while it turns red

    // wormSpeed is the speed slider; wormPace slows worms down when there's
    // lots of snow and not many fish (see updateEcosystem() in sketch.js)
    this.position.x += this.dir * this.crawlSpeed * wormSpeed * wormPace;

    // turn around at the tank walls
    let left = borderSize + 4;
    let right = width - borderSize - 4;
    if ((this.dir === 1 && this.position.x > right) || (this.dir === -1 && this.position.x < left)) {
      this.turnAround();
    }

    this.computeSegments();
  }

  // randomly switch isEating on, and back off once the worm has looked too long
  updateHunger() {
    if (!this.isEating && random() < this.hungerChance) {
      this.isEating = true;
      this.eatingUntil = millis() + random(8000, 15000);
    } else if (this.isEating && millis() > this.eatingUntil) {
      this.isEating = false;
    }
  }

  // how high and low the worm's head is allowed to go: from just above the
  // floor's top edge (where the sediment piles up) down to the bottom of the floor
  yRange() {
    let floorTop = height - borderSize - floorHeight;
    let floorBottom = height - borderSize;
    return { top: floorTop - 6, bottom: floorBottom - this.amplitude - 4 };
  }

  // move up or down toward a target y, at most climbSpeed per frame
  climbToward(targetY) {
    let r = this.yRange();
    let climb = this.climbSpeed * wormSpeed * wormPace;
    let step = constrain(targetY - this.position.y, -climb, climb);
    this.position.y = constrain(this.position.y + step, r.top, r.bottom);
  }

  // foodPoints: quadtree Points near the head whose userData is a landed Sediment.
  // the hungry worm turns toward the nearest speck, climbs up or down to reach it,
  // and eats it when its head gets there. With no food in range, it climbs
  // toward the top of the floor, where the sediment piles up.
  forage(foodPoints) {
    if (foodPoints.length === 0) {
      this.climbToward(this.yRange().top);
      return;
    }

    let nearest = foodPoints[0];
    let nearestDist = Infinity;
    for (let p of foodPoints) {
      let d = dist(this.position.x, this.position.y, p.x, p.y);
      if (d < nearestDist) {
        nearest = p;
        nearestDist = d;
      }
    }

    // close enough: eat it, and the worm is full
    if (nearestDist < 4) {
      nearest.userData.eaten = true;
      this.isEating = false;
      return;
    }

    // food is behind the tail: turn around (if it's beside the body, keep going
    // so the worm doesn't flip back and forth)
    let tailX = this.position.x - this.dir * this.bodyLength();
    if ((nearest.x - tailX) * this.dir < 0) {
      this.turnAround();
    }

    this.climbToward(nearest.y);
  }

  // a full worm slowly drifts back down to its usual depth
  rest() {
    this.climbToward(this.homeY);
  }

  computeSegments() {
    this.segments = [];
    for (let i = 0; i < this.numSegments; i++) {
      // segment 0 is the head, the rest trail behind it
      let x = this.position.x - this.dir * i * this.spacing;

      // offset the sine wave by segment index to make a traveling wave
      let angle = frameCount * this.wiggleSpeed + this.phase + i * this.frequency;
      let y = this.position.y + sin(angle) * this.amplitude;

      // taper the head and tail for an organic look
      let thickness = map(sin(map(i, 0, this.numSegments - 1, 0, PI)), 0, 1, 1.5, 3.5);

      this.segments.push({ x: x, y: y, thickness: thickness });
    }
  }

  // put every segment into the quadtree so fish can find any part of the worm
  insertInto(tree) {
    if (this.eaten) return; // already bitten: nobody else can eat it
    for (let s of this.segments) {
      tree.insert(new Point(s.x, s.y, this));
    }
  }

  display() {
    noStroke();
    if (this.eaten) {
      fill(255, 0, 0); // red once it's been bitten
    } else if (this.isEating) {
      fill("#EDBDF5"); // lighter purple while looking for food
    } else {
      fill("#D77CE7");
    }
    for (let s of this.segments) {
      circle(s.x, s.y, s.thickness);
    }

    // eyes on the head
    let head = this.segments[0];
    fill(30);
    circle(head.x + this.dir * 0.75, head.y - 0.75, 1);
    circle(head.x + this.dir * 0.75, head.y + 0.75, 1);
  }
}
