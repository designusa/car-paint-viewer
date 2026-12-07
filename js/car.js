/**
 * car.js: the default car, built entirely in code from three.js geometry.
 *
 * Why procedural? It keeps the repository free of third-party 3D assets and
 * avoids showing any trademarked vehicle. The shape is a generic, stylized
 * two-door coupe with no logos or brand cues.
 *
 * How it is made
 * --------------
 * 1. SIDE PROFILE: the silhouette of the car seen from the side (including the
 *    wheel arches) is drawn as a 2D outline and extruded across the width.
 * 2. PLAN TAPER: the extruded body is then narrowed toward the nose and tail,
 *    and the greenhouse is narrowed toward the roof, using the plan-view
 *    (top view) outline. This is what turns a flat extrusion into a car shape.
 * 3. DETAILS: glass, shut lines, lights, grille and wheels are added on top.
 *
 * Coordinate system: +X = right side, +Y = up, +Z = front of the car.
 * Units are roughly meters and the ground is at y = 0.
 *
 * Mesh naming matters for the loader (see loader.js): painted parts are named
 * "body_...", wheel rims are named "wheel_rim_...". The same naming rules are
 * used to auto-detect painted parts in models you load yourself.
 */

import * as THREE from 'three';
import { shapeFromSpans, arcPoints } from './profile.js';

const WHEEL_RADIUS = 0.34;
const ARCH_RADIUS = 0.43;
const AXLE_FRONT = 1.36;
const AXLE_REAR = -1.36;
const WHEEL_X = 0.8; // lateral position of the wheel centers

const BODY_HALF_WIDTH = 0.92;
const BEVEL = 0.09; // rounds the edges where the sides meet the front/rear

// ---------------------------------------------------------------------------
// Outlines (2D)
// ---------------------------------------------------------------------------

/**
 * Side silhouette, drawn in (z, y). Front of the car is +z (right side of the
 * drawing). The outline starts at the rear bumper, goes up and over the roof,
 * down the hood to the nose, then back along the bottom with two wheel arches.
 */
const SIDE_SPANS = [
  // Rear bumper face, up to the trunk
  [[-2.12, 0.27], [-2.17, 0.4], [-2.16, 0.62], [-2.1, 0.78]],
  // Trunk lid, belt line (the cabin sits on top), hood and nose
  [
    [-2.1, 0.78],
    [-1.85, 0.82],
    [-1.55, 0.85],
    [-0.6, 0.865],
    [0.4, 0.865],
    [1.0, 0.86],
    [1.4, 0.845],
    [1.8, 0.8],
    [2.05, 0.72],
    [2.16, 0.6],
    [2.18, 0.45],
    [2.13, 0.3],
  ],
  // Bottom: front lip, front wheel arch, sills, rear wheel arch, rear lip
  [
    [2.13, 0.3],
    [2.05, 0.2],
    [1.85, 0.17],
    ...arcPoints(AXLE_FRONT, WHEEL_RADIUS, ARCH_RADIUS, 0, Math.PI, 14).slice(1),
    [0.6, 0.16],
    [-0.6, 0.16],
    ...arcPoints(AXLE_REAR, WHEEL_RADIUS, ARCH_RADIUS, 0, Math.PI, 14).slice(1),
    [-1.9, 0.17],
    [-2.07, 0.2],
    [-2.12, 0.27],
  ],
];

/**
 * Plan-view half outline: half width of the body as a function of z.
 * Used to taper the nose and tail.
 */
const PLAN_HALF_WIDTH = [
  [-2.17, 0.7],
  [-2.1, 0.8],
  [-1.9, 0.88],
  [-1.4, 0.92],
  [0, 0.91],
  [1.4, 0.92],
  [1.9, 0.88],
  [2.1, 0.8],
  [2.18, 0.68],
];

/** Cabin (glass) side outline, slightly inset from the body silhouette. */
const CABIN_SPANS = [
  // Base of rear window, up the rear window, over roof, down windshield
  [
    [-1.26, 0.8],
    [-1.05, 0.95],
    [-0.82, 1.13],
    [-0.56, 1.245],
    [-0.3, 1.285],
    [0.05, 1.285],
    [0.3, 1.245],
    [0.55, 1.135],
    [0.79, 0.985],
    [0.96, 0.84],
    [0.98, 0.8],
  ],
  // Bottom edge, hidden inside the body
  [[0.98, 0.8], [-1.26, 0.8]],
];

