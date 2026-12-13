let b;
let fishes = [];
let num = 60;

let quadtree;
let boundary;
let capacity =3;

// declare this in ONE file only (here), fish.js uses it too.
// also how close the cursor has to be before a hungry fish goes for it
let perceptionRadius = 30;

// how close the cursor dot has to be before full (not hungry) fishes run away
let repelRadius = 60;

// some fish are "stupid": they always go for the lantern fish (the cursor),
// hungry or not, notice it from farther away, and never run from it
let stupidFraction = 0.25;   // share of fish that are stupid (0.25 = 1 in 4)
let stupidLureRadius = 150;  // how close the cursor has to be before a stupid fish goes for it

// diameter of the cursor dot
let dotSize = 8;

// thickness of the tank wall around the edge of the canvas (fish.js uses it too)
let borderSize = 6;

// height of the tank floor at the bottom (worm.js uses it too)
let floorHeight = 80;

// worms crawl along the floor; a new one appears every wormSpawnTime ms
// whenever there are fewer than maxWorms
let worms = [];
let maxWorms = 20;
let wormSpawnTime = 3000;
let lastWormSpawn = 0;

// sediment ("marine snow") sinks slowly from the top and piles up on top of the floor.
// a new speck appears every sedimentSpawnFrames frames
let sediment = [];
let startingSediment = 40;
let sedimentSpawnFrames = 30;

// fish counter: remembers the last count and when it last went down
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

  for (let i=0; i<maxWorms; i++){
    worms.push(newWorm());
  }

  // start with some sediment already falling so the tank isn't empty
  for (let i=0; i<startingSediment; i++){
    sediment.push(new Sediment(random(borderSize, width - borderSize), random(borderSize, height - borderSize - floorHeight)));
  }

  lastCount = fishes.length;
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

  // 0. remove fishes that were caught more than 1 second ago
  fishes = fishes.filter(fish => !fish.isGone());

  // remove eaten worms, and add a new one now and then to replace them
  worms = worms.filter(worm => !worm.eaten);
  if (worms.length < maxWorms && millis() - lastWormSpawn > wormSpawnTime){
    worms.push(newWorm());
    lastWormSpawn = millis();
  }

  // remove sediment that was eaten or has faded away, and drop in new specks at the top
  sediment = sediment.filter(speck => !speck.isGone());
  if (frameCount % sedimentSpawnFrames === 0){
    sediment.push(new Sediment(random(borderSize, width - borderSize), borderSize));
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
      worm.forage(foodPoints);
    } else {
      worm.rest();
    }
  }

  // 1b. put every fish that's still swimming into the quadtree
  //    (caught fishes are left out so the others don't flock to them)
  for (let i=0; i<fishes.length; i++){
    if (fishes[i].isCaught()) continue;
    let p = new Point(fishes[i].position.x, fishes[i].position.y, fishes[i]);
    quadtree.insert(p);
  }

  // 2. then each fish asks the quadtree for its neighbors
  for (let i=0; i<fishes.length; i++){
    // caught fishes freeze in place and stay red until they disappear
    if (fishes[i].isCaught()) {
      fishes[i].display();
      continue;
    }

    let range = new Circle(fishes[i].position.x, fishes[i].position.y, perceptionRadius);
    let found = quadtree.query(range, []);

    // query gives back Points; the creature is stored in each Point's userData.
    // only other fish count as flockmates
    let neighbors = found.filter(p => p.userData instanceof Fish).map(p => p.userData);

    fishes[i].flock(neighbors);

    // hungry fish sniff out food (worms or sediment) in a wider circle and go after it
    fishes[i].updateHunger();
    if (fishes[i].isEating) {
      let smell = new Circle(fishes[i].position.x, fishes[i].position.y, fishes[i].smellRadius);
      let foodPoints = quadtree.query(smell, []).filter(p =>
        (p.userData instanceof Worm || p.userData instanceof Sediment) && !p.userData.eaten);
      fishes[i].hunt(foodPoints);
    }

    // the cursor (lantern fish): stupid fish always swim toward it from up to
    // stupidLureRadius away; other hungry fish are drawn to it once it's inside
    // their perception radius; full fish swim away from it within repelRadius.
    // (this has to happen before update(), because update() resets acceleration)
    if (mouseOnCanvas()) {
      let cursor = createVector(mouseX, mouseY);
      if (fishes[i].isStupid) {
        fishes[i].lure(cursor, stupidLureRadius);
      } else if (fishes[i].isEating) {
        fishes[i].lure(cursor, perceptionRadius);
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
  quadtree.display();

  // the cursor dot
  if (mouseOnCanvas()) {
    drawCursorGlow();
    noStroke();
    fill("#FFEF9D");
    ellipse(mouseX, mouseY, dotSize, dotSize);
  }

  // the tank wall, drawn last so it sits on top of everything
  drawBorder();
  drawOtherCounts();
  drawFishCount();
}

// shows how many fishes are left in the upper right corner,
// flashing red for a moment whenever the number goes down
function drawFishCount() {
  let count = fishes.length;

  if (count < lastCount) {
    lastDropTime = millis();
  }
  lastCount = count;

  if (millis() - lastDropTime < flashTime) {
    fill(255, 0, 0);
  } else {
    fill("#5E8EFF");
  }

  noStroke();
  textSize(16);
  textAlign(RIGHT, TOP);
  // third line, under the sediment and worm counters
  text("Fish: " + count, width - borderSize - 8, borderSize + 8 + counterLineHeight * 2);
}

// sediment and worm counters (above the fish counter) and the lantern fish
// counter (below it), each in the same color as what it's counting
let counterLineHeight = 20;

function drawOtherCounts() {
  noStroke();
  textSize(16);
  textAlign(RIGHT, TOP);
  let x = width - borderSize - 8;
  let y = borderSize + 8;

  fill("#AB74C7"); // sediment color
  text("Sediment: " + sediment.length, x, y);

  fill(235, 130, 140); // worm color
  text("Worms: " + worms.length, x, y + counterLineHeight);

  // the cursor is the lantern fish: 1 while it's inside the tank, 0 otherwise.
  // fourth line, under the fish counter
  fill("#FFEF9D"); // cursor color
  let lanternCount = mouseOnCanvas() ? 1 : 0;
  text("Lantern Fish: " + lanternCount, x, y + counterLineHeight * 3);
}

// water gradient (#0F2033 at the top fading to #060609 at the bottom),
// plus a floor (floorHeight tall) that sits along the bottom of the tank
function drawBackground() {
  let gradient = drawingContext.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#0F2033");
  gradient.addColorStop(1, "#060609");
  drawingContext.fillStyle = gradient;
  drawingContext.fillRect(0, 0, width, height);

  // tank floor: spans the inside width of the tank, floorHeight tall
  noStroke();
  fill("#211F23");
  rectMode(CORNER);
  rect(borderSize, height - borderSize - floorHeight, width - borderSize * 2, floorHeight);
}

// soft glow behind the cursor dot: bright yellow at the dot fading out to black.
// the black end is fully transparent so the glow blends into the water
// instead of drawing a dark ring
let glowSpan = 16; // how far (px) the glow reaches past the edge of the dot

function drawCursorGlow() {
  let inner = dotSize / 2;
  let outer = inner + glowSpan;
  let glow = drawingContext.createRadialGradient(mouseX, mouseY, 0, mouseX, mouseY, outer);
  glow.addColorStop(0, "rgba(255, 239, 157, 1)");           // #FFEF9D, full strength
  glow.addColorStop(inner / outer, "rgba(255, 239, 157, 1)"); // stays full out to the dot's edge
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");                 // black, faded out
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
