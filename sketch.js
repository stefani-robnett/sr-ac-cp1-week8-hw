let b;
let fishes = [];
let num = 60;

let quadtree;
let boundary;
let capacity =3;

// declare this in ONE file only (here), fish.js uses it too
let perceptionRadius = 30;

// how close the cursor dot has to be before full (not hungry) fishes run away
let repelRadius = 60;

// ---- settings the control panel (controls.js) changes ----
// marine snow: how many specks fall in from the top each second
let marineSnowPerSecond = 2;
// worms: crawl and climb speed (1 = normal)
let wormSpeed = 1;
// mantis shrimp: 0 = timid, 0.5 = normal, 1 = very aggressive
let shrimpAggression = 0.5;
// some fish are "stupid": they always go for the lantern fish (the cursor),
// hungry or not, notice it from farther away, and never run from it
let stupidCount = 15;
// fish: how strongly they school together (1 = normal, 0 = not at all)
let schooling = 1;
// fish: top swimming speed (1 = normal)
let fishSpeed = 1;
// lantern fish (cursor): glow size and pull on fish (1 = normal), see setLanternGlow()
let lanternGlow = 1;

// how close the cursor has to be before a stupid fish / a hungry fish goes for it.
// both grow and shrink with the lantern fish's glow
let stupidLureRadius = 150;
let lanternLureRadius = 30;

// diameter of the cursor dot
let dotSize = 8;

// thickness of the tank wall around the edge of the canvas (fish.js uses it too)
let borderSize = 6;

// height of the tank floor at the bottom (worm.js uses it too)
let floorHeight = 80;

// worms crawl along the floor; a new one appears every wormSpawnTime ms
// whenever there are fewer than the snow can feed (see updateEcosystem())
let worms = [];
let wormSpawnTime = 3000;
let lastWormSpawn = 0;

// ---- the food chain (updateEcosystem() works these out every frame) ----
// more marine snow feeds more worms, and more worms feed more fish
let wormsPerSnow = 10;  // worms the floor can feed for each speck/sec of snowfall
let maxWormCap = 60;    // never more worms than this
let fishPerWorm = 3;    // fish the tank can feed for each worm
let maxFishCap = 150;   // never more fish than this
let fishSpawnTime = 2000; // a new fish swims in every this many ms while there's room
let lastFishSpawn = 0;
let wormTarget = 20;    // how many worms the snow can feed right now
let fishTarget = 60;    // how many fish the worms can feed right now
// how fast worms move right now (1 = normal):
// - lots of snow but not many fish: worms get fat and lazy and slow down (to 0.25)
// - more fish than calmFishCount: worms get nervous and speed up (to 2.5 at maxFishCap)
let wormPace = 1;
let calmFishCount = 60;   // up to this many fish, worms aren't bothered
let maxNervousPace = 2.5; // worm speed when the tank is packed with fish

// sediment ("marine snow") sinks slowly from the top and piles up on top of the floor.
// marineSnowPerSecond specks fall in each second (snowToSpawn keeps the fractions)
let sediment = [];
let startingSediment = 40;
let snowToSpawn = 0;

// seaweed clumps growing up from the floor (mantis shrimp hide in them)
let seaweeds = [];

// mantis shrimp; a new one appears every shrimpSpawnTime ms (hidden in the
// seaweed) whenever there are fewer than maxShrimp. Shrimp that eat 2 worms
// also add a new shrimp, up to maxShrimpCap
let shrimps = [];
let maxShrimp = 3;
let maxShrimpCap = 15;
let shrimpSpawnTime = 8000;
let lastShrimpSpawn = 0;

// fish counter (in controls.js): remembers the last count and when it last went down
let lastCount = 0;
let lastDropTime = -10000; // start long ago so the counter begins black
let flashTime = 500;       // how long (ms) the counter stays red after a drop

