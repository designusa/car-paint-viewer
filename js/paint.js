/**
 * paint.js: materials for the car, paint presets and the paint state.
 *
 * The body uses MeshPhysicalMaterial with a clear coat layer, which is what
 * makes car paint look like car paint: a colored base (with or without metal
 * flakes) under a glossy transparent lacquer.
 */

import * as THREE from 'three';

/**
 * Paint finishes. Each preset sets the physical parameters of the material;
 * the color itself is chosen separately with the color picker.
 *
 *  metalness          0 = dielectric (pigment), 1 = metal (flakes dominate)
 *  roughness          micro-roughness of the base layer
 *  clearcoat          strength of the glossy lacquer layer (0..1)
 *  clearcoatRoughness roughness of the lacquer layer
 *  iridescence        thin-film color shift, used for the pearl effect
 *  envMapIntensity    how strongly the studio environment is reflected
 */
export const PAINT_PRESETS = {
  solid: {
    label: 'Solid',
    color: '#c8102e',
    metalness: 0.0,
    roughness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    iridescence: 0.0,
    envMapIntensity: 1.0,
  },
  metallic: {
    label: 'Metallic',
    color: '#1f4fa3',
    metalness: 0.75,
    roughness: 0.32,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    iridescence: 0.0,
    envMapIntensity: 1.0,
  },
  pearl: {
    label: 'Pearl',
    color: '#f1f0ea',
    metalness: 0.25,
    roughness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 0.55,
    envMapIntensity: 1.0,
  },
  matte: {
    label: 'Matte',
    color: '#3b4a3a',
    metalness: 0.0,
    roughness: 0.85,
    clearcoat: 0.0,
    clearcoatRoughness: 0.0,
    iridescence: 0.0,
    envMapIntensity: 0.7,
  },
  chrome: {
    label: 'Chrome',
    color: '#e6e8eb',
    metalness: 1.0,
    roughness: 0.04,
    clearcoat: 0.0,
    clearcoatRoughness: 0.0,
    iridescence: 0.0,
    envMapIntensity: 1.3,
  },
};

/**
 * Creates every material the default car needs. The returned object is shared
 * with loader.js, so models you load later reuse the same paint and wheel
 * materials and follow the UI controls.
 */
export function createMaterials() {
  const paint = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(PAINT_PRESETS.metallic.color),
    metalness: 0.75,
    roughness: 0.32,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x040507,
    metalness: 0.0,
    roughness: 0.08,
    clearcoat: 0.25,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.35,
    specularIntensity: 0.3,
  });

  // Thin dark grooves for door / hood shut lines.
  const shutline = new THREE.MeshStandardMaterial({
    color: 0x050507,
    metalness: 0.0,
    roughness: 0.9,
  });

  const trim = new THREE.MeshStandardMaterial({
    color: 0x141518,
    metalness: 0.1,
    roughness: 0.7,
  });

  const tire = new THREE.MeshStandardMaterial({
    color: 0x151517,
    metalness: 0.0,
    roughness: 0.92,
  });

  const rim = new THREE.MeshPhysicalMaterial({
    color: 0x2a2c31,
    metalness: 0.9,
    roughness: 0.3,
    clearcoat: 0.4,
  });

  const rimInner = new THREE.MeshStandardMaterial({
    color: 0x0c0c0e,
    metalness: 0.4,
    roughness: 0.6,
    side: THREE.DoubleSide,
  });

  const brake = new THREE.MeshStandardMaterial({
    color: 0x8b8e94,
    metalness: 0.9,
    roughness: 0.45,
  });

  const headlight = new THREE.MeshStandardMaterial({
    color: 0xdfe9ff,
    emissive: 0xcfe0ff,
    emissiveIntensity: 1.6,
    roughness: 0.1,
  });

  const taillight = new THREE.MeshStandardMaterial({
    color: 0x5a0710,
    emissive: 0xff1a2a,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  return { paint, glass, shutline, trim, tire, rim, rimInner, brake, headlight, taillight };
}

/**
 * Small state holder for the current paint. The UI writes to it and it
 * applies the values to the shared paint material.
 */
export class PaintController {
  constructor(materials) {
    this.materials = materials;
    this.preset = 'metallic';
  }

  get paint() {
    return this.materials.paint;
  }

  /** Applies a named preset, including its default color. */
  applyPreset(name) {
    const p = PAINT_PRESETS[name];
    if (!p) return;
    this.preset = name;
    this.paint.color.set(p.color);
    this.paint.metalness = p.metalness;
    this.paint.roughness = p.roughness;
    this.paint.clearcoat = p.clearcoat;
    this.paint.clearcoatRoughness = p.clearcoatRoughness;
    this.paint.iridescence = p.iridescence;
    this.paint.envMapIntensity = p.envMapIntensity;
  }

  setColor(hex) {
    this.paint.color.set(hex);
  }

  setWheelColor(hex) {
    this.materials.rim.color.set(hex);
  }

  /** Sets one of: metalness, roughness, clearcoat. */
  setParam(key, value) {
    if (key in this.paint) this.paint[key] = value;
  }

  /** Snapshot of the current values, used to sync the UI controls. */
  getState() {
    return {
      preset: this.preset,
      color: `#${this.paint.color.getHexString()}`,
      wheelColor: `#${this.materials.rim.color.getHexString()}`,
      metalness: this.paint.metalness,
      roughness: this.paint.roughness,
      clearcoat: this.paint.clearcoat,
    };
  }
}
