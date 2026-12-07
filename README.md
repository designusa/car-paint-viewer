# Car Paint Viewer

A small, open source **three.js** studio for trying car paint colors and finishes on a 3D car in the browser. No build step, no assets to download: the default car is generated in code.

![Car Paint Viewer screenshot](docs/screenshot.png)

Built by [Hoss Design USA](https://hossdesignusa.com), a product design and prototype studio in Fort Lauderdale, Florida that designs custom car and truck body kits and the [widebody-kit.com](https://widebody-kit.com) 3D configurator.

## Features

- **Studio lighting** from three.js `RoomEnvironment`, baked into an environment map with PMREM. There are no large HDR files.
- **Realistic car paint** using `MeshPhysicalMaterial` with a clear coat layer.
- **Paint presets:** Solid, Metallic, Pearl, Matte and Chrome.
- **Color picker** and quick color swatches for the body.
- **Material sliders** for metalness, roughness and clearcoat.
- **Wheel color** picker for the rims.
- **Orbit controls** with damping, plus an auto-rotate toggle and reset view.
- **Ground shadow:** soft shadow maps plus a contact shadow under the car.
- **Screenshot** button that saves the current view as a PNG.
- **Load your own model:** drag and drop, or use the file picker, for `.glb` and `.gltf` files (including Draco-compressed files and multi-file `.gltf` with separate `.bin` and texture files).
- **Mobile friendly** layout with a bottom sheet for the controls.

## Run it

You only need a static web server, because browsers do not load ES modules from `file://` URLs.

```bash
git clone https://github.com/designusa/car-paint-viewer.git
cd car-paint-viewer
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

three.js (pinned to `0.182.0`) is loaded from the jsDelivr CDN through an import map in `index.html`, so there is nothing to install. An internet connection is needed the first time the page loads.

## Load your own model

Drag a `.glb` file onto the page, or click **Load .glb / .gltf**. If your model is a `.gltf` that references a `.bin` file or textures, select or drop all of those files together.

The viewer scales and centers the model so it fits the studio, then decides which meshes get the paint:

1. Meshes whose mesh or material name contains **`body`** or **`paint`** (for example `body_shell`, `CarPaint`).
2. If none match: meshes named like painted panels, such as **`hood`**, **`bonnet`**, **`door`**, **`fender`**, **`quarter`**, **`roof`**, **`bumper`**, **`trunk`**, **`tailgate`** or **`panel`**. Names that also mention trim, glass, lights, wheels or the interior are skipped.
3. If still nothing matches: the **largest mesh** that is not glass, a light, a wheel, a tire or interior.

**Wheels:** meshes named **`rim`**, **`alloy`**, **`wheel`** or **`wheel_rim`** get the wheel color, unless the name says `tire` or `tyre`.

Tip: name the painted meshes `body_...` and the rims `wheel_rim_...` in your 3D software and the viewer will pick them up automatically.

## Project structure

```
car-paint-viewer/
├── index.html        Page, import map for three.js
├── style.css         Dark UI, desktop panel and mobile bottom sheet
├── favicon.svg
├── js/
│   ├── main.js       Entry point: wires everything together
│   ├── scene.js      Renderer, camera, controls, studio lighting, ground, screenshot
│   ├── car.js        The default procedural coupe
│   ├── profile.js    Helpers for smooth 2D outlines used by car.js
│   ├── paint.js      Materials, paint presets and paint state
│   ├── loader.js     Loading .glb/.gltf files and detecting body/wheel meshes
│   └── ui.js         Control panel
└── docs/
    └── screenshot.png
```

### How the default car is made

The car is a generic, stylized two-door coupe with no logos or brand cues.

1. A **side silhouette**, including the wheel arches, is drawn as a 2D outline and extruded across the width of the car. The bevel on the extrusion is offset inwards so the wheel arches keep their shape.
2. The body is then **tapered** toward the nose and tail using a plan-view outline, and the greenhouse narrows toward the roof.
3. The **cabin** is a separate dark glass shape with a painted roof panel on top. Wheels, shut lines, lights, grille and mirrors are added as details.

## Roadmap

- More default body styles (sedan, pickup truck, SUV)
- Carbon fiber, satin and color-shift finishes
- Save and share a paint configuration via URL
- Environment presets (studio, outdoor, showroom)
- Export the painted model as `.glb`

Ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE) © 2026 Hoss Design USA.

three.js is MIT licensed and loaded from the jsDelivr CDN.

## Links

- [widebody-kit.com](https://widebody-kit.com): 3D widebody kit configurator
- [hossdesignusa.com](https://hossdesignusa.com): Hoss Design USA
