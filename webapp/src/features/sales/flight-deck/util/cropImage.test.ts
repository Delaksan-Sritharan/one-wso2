import { describe, expect, it } from "vitest";
import { clampView, cropOf, fractionOfCrop, frameHeightOf, isWholePicture, MIN_FRAME_ASPECT, validCrop, viewOf, ZOOM_MAX, type Frame } from "./cropImage";

// A 1000 x 500 picture under a 400 x 200 frame: the picture is as wide as the frame at zoom 1 (one picture pixel is 0.4 on screen).
const frame: Frame = { boxWidth: 400, boxHeight: 200, imageWidth: 1000, imageHeight: 500 };

describe("the part of the picture the box shows", () => {
  it("is the whole picture at zoom 1 with no move", () => {
    expect(cropOf(frame, { zoom: 1, dx: 0, dy: 0 })).toEqual({ x: 0, y: 0, width: 1000, height: 500 });
  });
  it("is the middle half when zoomed in twice", () => {
    expect(cropOf(frame, { zoom: 2, dx: 0, dy: 0 })).toEqual({ x: 250, y: 125, width: 500, height: 250 });
  });
  it("follows a drag, and never leaves the picture", () => {
    // Dragging the picture 80 px to the right shows the part to the left of the middle.
    expect(cropOf(frame, { zoom: 2, dx: 80, dy: 0 })).toMatchObject({ x: 150, width: 500 });
    expect(cropOf(frame, { zoom: 2, dx: 9999, dy: -9999 })).toEqual({ x: 0, y: 250, width: 500, height: 250 });
  });
  it("is the whole height of a picture that is shorter than the frame", () => {
    const flat: Frame = { boxWidth: 400, boxHeight: 200, imageWidth: 1000, imageHeight: 200 };
    expect(cropOf(flat, { zoom: 1, dx: 0, dy: 50 })).toEqual({ x: 0, y: 0, width: 1000, height: 200 });
  });
  it("keeps the zoom in its range and ignores a move that is not a number", () => {
    expect(clampView(frame, { zoom: 99, dx: NaN, dy: 0 })).toEqual({ zoom: ZOOM_MAX, dx: 0, dy: 0 });
    expect(clampView(frame, { zoom: 0, dx: 5, dy: 5 })).toEqual({ zoom: 1, dx: 0, dy: 0 });
  });
});

describe("showing a stored crop again", () => {
  it("gives back the view it came from", () => {
    const view = { zoom: 2, dx: 80, dy: -20 };
    expect(viewOf(frame, cropOf(frame, view))).toEqual(clampView(frame, view));
  });
  it("falls back to the plain view for a crop that is not a part of the picture", () => {
    const plain = { zoom: 1, dx: 0, dy: 0 };
    expect(viewOf(frame, null)).toEqual(plain);
    expect(viewOf(frame, { x: 900, y: 0, width: 500, height: 250 })).toEqual(plain);
    expect(viewOf(frame, { x: -5, y: 0, width: 500, height: 250 })).toEqual(plain);
  });
});

describe("validCrop", () => {
  it("wants whole positive sizes inside the picture", () => {
    expect(validCrop({ x: 0, y: 0, width: 1000, height: 500 }, 1000, 500)).toBe(true);
    expect(validCrop({ x: 0, y: 0, width: 0, height: 500 }, 1000, 500)).toBe(false);
    expect(validCrop({ x: 0, y: 0, width: 1200, height: 500 }, 1000, 500)).toBe(false);
    expect(validCrop(undefined, 1000, 500)).toBe(false);
  });
});

describe("the height of the frame", () => {
  it("starts as the whole picture, and runs down to a thin strip", () => {
    expect(frameHeightOf(600, 1200, 800, 1)).toBe(400);
    expect(frameHeightOf(600, 1200, 800, 0)).toBeCloseTo(600 / MIN_FRAME_ASPECT, 5);
    expect(frameHeightOf(600, 1200, 800, 0.5)).toBeCloseTo((400 + 100) / 2, 5);
  });

  it("is never taller than the whole picture, and a picture already thinner than a strip has only itself", () => {
    expect(frameHeightOf(600, 3000, 300, 0)).toBe(60);
    expect(frameHeightOf(600, 3000, 300, 1)).toBe(60);
    expect(frameHeightOf(600, 1200, 800, 5)).toBe(400);
    expect(frameHeightOf(600, 1200, 800, -3)).toBeCloseTo(100, 5);
  });

  it("is found again from a saved crop, so the editor opens as it was left, and is the whole picture with no crop", () => {
    const crop = { x: 0, y: 100, width: 1200, height: 300 };
    expect(frameHeightOf(600, 1200, 800, fractionOfCrop(crop, 600, 1200, 800))).toBeCloseTo(150, 5);
    expect(fractionOfCrop(null, 600, 1200, 800)).toBe(1);
    expect(fractionOfCrop({ x: 0, y: 0, width: 5000, height: 5 }, 600, 1200, 800)).toBe(1);
    expect(fractionOfCrop(crop, 600, 3000, 300)).toBe(1);
  });

  it("calls a crop that keeps everything no crop", () => {
    expect(isWholePicture({ x: 0, y: 0, width: 1200, height: 800 }, 1200, 800)).toBe(true);
    expect(isWholePicture({ x: 0, y: 0, width: 1199, height: 799 }, 1200, 800)).toBe(true);
    expect(isWholePicture({ x: 0, y: 0, width: 1200, height: 600 }, 1200, 800)).toBe(false);
    expect(isWholePicture({ x: 10, y: 0, width: 1100, height: 800 }, 1200, 800)).toBe(false);
  });

  it("gives a crop of the frame's own shape at any zoom", () => {
    const h = frameHeightOf(600, 1200, 800, 0.4);
    const f: Frame = { boxWidth: 600, boxHeight: h, imageWidth: 1200, imageHeight: 800 };
    for (const zoom of [1, 1.7, 3]) {
      const c = cropOf(f, { zoom, dx: 0, dy: 0 });
      expect(c.width / c.height).toBeCloseTo(600 / h, 1);
    }
  });
});
