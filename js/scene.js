/**
 * scene.js: renderer, camera, controls, studio lighting and the ground.
 *
 * Lighting uses three.js' RoomEnvironment baked into a PMREM environment map.
 * That gives soft, studio-like reflections on the paint without downloading
 * any HDR files. Two directional lights add a key highlight and soft shadows.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export class Viewer {
  constructor(container) {
    this.container = container;

    // Renderer. preserveDrawingBuffer lets the screenshot button read pixels
    // from the canvas after the frame has been presented.
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = createStudioBackground();

    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    this.defaultCameraPosition = new THREE.Vector3(4.3, 1.6, 4.9);
    this.defaultTarget = new THREE.Vector3(0, 0.62, 0);
    this.camera.position.copy(this.defaultCameraPosition);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(this.defaultTarget);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 14;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.03; // never go below the floor
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 1.2;

    this.setupEnvironment();
    this.setupLights();
    this.setupGround();

    // The car (default or loaded) lives in this group.
    this.carRoot = new THREE.Group();
    this.carRoot.name = 'car_root';
    this.scene.add(this.carRoot);

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /** Studio reflections from RoomEnvironment (no external files). */
  setupEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(room, 0.04).texture;
    room.dispose?.();
    pmrem.dispose();
  }

  setupLights() {
    // Key light: casts the main shadow.
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(4, 7, 3);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -4;
    key.shadow.camera.right = 4;
    key.shadow.camera.top = 4;
    key.shadow.camera.bottom = -4;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 20;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 6;
    this.scene.add(key);

    // Fill light from the opposite side, no shadows.
    const fill = new THREE.DirectionalLight(0xdfe8ff, 0.35);
    fill.position.set(-5, 3, -4);
    this.scene.add(fill);
  }

  /**
   * Ground: a large shadow-catching plane (only the shadows are visible) plus
   * a soft "contact" blob under the car made from a radial gradient texture.
   */
  setupGround() {
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.ShadowMaterial({ opacity: 0.38 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.001;
    shadowPlane.receiveShadow = true;
    this.scene.add(shadowPlane);

    const blob = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 3.4),
      new THREE.MeshBasicMaterial({
        map: createRadialShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.85,
      })
    );
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.0002;
    this.scene.add(blob);

    // A subtle backdrop disc that fades the floor into the background.
    // Soft ground shading: a radial gradient that darkens toward the horizon so
    // the floor blends into the background without a visible edge.
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(30, 96),
      new THREE.MeshBasicMaterial({
        map: createGroundTexture(),
        transparent: true,
        depthWrite: false,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.0005;
    this.scene.add(floor);
  }

  /** Replaces the current car with a new one. */
  setCar(car) {
    if (this.currentCar) {
      this.carRoot.remove(this.currentCar);
    }
    this.currentCar = car;
    this.carRoot.add(car);
  }

  resetCamera() {
    this.camera.position.copy(this.defaultCameraPosition).sub(this.defaultTarget)
      .multiplyScalar(this.fitFactor ?? 1).add(this.defaultTarget);
    this.controls.target.copy(this.defaultTarget);
    this.controls.update();
  }

  setAutoRotate(on) {
    this.controls.autoRotate = on;
  }

  resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.fitCameraToAspect();
    this.camera.updateProjectionMatrix();
  }

  /**
   * On narrow (portrait) screens the horizontal field of view shrinks, so the
   * camera is pulled back along its viewing direction to keep the whole car
   * in frame. The orbit distance limits are scaled the same way.
   */
  fitCameraToAspect() {
    const referenceAspect = 1.4;
    const factor = this.camera.aspect < referenceAspect ? referenceAspect / this.camera.aspect : 1;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const baseDistance = this.baseDistance ?? offset.length();
    // Keep the user's zoom relative to the previous fit.
    const previousFactor = this.fitFactor ?? 1;
    const relative = offset.length() / (baseDistance * previousFactor);
    this.baseDistance = baseDistance;
    this.fitFactor = factor;
    offset.setLength(baseDistance * factor * relative);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.minDistance = 2.5 * factor;
    this.controls.maxDistance = 14 * factor;
  }

  start() {
    this.renderer.setAnimationLoop(() => {
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    });
  }

  /**
   * Renders the current view to a PNG and downloads it.
   * The pixel ratio is raised for the capture so the image is crisp.
   */
  screenshot(filename = 'car-paint.png') {
    const previousRatio = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(Math.max(previousRatio, 2));
    this.resize();
    this.renderer.render(this.scene, this.camera);

    this.renderer.domElement.toBlob((blob) => {
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      this.renderer.setPixelRatio(previousRatio);
      this.resize();
    }, 'image/png');
  }
}

/** Radial gradient (dark center, transparent edge) used as a contact shadow. */
function createRadialShadowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.75)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.45)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Vertical gradient backdrop: lighter behind the car, dark at top and bottom. */
function createStudioBackground() {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#0b0c0f');
  g.addColorStop(0.45, '#1b1e25');
  g.addColorStop(0.62, '#23272f');
  g.addColorStop(1, '#0d0e12');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 512);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Radial gradient on the ground: a slightly lighter pool in the middle. */
function createGroundTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(58, 63, 73, 0.9)');
  g.addColorStop(0.25, 'rgba(40, 44, 52, 0.75)');
  g.addColorStop(0.6, 'rgba(22, 24, 29, 0.35)');
  g.addColorStop(1, 'rgba(13, 14, 18, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
