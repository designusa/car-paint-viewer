/**
 * main.js: entry point. Wires the scene, the default car, the paint
 * controller, the UI and the model loader together.
 */

import { Viewer } from './scene.js';
import { createMaterials, PaintController } from './paint.js';
import { createProceduralCar } from './car.js';
import { buildUI } from './ui.js';
import {
  detectParts,
  applyViewerMaterials,
  normalizeModel,
  loadModelFromFiles,
  setupFileDrop,
} from './loader.js';

const viewer = new Viewer(document.getElementById('viewport'));
const materials = createMaterials();
const paint = new PaintController(materials);

// Keep the default car around so we can switch back to it.
const defaultCar = createProceduralCar(materials);
viewer.setCar(defaultCar);

let ui;

/** Shows a short message at the bottom of the screen. */
let toastTimer;
function toast(message, ms = 3500) {
  const node = document.getElementById('toast');
  node.textContent = message;
  node.hidden = false;
  clearTimeout(toastTimer);
  if (ms > 0) toastTimer = setTimeout(() => (node.hidden = true), ms);
}

async function loadFiles(files) {
  toast('Loading model…', 0);
  try {
    const model = await loadModelFromFiles(files);
    normalizeModel(model);
    const parts = detectParts(model);
    applyViewerMaterials(parts, materials);
    viewer.setCar(model);
    const msg = `Loaded: ${parts.body.length} painted mesh(es) (${parts.reason}), ${parts.wheels.length} wheel mesh(es).`;
    ui.setStatus(msg);
    toast(msg, 5000);
  } catch (err) {
    console.error(err);
    toast(`Could not load the model: ${err.message}`, 6000);
  }
}

function resetModel() {
  viewer.setCar(defaultCar);
  ui.setStatus('');
}

ui = buildUI({
  paint,
  viewer,
  loadFiles,
  resetModel,
});

setupFileDrop({
  overlay: document.getElementById('drop-overlay'),
  input: ui.fileInput,
  onFiles: loadFiles,
});

viewer.start();

// Expose a tiny API for debugging / automated screenshots.
window.carPaintViewer = { viewer, paint, loadFiles, resetModel };
