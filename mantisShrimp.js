// a mantis shrimp: a tiny rainbow-shining hunter about the size of a worm.
// - when it's full, it swims to the nearest seaweed clump and hides there.
//   while hidden it stays out of the quadtree, so fish can't find it.
// - every now and then it gets hungry, leaves the seaweed, and hunts worms and fish.
// - fish can eat it too, but whenever a fish and a mantis shrimp meet they FIGHT.
//   the fight lasts fightTime ms with both of them blinking red, then the winner
//   eats the loser. A losing shrimp turns red for dieTime ms before it disappears.
class MantisShrimp {
  constructor(x, y) {
    this.position = createVector(x, y);
    this.velocity = p5.Vector.random2D();
    this.acceleration = createVector(0, 0);
    this.maxSpeed = 1.3;   // a bit faster than a calm fish, so it can catch one
    this.maxForce = 0.08;
    this.length = 22;      // about the size of a worm
    this.thickness = 5;

    // hunger works like the fish and worms
    this.isEating = false;
    this.eatingUntil = 0;
    this.hungerChance = 0.002;  // chance per frame that a full shrimp gets hungry
    this.smellRadius = 130;     // how far away a hungry shrimp can find prey

    this.winChance = 0.5;  // chance it wins a fight against a fish
    this.lastPunch = -10000; // time (ms) of its last punch, for the punch flash
    this.fightingWith = null; // the fish it's fighting right now, if any
    this.fightStart = 0;      // time (ms) the fight started
    this.fightTime = 1000;    // how long (ms) a fight lasts
    this.dyingAt = null;      // time (ms) it lost a fight
    this.dieTime = 800;       // how long (ms) it stays red before disappearing

    // every wormsToBreed worms it eats, it adds a new mantis shrimp
    // (sketch.js checks readyToBreed() after the shrimp have moved)
    this.wormsEaten = 0;
    this.wormsToBreed = 2;

    this.hidden = false;   // inside a seaweed clump right now?
    this.hideSpot = null;  // where in the seaweed it's heading to hide
    this.eaten = false;
    this.hueOffset = random(360); // so every shrimp's rainbow is at a different spot
  }

  // the aggression slider: 0 = timid, 0.5 = normal, 1 = very aggressive.
  // more aggressive shrimp get hungry more often, notice prey from farther away,
  // and swim faster. At 0.5 these are the normal values (0.002, 130, 1.3)
  setAggression(a) {
    let k = (a - 0.5) * 2; // -1 to 1
    this.hungerChance = 0.002 * pow(5, k);  // 0.0004 to 0.01
    this.smellRadius = 130 * pow(2, k);     // 65 to 260 px
    this.maxSpeed = 1.3 * pow(1.5, k);      // about 0.87 to 1.95
  }

  // randomly switch isEating on, and back off once it has hunted too long
  updateHunger() {
    if (!this.isEating && random() < this.hungerChance) {
      this.isEating = true;
      this.eatingUntil = millis() + random(10000, 20000);
      this.hideSpot = null; // leave the seaweed to hunt
    } else if (this.isEating && millis() > this.eatingUntil) {
      this.isEating = false;
    }
  }

  // is it inside any seaweed clump right now?
  updateHidden(seaweeds) {
    this.hidden = seaweeds.some(weed => weed.hides(this.position.x, this.position.y));
  }

  // has eaten enough worms to add a new shrimp
  readyToBreed() {
    return this.wormsEaten >= this.wormsToBreed && !this.isBusy();
  }

  // a new shrimp right next to this one; starts counting worms again
  breed() {
    this.wormsEaten -= this.wormsToBreed;
    return new MantisShrimp(this.position.x + random(-6, 6), this.position.y + random(-6, 6));
  }

  // busy = fighting or dying: it can't move, hunt, or be found
  isBusy() {
    return this.fightingWith !== null || this.dyingAt !== null;
  }

  // lost a fight and has been red long enough: remove it
  isGone() {
    return this.dyingAt !== null && millis() - this.dyingAt > this.dieTime;
  }

  // hidden (or busy) shrimp stay out of the quadtree, so fish can't find them
  insertInto(tree) {
    if (!this.hidden && !this.isBusy()) {
      tree.insert(new Point(this.position.x, this.position.y, this));
    }
  }

  // steer toward a point, slowing down as it arrives
  seek(target, slowDown) {
    let desired = p5.Vector.sub(target, this.position);
    let d = desired.mag();
    let speed = this.maxSpeed;
    if (slowDown && d < 40) speed = map(d, 0, 40, 0, this.maxSpeed);
    desired.setMag(speed);
    let steering = p5.Vector.sub(desired, this.velocity);
    steering.limit(this.maxForce);
    this.acceleration.add(steering);
  }

