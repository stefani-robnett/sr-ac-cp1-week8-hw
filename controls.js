// the control panel in the top-right corner of the tank.
// each creature has a label with its count; click the label to drop down
// sliders that change how that creature behaves. The sliders set the
// settings at the top of sketch.js, which the creatures read every frame.

let panelGroups = {}; // the label elements, so updateControls() can refresh the counts

function setupControls() {
  let panel = document.createElement("div");
  panel.id = "tank-panel";
  document.body.appendChild(panel);

  addGroup(panel, "snow", "Marine Snow", "#00FFFE", [
    { label: "Snowfall", min: 0, max: 10, step: 0.5, value: marineSnowPerSecond,
      show: v => v + " / sec",
      set: v => marineSnowPerSecond = v },
  ]);

  addGroup(panel, "worms", "Worms", "#D77CE7", [
    { label: "Speed", min: 0, max: 3, step: 0.1, value: wormSpeed,
      show: v => v.toFixed(1) + "×",
      set: v => wormSpeed = v },
  ]);

  addGroup(panel, "shrimp", "Mantis Shrimp", "white", [
    { label: "Aggression", min: 0, max: 100, step: 1, value: shrimpAggression * 100,
      show: v => v + "%",
      set: v => shrimpAggression = v / 100 },
  ]);

  addGroup(panel, "fish", "Fish", "#5E8EFF", [
    { label: "Stupid fish", min: 0, max: maxFishCap, step: 1, value: stupidCount,
      show: v => v,
      set: v => stupidCount = v },
    { label: "Schooling", min: 0, max: 3, step: 0.1, value: schooling,
      show: v => v.toFixed(1) + "×",
      set: v => schooling = v },
    { label: "Speed", min: 0.25, max: 3, step: 0.05, value: fishSpeed,
      show: v => v.toFixed(2) + "×",
      set: v => fishSpeed = v },
  ]);

  addGroup(panel, "lantern", "Lantern Fish", "#FFEF9D", [
    { label: "Glow", min: 0.25, max: 4, step: 0.05, value: lanternGlow,
      show: v => v.toFixed(2) + "×",
      set: v => setLanternGlow(v) },
  ]);
}

// one dropdown: a clickable label with a count, and the sliders under it
function addGroup(panel, key, name, color, sliders) {
  let group = document.createElement("details");
  group.className = "group";
  group.style.setProperty("--c", color);

  let summary = document.createElement("summary");
  summary.innerHTML = `<span class="name">${name}:</span> <span class="count">0</span>`;
  group.appendChild(summary);

  for (let s of sliders) {
    let row = document.createElement("label");
    row.className = "slider";
    row.innerHTML = `<span class="slider-label">${s.label}</span><span class="slider-value"></span>`;

    let input = document.createElement("input");
    input.type = "range";
    input.min = s.min;
    input.max = s.max;
    input.step = s.step;
    input.value = s.value;

    let valueText = row.querySelector(".slider-value");
    let onChange = () => {
      let v = parseFloat(input.value);
      s.set(v);
      valueText.textContent = s.show(v);
    };
    input.addEventListener("input", onChange);
    onChange(); // show the starting value

    row.appendChild(input);
    group.appendChild(row);
  }

  panel.appendChild(group);
  panelGroups[key] = { group: group, summary: summary, count: summary.querySelector(".count") };
}

// called every frame from draw(): refresh the counts and colors
function updateControls() {
  panelGroups.snow.count.textContent = sediment.length;
  // worms get lazy when there's lots of snow and not many fish,
  // and nervous (faster) when there are lots of fish
  let mood = wormPace < 0.8 ? " · sluggish" : wormPace > 1.2 ? " · nervous" : "";
  panelGroups.worms.count.textContent = worms.length + mood;
  panelGroups.shrimp.count.textContent = shrimps.length;
  panelGroups.lantern.count.textContent = mouseOnCanvas() ? 1 : 0;

  // the mantis shrimp label shines through the rainbow like the shrimp do
  panelGroups.shrimp.summary.style.color = "hsl(" + (frameCount * 4) % 360 + ", 100%, 65%)";

  // the fish count flashes red for a moment whenever it goes down
  let count = fishes.length;
  if (count < lastCount) lastDropTime = millis();
  lastCount = count;
  panelGroups.fish.count.textContent = count;
  panelGroups.fish.summary.style.color = millis() - lastDropTime < flashTime ? "red" : "";
}
