

class Fish {
    constructor(x,y){
        this.position = createVector(x,y);
        this.velocity = p5.Vector.random2D();
        this.velocity.mult(random(-8,8));
        this.acceleration = createVector(0, 0);
        this.maxSpeed = 1;
        this.maxForce = 0.2;
        this.size = 14; // 30% smaller than the original 20
        this.caughtAt = null; // the time (in ms) the cursor dot touched this fish

        // panic goes from 0 (calm) to 1 (terrified). It jumps up when the
        // cursor gets close, then slowly fades back to 0.
        this.panic = 0;
        this.panicSpeed = 5;    // at full panic, top speed is this many times normal
        this.panicFade = 0.97;  // each frame panic is multiplied by this (closer to 1 = slower calm-down)

        // hunger: every now and then a fish randomly gets hungry and goes
        // looking for a worm. It stops when it eats one or gives up.
        this.isEating = false;
        this.eatingUntil = 0;         // the time (ms) this fish gives up hunting
        this.hungerChance = 0.0005;   // chance per frame that a calm fish gets hungry
        this.smellRadius = 150;       // how far away a hungry fish can find a worm

        // stupid fish fall for the lantern fish every time (set each frame from
        // stupidCount in sketch.js)
        this.isStupid = false;

        // the mantis shrimp this fish is fighting right now, if any
        this.fightingWith = null;

        // every wormsToBreed worms a fish eats, it adds a new fish to the tank
        // (sketch.js checks readyToBreed() after the fish have moved)
        this.wormsEaten = 0;
        this.wormsToBreed = 3;
    }

    // randomly switch isEating on, and back off once the fish has hunted too long
    updateHunger(){
        if (!this.isEating && random() < this.hungerChance){
            this.isEating = true;
            this.eatingUntil = millis() + random(16000, 30000); // hungry for 16–30 seconds
        } else if (this.isEating && millis() > this.eatingUntil){
            this.isEating = false;
        }
    }

    // foodPoints: quadtree Points (within smellRadius) whose userData is food:
    // a Worm, a Sediment speck, or a MantisShrimp that isn't hiding. Swims to the nearest one and eats it
    // when it gets there. With no food in range, the fish dives toward the floor.
    hunt(foodPoints){
        if (foodPoints.length === 0){
            let dive = createVector(0, this.maxForce * 0.5);
            this.acceleration.add(dive);
            return;
        }

        // find the closest bit of food (a worm segment or a sediment speck)
        let nearest = foodPoints[0];
        let nearestDist = Infinity;
        for (let p of foodPoints){
            let d = dist(this.position.x, this.position.y, p.x, p.y);
            if (d < nearestDist){
                nearest = p;
                nearestDist = d;
            }
        }

        // close enough to bite: the food is eaten and the fish is full.
        // a mantis shrimp fights back instead (the winner eats the loser)
        if (nearestDist < this.size / 2 + 3){
            if (nearest.userData instanceof MantisShrimp){
                nearest.userData.fight(this);
            } else {
                if (nearest.userData instanceof Worm) this.wormsEaten++;
                nearest.userData.getEaten();
                this.isEating = false;
            }
            return;
        }

        // otherwise steer toward it
        let steering = p5.Vector.sub(createVector(nearest.x, nearest.y), this.position);
        steering.setMag(this.currentMaxSpeed());
        steering.sub(this.velocity);
        steering.limit(this.maxForce * 2);
        this.acceleration.add(steering);
    }

    // the speed limit right now: normal when calm, faster when panicking
    currentMaxSpeed(){
        return this.maxSpeed * lerp(1, this.panicSpeed, this.panic);
    }

    // has the cursor dot touched this fish yet?
    isCaught(){
        return this.caughtAt !== null;
    }

    // check if this fish is touching a dot at (x, y) with diameter dotSize
    checkCaught(x, y, dotSize){
        if (this.isCaught()) return;
        let distance = dist(this.position.x, this.position.y, x, y);
        // they touch when the distance is less than the two radiuses added together
        if (distance < dotSize/2 + this.size/2){
            this.caughtAt = millis();
        }
    }

    // has eaten enough worms to add a new fish
    readyToBreed(){
        return this.wormsEaten >= this.wormsToBreed && !this.isBusy();
    }

    // a new fish right next to this one; starts counting worms again
    breed(){
        this.wormsEaten -= this.wormsToBreed;
        return new Fish(this.position.x + random(-8, 8), this.position.y + random(-8, 8));
    }

    // lost a fight to a mantis shrimp: turns red and freezes, just like being
    // caught by the lantern fish, then disappears
    die(){
        if (!this.isCaught()) this.caughtAt = millis();
    }

    // busy = fighting, caught or dying: it can't move, hunt, or be found
    isBusy(){
        return this.fightingWith !== null || this.isCaught();
    }

    // caught (by the cursor or a mantis shrimp) more than 1 second ago, so it should disappear
    isGone(){
        return this.isCaught() && millis() - this.caughtAt > 1000;
    }

    // keep the fish inside the tank: if it reaches a wall, push it back
    // inside and flip its velocity so it bounces off
    edges(){
        let left = borderSize + this.size/2;
        let right = width - borderSize - this.size/2;
        let top = borderSize + this.size/2;
        let bottom = height - borderSize - this.size/2;

        if (this.position.x < left) {
            this.position.x = left;
            this.velocity.x = abs(this.velocity.x);   // now moving right
        } else if (this.position.x > right) {
            this.position.x = right;
            this.velocity.x = -abs(this.velocity.x);  // now moving left
        }

        if (this.position.y < top) {
            this.position.y = top;
            this.velocity.y = abs(this.velocity.y);   // now moving down
        } else if (this.position.y > bottom) {
            this.position.y = bottom;
            this.velocity.y = -abs(this.velocity.y);  // now moving up
        }
    }

