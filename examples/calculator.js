import { distance } from '../index.js';

const examples = {
  geographic: {
    labels: ['Latitude (°)', 'Longitude (°)'],
    values: [40.7128, -74.006, 51.5074, -0.1278],
    unit: 'km',
    explanation: 'The surface follows WGS84. The straight line cuts through Earth.',
  },
  cartesian: {
    labels: ['X (m)', 'Y (m)'],
    values: [0, 0, 3, 4],
    unit: 'm',
    explanation: 'Both points use the same grid. The straight line joins them in the plane.',
  },
};

const inputs = [...document.querySelectorAll('input')];
const unit = document.querySelector('#unit');
const surface = document.querySelector('#surface');
const straight = document.querySelector('#straight');
const code = document.querySelector('code');
const error = document.querySelector('#error');
const modes = document.querySelectorAll('.modes button');
let mode = 'geographic';

function loadExample(name) {
  mode = name;
  const example = examples[mode];
  for (const button of modes) button.setAttribute('aria-pressed', button.id === mode);
  inputs.forEach((input, i) => {
    input.labels[0].querySelector('span').textContent = example.labels[i % 2];
    input.value = example.values[i];
    if (mode === 'geographic') {
      input.max = i % 2 === 0 ? 90 : 180;
      input.min = -input.max;
    } else {
      input.removeAttribute('min');
      input.removeAttribute('max');
    }
  });
  unit.value = example.unit;
  surface.hidden = mode === 'cartesian';
  document.querySelector('#arc').style.display = surface.hidden ? 'none' : '';
  document.querySelector('#explanation').textContent = example.explanation;
  calculate();
}

function format(value) {
  let options = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  if ((value > 0 && value < 0.0001) || value >= 1e9) {
    options = { notation: 'scientific', maximumSignificantDigits: 5 };
  } else if (value > 0 && value < 10) {
    options = { minimumSignificantDigits: value >= 1 ? 3 : 1, maximumSignificantDigits: 5 };
  }
  return value.toLocaleString('en-US', options) + ' ' + unit.value;
}

function calculate() {
  for (const input of inputs) input.setAttribute('aria-invalid', !input.validity.valid);
  const invalid = inputs.find((input) => !input.validity.valid);
  const surfaceValue = surface.querySelector('dd');
  surfaceValue.textContent = straight.textContent = '—';
  code.textContent = '';
  if (invalid) {
    const point = invalid.closest('fieldset').querySelector('legend').textContent;
    error.textContent = point + ' · ' + invalid.labels[0].textContent + ' — ' + invalid.validationMessage;
    return;
  }

  const [p, q, r, s] = inputs.map((input) => input.valueAsNumber);
  const geographic = mode === 'geographic';
  const a = geographic ? { lat: p, lon: q } : { x: p, y: q };
  const b = geographic ? { lat: r, lon: s } : { x: r, y: s };
  const model = geographic ? 'chord' : 'cartesian';
  try {
    const line = distance(a, b, { model, unit: unit.value });
    if (geographic) surfaceValue.textContent = format(distance(a, b, { unit: unit.value }));
    straight.textContent = format(line);
  } catch (err) {
    if (!(err instanceof RangeError)) throw err;
    error.textContent = err.message;
    return;
  }
  error.textContent = '';
  const point = (x, y) => geographic ? `{ lat: ${x}, lon: ${y} }` : `{ x: ${x}, y: ${y} }`;
  const snippet = [
    "import { distance } from '../index.js';",
    'const a = ' + point(p, q) + ';',
    'const b = ' + point(r, s) + ';',
  ];
  if (geographic) snippet.push(`const surface = distance(a, b, { unit: '${unit.value}' });`);
  snippet.push(`const straight = distance(a, b, { model: '${model}', unit: '${unit.value}' });`);
  code.textContent = snippet.join('\n');
}

for (const button of modes) {
  button.addEventListener('click', () => {
    if (mode !== button.id) loadExample(button.id);
  });
}
document.querySelector('.inputs').addEventListener('input', calculate);
document.querySelector('#reset').addEventListener('click', () => loadExample(mode));
loadExample(mode);