/**
 * Shut lines: thin dark grooves that separate doors, hood and trunk from the
 * rest of the body. Each entry is a polyline in (z, y) on the body side.
 */
const SHUT_LINES = {
  door: [
    [0.93, 0.87],
    [0.86, 0.66],
    [0.83, 0.42],
    [0.82, 0.2],
  ],
  doorRear: [
    [-0.5, 0.865],
    [-0.54, 0.66],
    [-0.57, 0.42],
    [-0.58, 0.2],
  ],
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Linear interpolation through a polyline of [x, y] sorted by ascending x. */
function samplePolyline(points, x) {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    if (x >= x0 && x <= x1) {
      const t = (x - x0) / (x1 - x0 || 1);
      return y0 + (y1 - y0) * t;
    }
  }
  return points[points.length - 1][1];
}

/**
 * Extrudes a side-profile shape across the car's width and orients it so the
 * profile's x axis becomes the car's Z axis and the extrusion becomes X.
 */
function extrudeSideProfile(shape, width, bevel) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: width - 2 * bevel,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel, // inset the caps so the body keeps its drawn size
    bevelSegments: 6,
    curveSegments: 12,
  });
  // ExtrudeGeometry starts at z = -bevelThickness; center it on z = 0.
  geometry.translate(0, 0, -(width - 2 * bevel) / 2);
  // Rotate so the extrusion axis (Z) becomes X and profile x becomes car Z:
  // rotateY(+90deg) maps (x, y, z) -> (z, y, -x); mirroring Z keeps front = +Z.
  geometry.rotateY(Math.PI / 2);
  geometry.scale(1, 1, -1);
  flipWinding(geometry); // mirroring flips the winding
  return geometry;
}

/** Reverses triangle winding (needed after mirroring one axis). */
function flipWinding(geometry) {
  const index = geometry.getIndex();
  if (index) {
    for (let i = 0; i < index.count; i += 3) {
      const b = index.getX(i + 1);
      index.setX(i + 1, index.getX(i + 2));
      index.setX(i + 2, b);
    }
    index.needsUpdate = true;
  } else {
    for (const attr of Object.values(geometry.attributes)) {
      const n = attr.itemSize;
      for (let i = 0; i < attr.count; i += 3) {
        for (let k = 0; k < n; k++) {
          const b = attr.array[(i + 1) * n + k];
          attr.array[(i + 1) * n + k] = attr.array[(i + 2) * n + k];
          attr.array[(i + 2) * n + k] = b;
        }
      }
      attr.needsUpdate = true;
    }
  }
}

/**
 * Narrows a body along X depending on its position along Z (plan taper) and,
 * optionally, its height (greenhouse taper toward the roof).
 */
function taperWidth(geometry, { beltY = 0.86, roofShrink = 0, inset = 0 } = {}) {
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    let factor = samplePolyline(PLAN_HALF_WIDTH, z) / BODY_HALF_WIDTH;
    if (roofShrink > 0 && y > beltY) {
      const t = THREE.MathUtils.clamp((y - beltY) / (1.31 - beltY), 0, 1);
      factor *= 1 - roofShrink * t * t;
    }
    // `inset` pulls the surface inwards by a fixed distance (for glass).
    const nx = x * factor;
    const sign = Math.sign(nx);
    pos.setX(i, sign * Math.max(0, Math.abs(nx) - inset));
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}

/** Half width of the outer body surface at (z, y), for placing side details. */
function bodyHalfWidthAt(z, y) {
  const plan = samplePolyline(PLAN_HALF_WIDTH, z);
  if (y <= 0.86) return plan;
  const t = THREE.MathUtils.clamp((y - 0.86) / (1.31 - 0.86), 0, 1);
  return plan * (1 - 0.2 * t * t);
}

// ---------------------------------------------------------------------------
// Parts
// ---------------------------------------------------------------------------