    alignment(fishes){
        let steering = createVector();
        let total = 0; 
        for (let i=0; i<fishes.length; i++){
            let distance = dist(this.position.x, this.position.y, fishes[i].position.x, fishes[i].position.y)
            if(fishes[i] != this && distance < perceptionRadius){
                steering.add(fishes[i].velocity);
            total += 1;
            }
        }
        if (total>0){
            steering.div(total);
            steering.setMag(this.maxSpeed);
            steering.sub(this.velocity);
            steering.limit(this.maxForce);
        }

        return steering;
    }

    cohesion(fishes){
        let steering = createVector();
        let total =0;

        for (let i=0; i<fishes.length; i++){
            let distance = dist(this.position.x, this.position.y, fishes[i].position.x, fishes[i].position.y);

            if (fishes[i] != this && distance < perceptionRadius){
                steering.add(fishes[i].position);
                total += 1;
            }
            
        }

        if (total>0){
            steering.div(total);
            steering.sub(this.position);
            steering.setMag(this.maxSpeed);
            steering.sub(this.velocity);
            steering.limit(this.maxForce);
        }
        return steering;
    }

    separation (fishes){
        let steering = createVector();
        let total =0;

        for (let i=0; i<fishes.length; i++){
            let distance = dist(this.position.x, this.position.y, fishes[i].position.x, fishes[i].position.y);
            if (fishes[i] != this && distance< perceptionRadius){
                let neighborVector = p5.Vector.sub(this.position, fishes[i].position);
                neighborVector.div(distance);
                steering.add(neighborVector);
                total += 1;
            }
        }

        if (total>0){
            steering.div(total);
            steering.setMag(this.maxSpeed);
            steering.sub(this.velocity);
            steering.limit(this.maxForce);
        }
        return steering;
    }

    flock(fishes){
        let alignment = this.alignment(fishes);
        let cohesion = this.cohesion(fishes);
        let separation = this.separation(fishes);

        // the schooling slider: more = tighter, more lined-up schools
        alignment.mult(schooling);
        cohesion.mult(schooling);

        this.acceleration.add(alignment);
        this.acceleration.add(cohesion);
        this.acceleration.add(separation);
    }

    // a hungry fish mistakes the cursor for food: if it's within radius,
    // swim straight at it (which usually means getting caught)
    lure(target, radius){
        let distance = dist(this.position.x, this.position.y, target.x, target.y);
        if (distance >= radius) return;

        let steering = p5.Vector.sub(target, this.position); // points TOWARD the target
        steering.setMag(this.currentMaxSpeed());
        steering.sub(this.velocity);
        steering.limit(this.maxForce * 3); // stronger than flocking or hunting, so it wins
        this.acceleration.add(steering);
    }

    // steer away from a target point (like the cursor) when it's close
    flee(target, radius){
        let steering = createVector();
        let distance = dist(this.position.x, this.position.y, target.x, target.y);

        if (distance < radius){
            // closeness is 0 at the edge of the radius and 1 right at the cursor
            let closeness = 1 - distance / radius;
            // the closer the cursor, the more scared (never lowers panic that's already higher)
            this.panic = max(this.panic, closeness);

            steering = p5.Vector.sub(this.position, target); // points AWAY from the target
            steering.setMag(this.currentMaxSpeed());          // want to flee at panic speed
            steering.sub(this.velocity);
            // stronger push the closer the cursor is, so they accelerate harder
            steering.limit(this.maxForce * lerp(3, 10, closeness));
        }

        this.acceleration.add(steering);
    }

    update(){
        this.edges();
        this.position.add(this.velocity);
        this.velocity.add(this.acceleration);
        // speed limit rises with panic; as panic fades the limit shrinks
        // and the fish slows back down to its normal speed
        this.velocity.limit(this.currentMaxSpeed());
        this.acceleration.mult(0);

        // calm down a little every frame
        this.panic *= this.panicFade;
        if (this.panic < 0.01) this.panic = 0;
    }

    display(){
        noStroke();
        if (this.isCaught()){
            fill(255, 0, 0); // red once the cursor dot touches it (or a shrimp wins)
        } else if (this.fightingWith !== null){
            // blinking red while fighting a mantis shrimp
            if (floor(millis() / 100) % 2 === 0) fill(255, 0, 0);
            else fill("#0B0AA3");
        } else if (this.isEating){
            fill("#5352E0"); // lighter blue while hunting for a worm
        } else {
            fill("#0B0AA3");
        }
        // draw a simple fish facing the direction it's swimming:
        // an oval body with a triangle tail behind it
        let len = this.size;          // body length (nose to where the tail starts)
        let tall = this.size * 0.5;   // body height
        let tail = this.size * 0.45;  // how far the tail sticks out behind the body

        push();
        translate(this.position.x, this.position.y);
        rotate(this.velocity.heading()); // +x now points where the fish is heading

        // shift everything back a little so body + tail stay centered on the position
        translate(tail / 2, 0);

        // tail: point touches the back of the body, fans out behind it
        triangle(-len/2 + 2, 0,
                 -len/2 - tail, -tall/2,
                 -len/2 - tail,  tall/2);

        // body
        ellipse(0, 0, len, tall);
        pop();
    }

}