function setup(){
  let canvas = createCanvas(680, 800);

  // inside the blog iframe, p5 stops getting mouse updates once the cursor
  // leaves, so track entering/leaving directly or the dot gets stuck at the edge
  canvas.elt.addEventListener("mousemove", () => mouseInside = true);
  canvas.elt.addEventListener("mouseleave", () => mouseInside = false);

  boundary = new Rect(width/2, height/2, width/2, height/2);
  quadtree = new QuadTree(boundary, capacity);

  for (let i=0; i<num; i++){
    fishes.push(new Fish(random(width), random(height)))
  }

  b = new Fish(random(width), random(height));

  updateEcosystem();
  for (let i=0; i<wormTarget; i++){
    worms.push(newWorm());
  }

  Sediment.setupColors();

  // start with some sediment already falling so the tank isn't empty
  for (let i=0; i<startingSediment; i++){
    sediment.push(new Sediment(random(borderSize, width - borderSize), random(borderSize, height - borderSize - floorHeight)));
  }

  // a couple of seaweed clumps: (x position, number of strands)
  seaweeds.push(new Seaweed(width * 0.22, 6));
  seaweeds.push(new Seaweed(width * 0.46, 5));
  seaweeds.push(new Seaweed(width * 0.7, 8));

  for (let i=0; i<maxShrimp; i++){
    shrimps.push(newShrimp());
  }

  lastCount = fishes.length;

  setupControls();
}

// the food chain: snow feeds worms, worms feed fish.
// - wormTarget: how many worms the snowfall can feed
// - fishTarget: how many fish the worms can feed
// - wormPace: with lots of snow (well-fed worms) and fewer fish than the tank
//   can feed (nobody hunting them), worms get lazy and slow, so they're easy to catch.
//   With lots of fish around, worms get nervous and move faster
function updateEcosystem() {
  wormTarget = constrain(round(marineSnowPerSecond * wormsPerSnow), 2, maxWormCap);
  fishTarget = constrain(round(worms.length * fishPerWorm), 5, maxFishCap);

  let lotsOfSnow = constrain(marineSnowPerSecond / 5, 0, 1);         // 0 = no snow, 1 = 5+ specks/sec
  let fewFish = constrain(1 - fishes.length / fishTarget, 0, 1);     // 0 = tank is full of fish
  let lazy = 1 - 0.75 * lotsOfSnow * fewFish;                       // 0.25 to 1

  // 0 at calmFishCount fish or fewer, 1 at maxFishCap
  let crowded = constrain((fishes.length - calmFishCount) / (maxFishCap - calmFishCount), 0, 1);
  let nervous = lerp(1, maxNervousPace, crowded);                    // 1 to 2.5

  wormPace = lazy * nervous;
}

// a mantis shrimp hiding in a random seaweed clump
function newShrimp() {
  let spot = random(seaweeds).randomHidingSpot();
  return new MantisShrimp(spot.x, spot.y);
}

// a worm at a random spot on the tank floor
function newWorm() {
  let floorTop = height - borderSize - floorHeight;
  let floorBottom = height - borderSize;
  let x = random(borderSize + 40, width - borderSize - 40);
  let y = random(floorTop + 12, floorBottom - 12); // room for the wiggle so worms stay on the floor
  return new Worm(x, y);
}