function createBody(materials) {
  const shape = shapeFromSpans(SIDE_SPANS, 8);
  const geometry = extrudeSideProfile(shape, BODY_HALF_WIDTH * 2, BEVEL);
  taperWidth(geometry, { beltY: 0.86, roofShrink: 0.2 });
  const body = new THREE.Mesh(geometry, materials.paint);
  body.name = 'body_shell';
  body.castShadow = true;
  body.receiveShadow = true;
  return body;
}

function createCabinGlass(materials) {
  const shape = shapeFromSpans(CABIN_SPANS, 10);
  // Inset: narrower than the body so it sits inside the painted frame.
  const geometry = extrudeSideProfile(shape, BODY_HALF_WIDTH * 2 - 0.12, 0.06);
  taperWidth(geometry, { beltY: 0.86, roofShrink: 0.22, inset: 0.012 });
  const glass = new THREE.Mesh(geometry, materials.glass);
  glass.name = 'glass_cabin';
  return glass;
}

/**
 * Painted roof panel: a thin slab that sits on top of the glass cabin between
 * the windshield header and the rear window, so the roof is body color and
 * the glass only shows as windows.
 */
const ROOF_SPANS = [
  // Top surface, following the roof line
  [[-0.72, 1.17], [-0.5, 1.262], [-0.3, 1.302], [0.05, 1.302], [0.26, 1.27], [0.48, 1.17]],
  // Underside, inside the glass
  [[0.48, 1.17], [-0.72, 1.17]],
];

function createRoof(materials) {
  const shape = shapeFromSpans(ROOF_SPANS, 10);
  const geometry = extrudeSideProfile(shape, BODY_HALF_WIDTH * 2 - 0.2, 0.05);
  taperWidth(geometry, { beltY: 0.86, roofShrink: 0.22 });
  const roof = new THREE.Mesh(geometry, materials.paint);
  roof.name = 'body_roof';
  roof.castShadow = true;
  return roof;
}

/** Builds a thin dark tube along a polyline on the body side (a shut line). */
function createShutLine(points, side, materials) {
  const curve = new THREE.SplineCurve(points.map(([z, y]) => new THREE.Vector2(z, y)));
  const pts = curve.getPoints(24).map((p) => {
    const x = side * (bodyHalfWidthAt(p.x, p.y) + 0.002);
    return new THREE.Vector3(x, p.y, p.x);
  });
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.005, 6, false);
  const mesh = new THREE.Mesh(tube, materials.shutline);
  mesh.name = 'trim_shut_line';
  return mesh;
}

/** A wheel: tire, rim with five twin spokes, brake disc. Axle along X. */
function createWheel(materials, side) {
  const wheel = new THREE.Group();
  wheel.name = 'wheel';

  const tire = new THREE.Mesh(
    new THREE.TorusGeometry(WHEEL_RADIUS - 0.075, 0.075, 24, 72),
    materials.tire
  );
  tire.name = 'wheel_tire';
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  wheel.add(tire);

  // Inner barrel behind the spokes.
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.27, 0.22, 48, 1, true),
    materials.rimInner
  );
  barrel.rotation.z = Math.PI / 2;
  barrel.name = 'wheel_barrel';
  wheel.add(barrel);

  // Outer lip of the rim.
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.262, 0.014, 12, 72), materials.rim);
  lip.rotation.y = Math.PI / 2;
  lip.position.x = side * 0.105;
  lip.name = 'wheel_rim_lip';
  wheel.add(lip);

  // Five pairs of spokes.
  const spokeLength = 0.25;
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + Math.PI / 2;
    for (const offset of [-0.03, 0.03]) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.03, spokeLength, 0.04), materials.rim);
      const r = spokeLength / 2 + 0.035;
      spoke.position.set(
        side * 0.09,
        Math.cos(angle) * r - Math.sin(angle) * offset,
        Math.sin(angle) * r + Math.cos(angle) * offset
      );
      spoke.rotation.x = -angle;
      spoke.name = 'wheel_rim_spoke';
      wheel.add(spoke);
    }
  }

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 32), materials.rim);
  hub.rotation.z = Math.PI / 2;
  hub.position.x = side * 0.095;
  hub.name = 'wheel_rim_hub';
  wheel.add(hub);

  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 48), materials.brake);
  disc.rotation.z = Math.PI / 2;
  disc.position.x = side * 0.03;
  disc.name = 'wheel_brake_disc';
  wheel.add(disc);

  return wheel;
}