  // preyPoints: quadtree Points (within smellRadius) whose userData is a Worm or a Fish.
  // goes after the nearest one; a worm gets eaten on contact, a fish gets a fight
  hunt(preyPoints) {
    if (preyPoints.length === 0) {
      // nothing nearby: wander slowly near the bottom of the tank
      let wander = p5.Vector.random2D().mult(this.maxForce * 0.5);
      wander.y += this.maxForce * 0.1;
      this.acceleration.add(wander);
      return;
    }

    let nearest = preyPoints[0];
    let nearestDist = Infinity;
    for (let p of preyPoints) {
      let d = dist(this.position.x, this.position.y, p.x, p.y);
      if (d < nearestDist) {
        nearest = p;
        nearestDist = d;
      }
    }

    if (nearestDist < this.length / 2 + 3) {
      let prey = nearest.userData;
      if (prey instanceof Worm) {
        prey.getEaten();
        this.wormsEaten++;
        this.isEating = false;
      } else {
        this.fight(prey);
      }
      return;
    }

    this.seek(createVector(nearest.x, nearest.y), false);
  }

  // full: go to the nearest seaweed clump and hide
  hide(seaweeds) {
    if (seaweeds.length === 0) return;
    if (this.hideSpot === null) {
      let closest = seaweeds[0];
      for (let weed of seaweeds) {
        if (abs(weed.x - this.position.x) < abs(closest.x - this.position.x)) closest = weed;
      }
      this.hideSpot = closest.randomHidingSpot();
    }
    this.seek(this.hideSpot, true);
  }

  // start a fight with a fish (either one can start it). Both freeze and blink
  // red until updateFight() decides the winner.
  fight(fish) {
    if (this.isBusy() || fish.isBusy()) return;
    this.fightingWith = fish;
    fish.fightingWith = this;
    this.fightStart = millis();
  }

  // called every frame while fighting: the shrimp keeps punching, and once
  // the fight has lasted fightTime the winner eats the loser
  updateFight() {
    let fish = this.fightingWith;
    if (frameCount % 10 === 0) this.lastPunch = millis(); // punch, punch, punch
    if (millis() - this.fightStart < this.fightTime) return;

    this.fightingWith = null;
    fish.fightingWith = null;
    if (random() < this.winChance) {
      fish.die();              // the shrimp's punch wins: it eats the fish
      this.isEating = false;
    } else {
      this.dyingAt = millis(); // the fish wins: the shrimp turns red, then it's eaten
      this.eaten = true;
      fish.isEating = false;
    }
  }

  update() {
    this.velocity.add(this.acceleration);
    this.velocity.limit(this.maxSpeed);
    this.position.add(this.velocity);
    this.acceleration.mult(0);

    // stay inside the tank (it can go down onto the floor where the worms are)
    let left = borderSize + this.length / 2;
    let right = width - borderSize - this.length / 2;
    let top = borderSize + this.length / 2;
    let bottom = height - borderSize - 6;
    if (this.position.x < left || this.position.x > right) this.velocity.x *= -1;
    if (this.position.y < top || this.position.y > bottom) this.velocity.y *= -1;
    this.position.x = constrain(this.position.x, left, right);
    this.position.y = constrain(this.position.y, top, bottom);
  }

  display() {
    push();
    translate(this.position.x, this.position.y);
    let heading = this.velocity.heading();
    rotate(heading);
    // keep its back arched upward whichever way it swims
    if (abs(heading) > HALF_PI) scale(1, -1);

    // hiding in the seaweed: draw it faint
    drawingContext.globalAlpha = this.hidden && !this.isBusy() ? 0.35 : 1;

    // red while dying, and blinking red while fighting
    let dying = this.dyingAt !== null;
    let blinkRed = this.fightingWith !== null && floor(millis() / 100) % 2 === 0;
    let red = dying || blinkRed;

    // the rainbow shine: every segment gets its own hue, and the hues keep
    // sliding along the body over time. The glow is the same color.
    let punching = millis() - this.lastPunch < 300;
    let numSegments = 8;
    noStroke();
    for (let i = numSegments - 1; i >= 0; i--) {
      let t = i / (numSegments - 1);        // 0 at the head, 1 at the tail
      let x = this.length / 2 - t * this.length;
      let y = -sin(t * PI) * 3;              // arched back
      let d = lerp(this.thickness, this.thickness * 0.5, t);
      let hue = (frameCount * 4 + this.hueOffset + i * 45) % 360;
      let c = red ? "rgb(255, 0, 0)" : "hsl(" + hue + ", 100%, 60%)";

      drawingContext.shadowBlur = punching ? 18 : 8;
      drawingContext.shadowColor = punching ? "white" : c;
      fill(c);
      circle(x, y, d);
    }

    // little tail fan
    let tailHue = (frameCount * 4 + this.hueOffset + numSegments * 45) % 360;
    fill(red ? "rgb(255, 0, 0)" : "hsl(" + tailHue + ", 100%, 60%)");
    triangle(-this.length / 2, 0, -this.length / 2 - 4, -2.5, -this.length / 2 - 4, 2.5);

    // raptorial claws (the punching arms), folded in front of the head
    let clawHue = (frameCount * 4 + this.hueOffset) % 360;
    stroke(red ? "rgb(255, 0, 0)" : "hsl(" + clawHue + ", 100%, 70%)");
    strokeWeight(1);
    let reach = punching ? 6 : 3; // the claws shoot out when it punches
    line(this.length / 2, 1, this.length / 2 + reach, 2);
    noStroke();

    drawingContext.shadowBlur = 0;
    drawingContext.globalAlpha = 1;
    pop();
  }
}
