let segments = 25;   // Number of body segments
let spacing = 10;    // Horizontal distance between segments
let speed = 0.08;    // How fast the worm wiggles
let amplitude = 25;  // Height of the wiggle wave
let frequency = 0.3; // Tightness of the curves

function setup() {
  createCanvas(500, 300);
  noStroke();
}

function draw() {
  background(245, 240, 230);

  // Center the worm on the canvas
  let startX = width / 2 - (segments * spacing) / 2;
  let baseY = height / 2;

  for (let i = 0; i < segments; i++) {
    // Calculate X position along the body
    let x = startX + i * spacing;

    // Offset the sine wave by segment index (i) to create a traveling wave
    let angle = frameCount * speed - i * frequency;
    let y = baseY + sin(angle) * amplitude;

    // Taper the head and tail slightly for an organic look
    let thickness = map(sin(map(i, 0, segments - 1, 0, PI)), 0, 1, 12, 28);

    // Draw the segment
    fill(235, 130, 140);
    circle(x, y, thickness);

    // Add cute eyes on the head (last segment)
    if (i === segments - 1) {
      fill(30);
      circle(x + 4, y - 5, 4);
      circle(x + 4, y + 5, 4);
    }
  }
}