function box(w, h, d, material, name) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.name = name;
  return mesh;
}

/** Rounded light bar used for headlights and tail lights. */
function lightBar(width, height, depth, material, name) {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(height / 2, width - height, 6, 16), material);
  mesh.rotation.z = Math.PI / 2; // lay the capsule along X
  mesh.scale.z = depth / height;
  mesh.name = name;
  return mesh;
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

/**
 * Builds the default car.
 *
 * @param {object} materials materials created by paint.js
 * @returns {THREE.Group} the car, centered on the origin with its wheels on y = 0
 */
export function createProceduralCar(materials) {
  const car = new THREE.Group();
  car.name = 'default_coupe';

  car.add(createBody(materials));
  car.add(createCabinGlass(materials));
  car.add(createRoof(materials));

  // Shut lines on both sides.
  for (const side of [-1, 1]) {
    for (const line of Object.values(SHUT_LINES)) {
      car.add(createShutLine(line, side, materials));
    }
  }

  // Door handles.
  for (const side of [-1, 1]) {
    const handle = box(0.02, 0.025, 0.14, materials.trim, 'trim_door_handle');
    const z = 0.62;
    const y = 0.76;
    handle.position.set(side * (bodyHalfWidthAt(z, y) + 0.005), y, z);
    car.add(handle);
  }

  // Wheels.
  for (const [x, z, side] of [
    [WHEEL_X, AXLE_FRONT, 1],
    [-WHEEL_X, AXLE_FRONT, -1],
    [WHEEL_X, AXLE_REAR, 1],
    [-WHEEL_X, AXLE_REAR, -1],
  ]) {
    const wheel = createWheel(materials, side);
    wheel.position.set(x, WHEEL_RADIUS, z);
    car.add(wheel);
  }

  // Lower trim: front splitter, side skirts, rear diffuser.
  const splitter = box(1.5, 0.05, 0.28, materials.trim, 'trim_front_splitter');
  splitter.position.set(0, 0.17, 2.02);
  car.add(splitter);

  for (const side of [-1, 1]) {
    const skirt = box(0.05, 0.06, 1.7, materials.trim, 'trim_side_skirt');
    skirt.position.set(side * 0.9, 0.17, 0);
    car.add(skirt);
  }

  const diffuser = box(1.4, 0.1, 0.2, materials.trim, 'trim_rear_diffuser');
  diffuser.position.set(0, 0.2, -2.06);
  car.add(diffuser);

  // Headlights: slim LED strips on the nose, angled back toward the fenders.
  for (const side of [-1, 1]) {
    const head = lightBar(0.42, 0.055, 0.04, materials.headlight, 'light_headlight');
    head.position.set(side * 0.44, 0.6, 2.135);
    head.rotation.y = side * -0.35;
    car.add(head);
  }

  // Tail lights: a full-width LED strip across the rear.
  const tail = lightBar(1.35, 0.045, 0.03, materials.taillight, 'light_taillight');
  tail.position.set(0, 0.66, -2.155);
  car.add(tail);

  // Front grille.
  const grille = box(0.72, 0.16, 0.03, materials.trim, 'trim_front_grille');
  grille.position.set(0, 0.36, 2.15);
  car.add(grille);

  // Side mirrors on short stalks.
  for (const side of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), materials.paint);
    mirror.scale.set(1.4, 0.62, 0.85);
    mirror.position.set(side * 0.93, 0.93, 0.74);
    mirror.name = 'body_mirror';
    mirror.castShadow = true;
    car.add(mirror);

    const stalk = box(0.12, 0.025, 0.04, materials.trim, 'trim_mirror_stalk');
    stalk.position.set(side * 0.84, 0.9, 0.74);
    car.add(stalk);
  }

  return car;
}
