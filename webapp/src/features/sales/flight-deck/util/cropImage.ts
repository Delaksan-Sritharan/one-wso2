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

import type { CropSizing } from "../api/flightDeckTypes";

// The crop is the part of a banner picture to keep, in the picture's own pixels; this turns a drag and zoom into it and back.

export interface Frame {
  boxWidth: number;
  boxHeight: number;
  imageWidth: number;
  imageHeight: number;
}

export interface View {
  zoom: number;
  dx: number;
  dy: number;
}

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 3;

const positive = (n: number): boolean => Number.isFinite(n) && n > 0;
export const validFrame = (f: Frame): boolean => positive(f.boxWidth) && positive(f.boxHeight) && positive(f.imageWidth) && positive(f.imageHeight);

/** The size of one picture pixel on screen at zoom 1 (the picture is as wide as the frame). */
const baseScale = (f: Frame): number => f.boxWidth / f.imageWidth;

export const scaleOf = (f: Frame, zoom: number): number => baseScale(f) * zoom;

/** The view moved back so the frame stays on the picture (a picture shorter than the frame stays centred), and the zoom kept in range. */
export function clampView(f: Frame, v: View): View {
  const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number.isFinite(v.zoom) ? v.zoom : ZOOM_MIN));
  const s = scaleOf(f, zoom);
  const maxX = Math.max(0, (f.imageWidth * s - f.boxWidth) / 2);
  const maxY = Math.max(0, (f.imageHeight * s - f.boxHeight) / 2);
  const within = (n: number, max: number) => Math.min(max, Math.max(-max, Number.isFinite(n) ? n : 0));
  return { zoom, dx: within(v.dx, maxX), dy: within(v.dy, maxY) };
}

/** The thinnest strip a banner can be cropped to, as wide as it is tall times this. */
export const MIN_FRAME_ASPECT = 6;

/** The frame is as wide as the box; its height runs from a thin strip (fraction 0) to the whole picture (fraction 1, the start). */
export function frameHeightOf(boxWidth: number, imageWidth: number, imageHeight: number, fraction: number): number {
  const whole = (boxWidth * imageHeight) / imageWidth;
  const thin = Math.min(whole, boxWidth / MIN_FRAME_ASPECT);
  const f = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 1));
  return thin + f * (whole - thin);
}

/** Where on that run a saved crop's shape lies, so the editor opens with the frame as it was left; 1 (the whole picture) when there is no crop. */
export function fractionOfCrop(crop: CropSizing | null | undefined, boxWidth: number, imageWidth: number, imageHeight: number): number {
  if (!positive(boxWidth) || !positive(imageWidth) || !positive(imageHeight) || !validCrop(crop, imageWidth, imageHeight)) return 1;
  const whole = (boxWidth * imageHeight) / imageWidth;
  const thin = Math.min(whole, boxWidth / MIN_FRAME_ASPECT);
  if (whole <= thin) return 1;
  return Math.min(1, Math.max(0, ((boxWidth * crop.height) / crop.width - thin) / (whole - thin)));
}

/** A crop that keeps everything is no crop: the page then shows the picture as it is. */
export const isWholePicture = (crop: CropSizing, imageWidth: number, imageHeight: number): boolean => crop.width >= imageWidth - 1 && crop.height >= imageHeight - 1;

export function cropOf(f: Frame, view: View): CropSizing {
  const v = clampView(f, view);
  const s = scaleOf(f, v.zoom);
  const width = f.boxWidth / s;
  const height = f.boxHeight / s;
  // A picture shorter than the frame leaves part of the frame empty: the crop is then the whole height.
  const w = Math.min(width, f.imageWidth);
  const h = Math.min(height, f.imageHeight);
  return {
    x: Math.round(Math.max(0, f.imageWidth / 2 - v.dx / s - width / 2)),
    y: Math.round(Math.max(0, f.imageHeight / 2 - v.dy / s - height / 2)),
    width: Math.round(w),
    height: Math.round(h),
  };
}

export function validCrop(crop: CropSizing | null | undefined, imageWidth: number, imageHeight: number): crop is CropSizing {
  if (!crop || ![crop.x, crop.y, crop.width, crop.height].every((n) => typeof n === "number" && Number.isFinite(n))) return false;
  return crop.width >= 1 && crop.height >= 1 && crop.x >= 0 && crop.y >= 0 && crop.x + crop.width <= imageWidth + 1 && crop.y + crop.height <= imageHeight + 1;
}

export function viewOf(f: Frame, crop: CropSizing | null | undefined): View {
  if (!validFrame(f) || !validCrop(crop, f.imageWidth, f.imageHeight)) return { zoom: ZOOM_MIN, dx: 0, dy: 0 };
  const s = f.boxWidth / crop.width;
  const zoom = s / baseScale(f);
  return clampView(f, { zoom, dx: (f.imageWidth / 2 - (crop.x + crop.width / 2)) * s, dy: (f.imageHeight / 2 - (crop.y + crop.height / 2)) * s });
}
