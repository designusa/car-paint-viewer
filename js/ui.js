/**
 * ui.js: builds the control panel and connects it to the viewer.
 *
 * The panel is created from JavaScript so index.html stays small and the
 * markup and behavior live in one place.
 */

import { PAINT_PRESETS } from './paint.js';

/** Quick color swatches for body paint. */
const SWATCHES = [
  '#c8102e', // red
  '#f26b1d', // orange
  '#f2c230', // yellow
  '#2e8b57', // green
  '#1f4fa3', // blue
  '#6a3fb5', // purple
  '#f1f0ea', // pearl white
  '#9aa0a6', // silver
  '#3a3d42', // graphite
  '#0d0d0f', // black
];

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

function section(title) {
  const s = el('section', 'panel__section');
  s.appendChild(el('h2', 'panel__title', title));
  return s;
}

/**
 * Creates a labeled range slider.
 * onInput receives the numeric value.
 */
function slider({ label, min, max, step, value, onInput }) {
  const wrap = el('label', 'slider');
  const head = el('span', 'slider__head');
  head.appendChild(el('span', 'slider__label', label));
  const out = el('output', 'slider__value', Number(value).toFixed(2));
  head.appendChild(out);
  const input = el('input', 'slider__input');
  input.type = 'range';
  input.min = min;
  input.max = max;
  input.step = step;
  input.value = value;
  input.addEventListener('input', () => {
    out.textContent = Number(input.value).toFixed(2);
    onInput(Number(input.value));
  });
  wrap.append(head, input);
  return {
    wrap,
    set(v) {
      input.value = v;
      out.textContent = Number(v).toFixed(2);
    },
  };
}

/** Color input with a label. */
function colorField(label, value, onInput) {
  const wrap = el('label', 'color-field');
  wrap.appendChild(el('span', 'color-field__label', label));
  const input = el('input', 'color-field__input');
  input.type = 'color';
  input.value = value;
  input.addEventListener('input', () => onInput(input.value));
  const hex = el('span', 'color-field__hex', value.toUpperCase());
  input.addEventListener('input', () => (hex.textContent = input.value.toUpperCase()));
  wrap.append(input, hex);
  return {
    wrap,
    set(v) {
      input.value = v;
      hex.textContent = v.toUpperCase();
    },
  };
}

