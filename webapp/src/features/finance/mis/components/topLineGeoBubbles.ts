// Copyright (c) 2026 WSO2 LLC. (https://www.wso2.com).
//
// WSO2 LLC. licenses this file to you under the Apache License,
// Version 2.0 (the "License"); you may not use this file except
// in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing,
// software distributed under the License is distributed on an
// "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.


import { formatCompactUsd, type GeoCountry } from "./topLineGeoSpread";

// The map's arithmetic apart from the geometry library: how big a bubble is, which
// countries cannot be placed, and the box a region zooms to. Ported from the MIS
// app's `CustomerGeoMap`.

/** A 2:1 plate carrée box, the shape an equirectangular world wants. */
export const VIEW_WIDTH = 800;
export const VIEW_HEIGHT = 400;
export const MAX_RADIUS = 26;
/** Small enough to read as a dot, big enough to hover. */
export const MIN_RADIUS = 2.5;
/** Margin so a region's edge bubbles and coastline are not cropped by the SVG. */
export const ZOOM_MARGIN = 24;
/**
 * A region's fitted extent never shrinks below this half-span in degrees, so one or
 * two customer countries still zoom to a neighbourhood rather than a single point
 * with no geography around it.
 */
export const MIN_HALF_SPAN_LNG = 12;
export const MIN_HALF_SPAN_LAT = 10;

const MAX_UNPLACED_LISTED = 6;

type Point = readonly [number, number];

/** Area proportional to ARR, so a bubble twice as wide is four times the revenue. */
export const bubbleRadius = (arr: number, maxArr: number): number =>
  Math.max(MIN_RADIUS, MAX_RADIUS * Math.sqrt(arr / maxArr));

export interface Bubble extends GeoCountry {
  x: number;
  y: number;
  r: number;
}

/**
 * Puts each country that earns ARR on the map, largest first so the small bubbles
 * land on top and stay hoverable. A country with no place on the atlas, or one the
 * projection cannot place, is reported: its ARR is real either way.
 */
export function placeBubbles(
  countries: readonly GeoCountry[],
  locate: (country: string) => Point | null,
  project: (point: Point) => [number, number] | null,
): { bubbles: Bubble[]; unplaced: GeoCountry[] } {
  const earning = countries.filter((entry) => entry.arr > 0);
  const maxArr = earning.reduce((max, entry) => Math.max(max, entry.arr), 0);
  const bubbles: Bubble[] = [];
  const unplaced: GeoCountry[] = [];

  for (const entry of earning) {
    const point = locate(entry.country);
    const placed = point ? project(point) : null;
    if (!placed || !Number.isFinite(placed[0]) || !Number.isFinite(placed[1])) {
      unplaced.push(entry);
      continue;
    }
    bubbles.push({ ...entry, x: placed[0], y: placed[1], r: bubbleRadius(entry.arr, maxArr) });
  }

  return { bubbles: bubbles.sort((a, b) => b.r - a.r), unplaced: unplaced.sort((a, b) => b.arr - a.arr) };
}

export function unplacedSentence(unplaced: readonly GeoCountry[]): string {
  const listed = unplaced
    .slice(0, MAX_UNPLACED_LISTED)
    .map((entry) => `${entry.country} (${formatCompactUsd(entry.arr)})`)
    .join(", ");
  const more = unplaced.length > MAX_UNPLACED_LISTED ? ", …" : "";
  return `Not on the map (${unplaced.length}): ${listed}${more} — the country name has no match in the atlas. Their ARR is still counted in the table above.`;
}

/**
 * Two opposite corners of the box a region's countries zoom to, as [lng, lat].
 * For an equirectangular projection two corners fully define the box, so nothing
 * more is needed to fit it. Null when no country resolves.
 */
export function zoomCorners(points: readonly Point[]): [[number, number], [number, number]] | null {
  if (points.length === 0) return null;
  const lngs = points.map(([lng]) => lng);
  const lats = points.map(([, lat]) => lat);
  const centerLng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
  const centerLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const halfSpanLng = Math.max(MIN_HALF_SPAN_LNG, (Math.max(...lngs) - Math.min(...lngs)) / 2);
  const halfSpanLat = Math.max(MIN_HALF_SPAN_LAT, (Math.max(...lats) - Math.min(...lats)) / 2);
  return [
    [centerLng - halfSpanLng, centerLat - halfSpanLat],
    [centerLng + halfSpanLng, centerLat + halfSpanLat],
  ];
}