function draw(){
  drawBackground();

  // seaweed goes right after the background so everything else swims in front of it
  for (let weed of seaweeds){
    weed.display();
  }

  // 0. remove fishes that were caught (by the cursor or a shrimp) more than 1 second ago
  fishes = fishes.filter(fish => !fish.isGone());

  // work out how many worms and fish the tank can feed right now
  updateEcosystem();

  // remove eaten worms (once they've turned red), and add new ones while the snow can feed more
  worms = worms.filter(worm => !worm.isGone());
  if (worms.length < wormTarget && millis() - lastWormSpawn > wormSpawnTime){
    worms.push(newWorm());
    lastWormSpawn = millis();
  }

  // add new fish (swimming in from the top) while the worms can feed more
  if (fishes.length < fishTarget && millis() - lastFishSpawn > fishSpawnTime){
    fishes.push(new Fish(random(borderSize + 20, width - borderSize - 20), borderSize + 20));
    lastFishSpawn = millis();
  }

  // remove mantis shrimp that lost a fight (once they've turned red), and add
  // a new one now and then to replace them
  shrimps = shrimps.filter(shrimp => !shrimp.isGone());
  if (shrimps.length < maxShrimp && millis() - lastShrimpSpawn > shrimpSpawnTime){
    shrimps.push(newShrimp());
    lastShrimpSpawn = millis();
  }

  // remove sediment that was eaten or has faded away, and drop in new specks at the top
  sediment = sediment.filter(speck => !speck.isGone());
  snowToSpawn += marineSnowPerSecond / 60; // the sketch runs at about 60 frames a second
  while (snowToSpawn >= 1){
    sediment.push(new Sediment(random(borderSize, width - borderSize), borderSize));
    snowToSpawn -= 1;
  }

  quadtree.clearQuadtree();

  // figure out how high the sediment is piled on the floor right now
  Sediment.updatePile(sediment);

  // 1. move the sediment and put every speck into the quadtree
  //    (drawn first so the worms and fishes show on top of it)
  for (let speck of sediment){
    speck.update();
    speck.insertInto(quadtree);
    speck.display();
  }

  // 1a. move the worms and put every worm segment into the quadtree
  for (let worm of worms){
    worm.update();
    worm.insertInto(quadtree);
    worm.display();
  }

  // hungry worms look around their head for settled sediment and crawl to it;
  // full worms drift back down to where they usually live
  for (let worm of worms){
    worm.updateHunger();
    if (worm.isEating){
      let smell = new Circle(worm.position.x, worm.position.y, worm.smellRadius);
      let foodPoints = quadtree.query(smell, []).filter(p => p.userData instanceof Sediment && p.userData.landed && !p.userData.eaten);
      if (!worm.eaten) worm.forage(foodPoints);
    } else if (!worm.eaten) {
      worm.rest();
    }
  }

  // 1b. put every fish that's still swimming into the quadtree
  //    (caught and fighting fishes are left out so the others don't flock to them)
  for (let i=0; i<fishes.length; i++){
    if (fishes[i].isBusy()) continue;
    let p = new Point(fishes[i].position.x, fishes[i].position.y, fishes[i]);
    quadtree.insert(p);
  }

  // 1c. mantis shrimp: ones that aren't hiding in seaweed go into the quadtree
  for (let shrimp of shrimps){
    shrimp.updateHidden(seaweeds);
    shrimp.insertInto(quadtree);
  }

  // hungry shrimp hunt worms and fish; full ones go hide in the seaweed
  for (let shrimp of shrimps){
    // dying (red) or fighting (blinking red): frozen in place
    if (shrimp.dyingAt !== null){
      shrimp.display();
      continue;
    }
    if (shrimp.fightingWith !== null){
      shrimp.updateFight();
      shrimp.display();
      continue;
    }

    shrimp.setAggression(shrimpAggression);
    shrimp.updateHunger();
    if (shrimp.isEating){
      let smell = new Circle(shrimp.position.x, shrimp.position.y, shrimp.smellRadius);
      let preyPoints = quadtree.query(smell, []).filter(p =>
        (p.userData instanceof Worm && !p.userData.eaten) ||
        (p.userData instanceof Fish && !p.userData.isBusy()));
      shrimp.hunt(preyPoints);
    } else {
      shrimp.hide(seaweeds);
    }
    shrimp.update();
    shrimp.display();
  }

  // shrimp that have eaten 2 worms each add a new shrimp (as long as there are
  // fewer than maxShrimpCap; if not, they wait and add it once there's room)
  let shrimpBabies = [];
  for (let shrimp of shrimps){
    if (shrimp.readyToBreed() && shrimps.length + shrimpBabies.length < maxShrimpCap){
      shrimpBabies.push(shrimp.breed());
    }
  }
  shrimps.push(...shrimpBabies);

  // 2. then each fish asks the quadtree for its neighbors
  for (let i=0; i<fishes.length; i++){
    // settings from the control panel: the first stupidCount fish are the stupid ones
    // (so if a stupid one dies, another fish takes its place), and everyone's top speed
    fishes[i].isStupid = i < stupidCount;
    fishes[i].maxSpeed = fishSpeed;

    // caught fishes freeze in place and stay red until they disappear;
    // fighting fishes freeze in place and blink red
    if (fishes[i].isBusy()) {
      fishes[i].display();
      continue;
    }

    let range = new Circle(fishes[i].position.x, fishes[i].position.y, perceptionRadius);
    let found = quadtree.query(range, []);

    // query gives back Points; the creature is stored in each Point's userData.
    // only other fish count as flockmates
    let neighbors = found.filter(p => p.userData instanceof Fish).map(p => p.userData);

    fishes[i].flock(neighbors);

    // hungry fish sniff out food (worms, sediment, or mantis shrimp that aren't
    // hiding) in a wider circle and go after it
    fishes[i].updateHunger();
    if (fishes[i].isEating) {
      let smell = new Circle(fishes[i].position.x, fishes[i].position.y, fishes[i].smellRadius);
      let foodPoints = quadtree.query(smell, []).filter(p =>
        (p.userData instanceof Worm || p.userData instanceof Sediment || p.userData instanceof MantisShrimp) &&
        !p.userData.eaten);
      fishes[i].hunt(foodPoints);
    }

    // the cursor (lantern fish): stupid fish always swim toward it from up to
    // stupidLureRadius away; other hungry fish are drawn to it from up to
    // lanternLureRadius away; full fish swim away from it within repelRadius.
    // (this has to happen before update(), because update() resets acceleration)
    if (mouseOnCanvas()) {
      let cursor = createVector(mouseX, mouseY);
      if (fishes[i].isStupid) {
        fishes[i].lure(cursor, stupidLureRadius);
      } else if (fishes[i].isEating) {
        fishes[i].lure(cursor, lanternLureRadius);
      } else {
        fishes[i].flee(cursor, repelRadius);
      }
    }

    fishes[i].update();

    // did it bump into the cursor dot after moving?
    if (mouseOnCanvas()) {
      fishes[i].checkCaught(mouseX, mouseY, dotSize);
    }

    fishes[i].display();
  }
  // fish that have eaten 3 worms each add a new fish (as long as the tank isn't
  // at maxFishCap; if it is, they wait and add it once there's room)
  let newborns = [];
  for (let fish of fishes){
    if (fish.readyToBreed() && fishes.length + newborns.length < maxFishCap){
      newborns.push(fish.breed());
    }
  }
  fishes.push(...newborns);

  quadtree.display();

  // the cursor dot
  if (mouseOnCanvas()) {
    drawCursorGlow();
    noStroke();
    fill(255); // white center
    ellipse(mouseX, mouseY, dotSize, dotSize);
  }

  // the tank wall, drawn last so it sits on top of everything
  drawBorder();
  updateControls();
}

