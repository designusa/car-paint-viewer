/**
 * profile.js: small helpers for drawing smooth 2D outlines (side profiles)
 */

import * as THREE from 'three';

/**
 * Smooths a list of spans into one polyline. Each span is a list of [x, y]
 * key points; points inside a span are interpolated with a centripetal
 * Catmull-Rom spline, while the shared point between two spans stays a corner.
 *
 * @param {Array<Array<[number, number]>>} spans
 * @param {number} samplesPerSegment samples between two neighboring key points
 * @returns {THREE.Vector2[]}
 */
export function sampleSpans(spans, samplesPerSegment = 10) {
  const out = [];
  spans.forEach((span, spanIndex) => {
    const curve = new THREE.SplineCurve(span.map(([x, y]) => new THREE.Vector2(x, y)));
    curve.curveType = 'centripetal';
    const pts = curve.getPoints((span.length - 1) * samplesPerSegment);
    out.push(...(spanIndex === 0 ? pts : pts.slice(1)));
  });
  return out;
}

/** Builds a THREE.Shape from spans (see sampleSpans). */
export function shapeFromSpans(spans, samplesPerSegment = 10) {
  return new THREE.Shape(sampleSpans(spans, samplesPerSegment));
}

/**
 * Points of a circular arc from angle a0 to a1 (radians).
 * 0 = +X, PI/2 = +Y.
 */
export function arcPoints(cx, cy, r, a0, a1, count = 6) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const a = a0 + ((a1 - a0) * i) / (count - 1);
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}
