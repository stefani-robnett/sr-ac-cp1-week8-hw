let x; let y; let angle = 0; 
let r= 300;
let buffer; // off-screen graphics layer drawn on top of the animation

// ---------------------------------------------------------------
// COLORS: edit these to recolor the whole composition.
// Each color is [red, green, blue] or [red, green, blue, alpha],
// with every number from 0 to 255. Alpha = opacity (255 = solid).
// ---------------------------------------------------------------
let skyColor   = [207, 255, 249]        // canvas background
let sunColor   = [255, 247, 189]        // yellow ellipse
let moonColor  = [252, 198, 144]           // red ellipse
let starColor  = [255, 255, 255]       // white ellipse
let oceanColor = [49, 181, 165, 104]  // buffer background (204 = ~20% transparent)
let dotColor   = [99, 5, 0, 204]            // noise dots in the buffer

// ---------------------------------------------------------------
// GLOW GRADIENTS: each glow is a list of color "stops".
//   at:    where the stop sits, from 0 (the shape's edge) to 1 (outer edge of the glow)
//   color: [red, green, blue, alpha]. Alpha controls how strong the glow is there.
// Add, remove, or reorder stops freely; keep the "at" values in increasing order.
// The last stop should usually have alpha 0 so the glow fades out smoothly.
// ---------------------------------------------------------------
let sunGlowSize = 300   // how far the glow reaches beyond the sun's edge (px)
let sunGlow = [
  { at: 0.00, color: [255, 250, 210, 255] },  // white-hot right at the edge
  { at: 0.08, color: [255, 230, 120, 200] },  // bright yellow
  { at: 0.25, color: [255, 160,  60, 120] },  // orange
  { at: 0.50, color: [230,  80,  90,  60] },  // rosy red
  { at: 0.75, color: [120,  40, 140,  25] },  // faint violet
  { at: 1.00, color: [  0,  19,  43,   0] },  // fades into the sky
]

let moonGlowSize = 60   // how far the glow reaches beyond the moon's edge (px)
let moonGlow = [
  { at: 0.00, color: [255, 240, 190, 220] },  // pale cream at the edge
  { at: 0.30, color: [235, 200, 120, 110] },  // warm gold
  { at: 0.65, color: [180, 120, 200,  40] },  // soft lavender
  { at: 1.00, color: [  0,  19,  43,   0] },  // fades into the sky
]

// draws a circular gradient glow centered on (cx, cy).
// shapeDiameter = size of the shape the glow surrounds.
function drawGlow(cx, cy, shapeDiameter, glowSize, stops) {
  let innerR = shapeDiameter / 2
  let outerR = innerR + glowSize
  let ctx = drawingContext
  let gradient = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR)
  for (let s of stops) {
    let c = s.color
    let alpha = (c[3] === undefined ? 255 : c[3]) / 255
    gradient.addColorStop(s.at, `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha})`)
  }
  ctx.save()
  ctx.fillStyle = gradient
  ctx.beginPath()
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function setup() {
  createCanvas(600, 640);
  angleMode(DEGREES);

  // buffer: full canvas width, half the canvas height
  buffer = createGraphics(width, height / 2);
}

function draw() {
  background(skyColor);
  noStroke()   // no outlines on any shape
  angle = map(mouseY, 0, width, 0, -360)
  x = r*cos(angle)
  y = r*sin(angle)
  translate(width/2, height/2)

  // red ellipse: orbits the yellow ellipse on a timer (independent of the mouse)
  // The orbit path is an ellipse (120 on its short axis, 240 on its long axis)
  // tilted 45° so the long axis runs diagonally: upper right <-> lower left.
  // It speeds up when close to the yellow ellipse and slows down at the far
  // ends of the orbit, like a comet.

  // shared clock: milliseconds since the sketch started
  let t = millis()

  // steady clock: degrees per millisecond -> ~45°/sec on average
  let baseAngle = t * 0.045

  // speed variation: bends the steady clock so it rushes through the short
  // axis and lingers at the long-axis ends. Bigger = more dramatic.
  // (keep below ~28, or the orbit will briefly run backwards)
  let speedVariation = 20
  let orbitAngle = baseAngle + speedVariation * sin(2 * baseAngle)

  // orbit radius along the short axis
  let orbitRX = 120

  // orbit radius along the long axis
  let orbitRY = 240

  // point on an upright (untilted) ellipse
  let ex = orbitRX * cos(orbitAngle)
  let ey = orbitRY * sin(orbitAngle)

  // tilt the ellipse diagonally
  let tilt = 45
  let redX = 0 + ex * cos(tilt) - ey * sin(tilt)   // centered on yellow's x (0)
  let redY = y + ex * sin(tilt) + ey * cos(tilt)   // centered on yellow's y

  drawGlow(redX, redY, 80, moonGlowSize, moonGlow)   // glow first, so it sits behind
  fill(moonColor)
  ellipse(redX, redY, 80, 80)

  // white ellipse: same path as before (sliding back and forth along the
  // horizontal line, between -r and r), but driven by its own timer
  // instead of the mouse. Different speed than red so they stay out of sync.
  let whiteAngle = t * 0.01          // degrees per millisecond -> ~10°/sec
  let whiteX = r * cos(whiteAngle)
  fill(starColor)
  ellipse(whiteX, 0, 20, 20)

  // yellow ellipse
  drawGlow(0, 0.8 * y, 180, sunGlowSize, sunGlow)   // glow first, so it sits behind
  fill(sunColor)
  ellipse(0, 0.8 * y, 180, 180)

  // buffer layer: drawn last so it sits on top of everything above.
  // Draw into it with buffer.fill(), buffer.ellipse(), etc. -- its own
  // coordinates start at (0, 0) in the buffer's top-left corner.
  buffer.clear()
  buffer.background(oceanColor)

  // noise pattern: a grid of dots whose size comes from Perlin noise.
  // Smaller dots + a few layers of noise detail = soft, wispy, cloud-like puffs.
  let spacing = 5          // distance between dots in pixels (smaller = finer, but slower to draw)
  let noiseScale = 0.02    // smaller = bigger blobs, larger = smaller, busier puffs
  let noiseSpeed = 0.0008  // how fast the puffs change shape over time
  let driftSpeed = 0.03    // how fast the puffs slide sideways (pixels per ms)
  noiseDetail(5, 0.5)      // 5 layers of noise, each half as strong -> wispy edges
  buffer.noStroke()
  buffer.fill(dotColor)
  for (let bx = 0; bx < buffer.width; bx += spacing) {
    for (let by = 0; by < buffer.height; by += spacing) {
      let n = noise((bx + t * driftSpeed) * noiseScale, by * noiseScale, t * noiseSpeed)
      let dotSize = map(n, 0.35, 0.65, 0, spacing, true)
      buffer.ellipse(bx + spacing / 2, by + spacing / 2, dotSize, dotSize)
    }
  }

  // undo the translate() so the buffer lines up with the canvas edges,
  // then place it on the lower half of the canvas
  push()
  resetMatrix()
  image(buffer, 0, height / 2)
  pop()



}