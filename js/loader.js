/**
 * loader.js: loads your own .glb / .gltf models (file input or drag and drop)
 * and decides which meshes should get the car paint.
 *
 * Body detection rules (first rule that finds something wins):
 *   1. Mesh or material names containing "paint", "body", "carpaint", "bodyshell".
 *   2. If none match: mesh or material names containing typical painted panels
 *      ("hood", "bonnet", "door", "fender", "quarter", "roof", "bumper",
 *      "trunk", "tailgate", "panel"), unless they also look like trim, glass,
 *      lights or wheels.
 *   3. If still nothing: the single largest mesh that is not glass, a light,
 *      a wheel, a tire or interior.
 *
 * Wheel detection: meshes (or their materials) whose names contain
 * "wheel_rim", "rim", "alloy" or "wheel" are treated as wheels, unless the
 * name says "tire" or "tyre".
 *
 * Tip for your own models: name painted meshes "body_..." and rims
 * "wheel_rim_..." and the viewer will pick them up automatically.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const PRIMARY_BODY = /(paint|body|bodyshell)/i;
const PANEL_BODY = /(hood|bonnet|door|fender|quarter|roof|bumper|trunk|tailgate|panel)/i;
const NOT_BODY = /(trim|glass|window|windshield|windscreen|light|lamp|wheel|tire|tyre|rim|interior|seat|chrome|mirror|grille|grill|badge|logo|plate|engine|underbody|brake|caliper|exhaust)/i;
const WHEEL = /(wheel_rim|rim|alloy|wheel)/i;
const TIRE = /(tire|tyre|rubber)/i;

const THREE_VERSION = '0.182.0';

let gltfLoader = null;

function getLoader() {
  if (gltfLoader) return gltfLoader;
  gltfLoader = new GLTFLoader();
  // Draco-compressed glTF files are supported through the matching CDN decoder.
  const draco = new DRACOLoader();
  draco.setDecoderPath(`https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/examples/jsm/libs/draco/gltf/`);
  gltfLoader.setDRACOLoader(draco);
  return gltfLoader;
}

/** Name of a mesh plus its material name(s), for the heuristics. */
function namesOf(mesh) {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return [mesh.name, ...mats.map((m) => m?.name ?? '')].join(' ');
}

/**
 * Works out which meshes of a loaded model are painted bodywork and which are wheels.
 * @returns {{ body: THREE.Mesh[], wheels: THREE.Mesh[], reason: string }}
 */
export function detectParts(root) {
  const meshes = [];
  root.traverse((o) => {
    if (o.isMesh) meshes.push(o);
  });

  const wheels = meshes.filter((m) => {
    const n = namesOf(m);
    return WHEEL.test(n) && !TIRE.test(n);
  });

  let body = meshes.filter((m) => {
    const n = namesOf(m);
    return PRIMARY_BODY.test(n) && !NOT_BODY.test(n.replace(PRIMARY_BODY, ''));
  });
  if (body.length) return { body, wheels, reason: 'name contains "body" or "paint"' };

  body = meshes.filter((m) => {
    const n = namesOf(m);
    return PANEL_BODY.test(n) && !NOT_BODY.test(n);
  });
  if (body.length) return { body, wheels, reason: 'panel names (hood, door, fender, ...)' };

  // Fallback: the largest non-excluded mesh by bounding-box volume.
  let largest = null;
  let largestVolume = -1;
  const size = new THREE.Vector3();
  for (const m of meshes) {
    if (NOT_BODY.test(namesOf(m)) || wheels.includes(m)) continue;
    const box = new THREE.Box3().setFromObject(m);
    box.getSize(size);
    const volume = size.x * size.y * size.z;
    if (volume > largestVolume) {
      largestVolume = volume;
      largest = m;
    }
  }
  return {
    body: largest ? [largest] : [],
    wheels,
    reason: largest ? 'largest mesh (no body-like names found)' : 'nothing detected',
  };
}

/**
 * Applies the viewer's shared paint and wheel materials to the detected parts.
 * The original material of each mesh is remembered so it could be restored.
 */
export function applyViewerMaterials(parts, materials) {
  for (const mesh of parts.body) {
    mesh.userData.originalMaterial ??= mesh.material;
    mesh.material = materials.paint;
  }
  for (const mesh of parts.wheels) {
    mesh.userData.originalMaterial ??= mesh.material;
    mesh.material = materials.rim;
  }
}

/**
 * Scales and centers a model so it fits the studio: longest horizontal side
 * becomes ~4.3 units, it is centered on X/Z and rests on the ground (y = 0).
 */
export function normalizeModel(root, targetLength = 4.3) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const longest = Math.max(size.x, size.z) || 1;
  const scale = targetLength / longest;
  root.scale.multiplyScalar(scale);

  root.updateMatrixWorld(true);
  const scaled = new THREE.Box3().setFromObject(root);
  const center = scaled.getCenter(new THREE.Vector3());
  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= scaled.min.y;
}

/**
 * Loads a model from a list of File objects (a .glb, or a .gltf with its
 * .bin and texture files). Returns the loaded scene.
 */
export async function loadModelFromFiles(files) {
  const list = Array.from(files);
  const main = list.find((f) => /\.(glb|gltf)$/i.test(f.name));
  if (!main) throw new Error('Please choose a .glb or .gltf file.');

  // Map every dropped file name to a blob URL so external .bin/texture
  // references inside a .gltf resolve to the dropped files.
  const urls = new Map();
  for (const f of list) urls.set(f.name.toLowerCase(), URL.createObjectURL(f));

  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    if (/^data:/i.test(url)) return url;
    // Match by file name, so "sample.bin" referenced by a .gltf (even when the
    // glTF itself was loaded from a blob: URL) resolves to the dropped file.
    const name = decodeURIComponent(url.split(/[\\/]/).pop().split(/[?#]/)[0]).toLowerCase();
    return urls.get(name) ?? url;
  });

  const loader = getLoader();
  loader.manager = manager;

  try {
    const gltf = await loader.loadAsync(urls.get(main.name.toLowerCase()));
    const scene = gltf.scene || gltf.scenes[0];
    scene.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return scene;
  } finally {
    // Textures referenced by a .gltf can finish decoding a moment after the
    // scene resolves, so release the blob URLs a little later.
    setTimeout(() => {
      for (const url of urls.values()) URL.revokeObjectURL(url);
    }, 10000);
  }
}

/**
 * Wires up drag and drop on the whole window and a hidden file input.
 * `onFiles(files)` is called with the dropped/selected FileList.
 */
export function setupFileDrop({ overlay, input, onFiles }) {
  let depth = 0; // counts enter/leave events across child elements

  const hasFiles = (e) => Array.from(e.dataTransfer?.types ?? []).includes('Files');

  window.addEventListener('dragenter', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth++;
    overlay.hidden = false;
  });
  window.addEventListener('dragover', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
  });
  window.addEventListener('dragleave', (e) => {
    if (!hasFiles(e)) return;
    depth = Math.max(0, depth - 1);
    if (depth === 0) overlay.hidden = true;
  });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth = 0;
    overlay.hidden = true;
    if (e.dataTransfer.files.length) onFiles(e.dataTransfer.files);
  });

  input.addEventListener('change', () => {
    if (input.files.length) onFiles(input.files);
    input.value = ''; // allow re-selecting the same file
  });
}
