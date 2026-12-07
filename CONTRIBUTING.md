# Contributing

Thanks for your interest in Car Paint Viewer! Contributions are welcome.

## Getting started

1. Fork the repository and clone your fork.
2. Start a local server in the project folder:
   ```bash
   python3 -m http.server 8000
   ```
3. Open <http://localhost:8000> in your browser. There is no build step.

## Making changes

- Keep the code in plain ES modules with no build step or bundler.
- Keep three.js on the pinned CDN version in `index.html`. If you upgrade it, update the version in the import map **and** the Draco decoder path in `js/loader.js`.
- Keep the default car free of logos and brand-specific design cues.
- Add short comments that explain *why* something is done, especially for the procedural geometry.
- Test on a desktop browser and a narrow (mobile) window, and check the browser console for errors.

## Ideas

See the roadmap in the [README](README.md#roadmap). Open an issue to discuss bigger changes before you start.

## Pull requests

- Describe what changed and why.
- Include a screenshot for visual changes.

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