function button(label, onClick, className = 'btn') {
  const b = el('button', className, label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

/**
 * Builds the panel.
 *
 * @param {object} app hooks provided by main.js:
 *   paint (PaintController), viewer (Viewer), loadFiles(files), resetModel()
 */
export function buildUI(app) {
  const panel = document.getElementById('panel');
  const toggle = document.getElementById('panel-toggle');
  const state = app.paint.getState();

  // ---- Paint finish presets --------------------------------------------
  const presetSection = section('Paint finish');
  const presetGrid = el('div', 'chip-grid');
  const presetButtons = {};
  for (const [key, preset] of Object.entries(PAINT_PRESETS)) {
    const b = button(preset.label, () => {
      app.paint.applyPreset(key);
      sync();
    }, 'chip');
    b.dataset.preset = key;
    presetButtons[key] = b;
    presetGrid.appendChild(b);
  }
  presetSection.appendChild(presetGrid);

  // ---- Body color --------------------------------------------------------
  const colorSection = section('Body color');
  const bodyColor = colorField('Color', state.color, (v) => app.paint.setColor(v));
  colorSection.appendChild(bodyColor.wrap);
  const swatches = el('div', 'swatches');
  for (const hex of SWATCHES) {
    const s = button('', () => {
      app.paint.setColor(hex);
      sync();
    }, 'swatch');
    s.style.background = hex;
    s.title = hex;
    s.setAttribute('aria-label', `Paint color ${hex}`);
    swatches.appendChild(s);
  }
  colorSection.appendChild(swatches);

  // ---- Material sliders --------------------------------------------------
  const matSection = section('Material');
  const metalness = slider({
    label: 'Metalness', min: 0, max: 1, step: 0.01, value: state.metalness,
    onInput: (v) => app.paint.setParam('metalness', v),
  });
  const roughness = slider({
    label: 'Roughness', min: 0, max: 1, step: 0.01, value: state.roughness,
    onInput: (v) => app.paint.setParam('roughness', v),
  });
  const clearcoat = slider({
    label: 'Clearcoat', min: 0, max: 1, step: 0.01, value: state.clearcoat,
    onInput: (v) => app.paint.setParam('clearcoat', v),
  });
  matSection.append(metalness.wrap, roughness.wrap, clearcoat.wrap);

  // ---- Wheels ------------------------------------------------------------
  const wheelSection = section('Wheels');
  const wheelColor = colorField('Wheel color', state.wheelColor, (v) =>
    app.paint.setWheelColor(v)
  );
  wheelSection.appendChild(wheelColor.wrap);

  // ---- View --------------------------------------------------------------
  const viewSection = section('View');
  const viewRow = el('div', 'btn-row');
  const rotateBtn = button('Auto-rotate: off', () => {
    const on = !app.viewer.controls.autoRotate;
    app.viewer.setAutoRotate(on);
    rotateBtn.textContent = `Auto-rotate: ${on ? 'on' : 'off'}`;
    rotateBtn.setAttribute('aria-pressed', String(on));
  });
  rotateBtn.setAttribute('aria-pressed', 'false');
  viewRow.append(
    rotateBtn,
    button('Reset view', () => app.viewer.resetCamera()),
    button('Screenshot', () => app.viewer.screenshot(), 'btn btn--primary')
  );
  viewSection.appendChild(viewRow);

  // ---- Model -------------------------------------------------------------
  const modelSection = section('Your model');
  const fileInput = el('input');
  fileInput.type = 'file';
  fileInput.accept = '.glb,.gltf,.bin,image/*';
  fileInput.multiple = true;
  fileInput.hidden = true;
  const modelRow = el('div', 'btn-row');
  const defaultBtn = button('Default car', () => app.resetModel());
  modelRow.append(button('Load .glb / .gltf', () => fileInput.click()), defaultBtn);
  const hint = el(
    'p',
    'panel__hint',
    'Or drag and drop a file onto the page. Meshes named "body…" or "paint…" get the paint; "rim" / "wheel_rim…" get the wheel color.'
  );
  const status = el('p', 'panel__status');
  status.hidden = true;
  modelSection.append(modelRow, fileInput, hint, status);

  // Mobile only: closes the bottom sheet (the floating toggle is hidden while open).
  const closeBtn = button('Done', () => setPanelOpen(false), 'btn panel__close');
  panel.insertBefore(closeBtn, panel.firstChild);

  // ---- Footer ------------------------------------------------------------
  const footer = el('footer', 'panel__footer');
  footer.innerHTML =
    'Open source (MIT) · <a href="https://widebody-kit.com" target="_blank" rel="noopener">widebody-kit.com</a> · ' +
    '<a href="https://hossdesignusa.com" target="_blank" rel="noopener">hossdesignusa.com</a>';

  panel.append(
    presetSection,
    colorSection,
    matSection,
    wheelSection,
    viewSection,
    modelSection,
    footer
  );

  // Mobile: the toggle button shows/hides the panel.
  function setPanelOpen(open) {
    panel.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.addEventListener('click', () => setPanelOpen(!panel.classList.contains('is-open')));

  /** Copies the paint state into the controls (after preset changes etc.). */
  function sync() {
    const s = app.paint.getState();
    for (const [key, b] of Object.entries(presetButtons)) {
      const active = key === s.preset;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    }
    bodyColor.set(s.color);
    wheelColor.set(s.wheelColor);
    metalness.set(s.metalness);
    roughness.set(s.roughness);
    clearcoat.set(s.clearcoat);
  }

  function setStatus(text) {
    status.hidden = !text;
    status.textContent = text ?? '';
  }

  sync();
  return { fileInput, sync, setStatus };
}