// water gradient (#000045 at the top fading to #2B0001 at the bottom),
// plus a floor (floorHeight tall) that sits along the bottom of the tank
function drawBackground() {
  let gradient = drawingContext.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#000045"); // top
  gradient.addColorStop(1, "#2B0001"); // bottom
  drawingContext.fillStyle = gradient;
  drawingContext.fillRect(0, 0, width, height);

  // tank floor: spans the inside width of the tank, floorHeight tall
  noStroke();
  fill("#1C042F");
  rectMode(CORNER);
  rect(borderSize, height - borderSize - floorHeight, width - borderSize * 2, floorHeight);
}

// glow behind the cursor dot, in steps going outward from the white dot:
// yellow #FFEE00 at the dot's edge, then orange #FD8214 (40% transparent),
// then pink #FF00DD at the outer edge, faded out completely so the glow
// blends into the water instead of ending in a hard ring
let glowSpan = 16; // how far (px) the glow reaches past the edge of the dot

// the lantern fish's glow slider: a brighter, bigger glow lures fish from farther away
function setLanternGlow(g) {
  lanternGlow = g;
  glowSpan = 16 * g;
  stupidLureRadius = 150 * g;
  lanternLureRadius = 30 * g;
}

function drawCursorGlow() {
  let inner = dotSize / 2;
  let outer = inner + glowSpan;
  let glow = drawingContext.createRadialGradient(mouseX, mouseY, 0, mouseX, mouseY, outer);
  let edge = inner / outer;                                   // where the dot ends (0 to 1)
  glow.addColorStop(0, "rgba(255, 238, 0, 1)");              // #FFEE00 (hidden under the white dot)
  glow.addColorStop(edge, "rgba(255, 238, 0, 1)");           // #FFEE00, full strength at the dot's edge
  glow.addColorStop((edge + 1) / 2, "rgba(253, 130, 20, 0.6)"); // #FD8214, 40% transparent, halfway out
  glow.addColorStop(1, "rgba(255, 0, 221, 0)");              // #FF00DD, faded out at the outer edge
  drawingContext.fillStyle = glow;
  drawingContext.beginPath();
  drawingContext.arc(mouseX, mouseY, outer, 0, TWO_PI);
  drawingContext.fill();
}

// draws the wall around the inside edge of the canvas
function drawBorder() {
  noFill();
  stroke(30, 60, 70);
  strokeWeight(borderSize);
  // the stroke is centered on the line, so move it in by half its thickness
  rectMode(CORNER);
  rect(borderSize/2, borderSize/2, width - borderSize, height - borderSize);
  strokeWeight(1); // reset so the quadtree lines stay thin
}

// true only when the cursor is inside the canvas
let mouseInside = false;

function mouseOnCanvas() {
  return mouseInside && mouseX > 0 && mouseX < width && mouseY > 0 && mouseY < height;
}
