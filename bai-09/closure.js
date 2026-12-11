"use strict";

const rules = [
  { left: "AB", right: "C" },
  { left: "AC", right: "BE" },
  { left: "E", right: "C" },
];

function closureSteps(seed, dependencies) {
  const known = new Set(seed);
  const steps = [];

  for (;;) {
    const rule = dependencies.find(({ left, right }) =>
      [...left].every(attribute => known.has(attribute)) &&
      [...right].some(attribute => !known.has(attribute))
    );
    if (!rule) return steps;

    const added = [...rule.right].filter(attribute => !known.has(attribute));
    added.forEach(attribute => known.add(attribute));
    steps.push({ rule, added, known: [...known].sort() });
  }
}

const lab = document.querySelector("#closure-lab");
const seedInput = document.querySelector("#seed");
const nextButton = document.querySelector("#next-step");
const trace = document.querySelector("#trace");
const closureStatus = document.querySelector("#closure-status");
let steps;
let stepIndex;

function formatSet(attributes) {
  return `{${[...attributes].join(", ")}}`;
}

function appendStep(message) {
  const item = document.createElement("li");
  item.textContent = message;
  trace.append(item);
}

function showStatus(attributes) {
  nextButton.disabled = stepIndex === steps.length;
  const result = `(${seedInput.value})⁺ = ${formatSet(attributes)}`;
  if (!nextButton.disabled) {
    closureStatus.textContent = `Tập hiện có ${formatSet(attributes)}.`;
    return;
  }

  const missing = [..."ABCDE"].filter(attribute => !attributes.includes(attribute));
  closureStatus.textContent = missing.length
    ? `Dừng. ${result}. Còn thiếu ${missing.join(", ")}.`
    : `Dừng. ${result}. Đủ toàn bộ thuộc tính của R.`;
}

function resetTrace() {
  steps = closureSteps(seedInput.value, rules);
  stepIndex = 0;
  trace.replaceChildren();
  appendStep(`Bắt đầu với ${formatSet(seedInput.value)}.`);
  showStatus(seedInput.value);
}

seedInput.addEventListener("change", resetTrace);
nextButton.addEventListener("click", () => {
  const { rule, added, known } = steps[stepIndex];
  appendStep(`Có đủ ${formatSet(rule.left)}. Dùng ${rule.left} → ${rule.right}, thêm ${formatSet(added)}.`);
  stepIndex += 1;
  showStatus(known);
});

resetTrace();
lab.hidden = false;
