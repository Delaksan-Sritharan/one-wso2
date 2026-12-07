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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createEvent, fireEvent, render, screen } from "@testing-library/react";
import ImageCropper from "./ImageCropper";

const onChange = vi.fn();

beforeEach(() => {
  onChange.mockReset();
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
});
afterEach(() => vi.restoreAllMocks());

const loaded = (width = 1200, height = 800, value: { x: number; y: number; width: number; height: number } | null = null) => {
  const view = render(<ImageCropper src="https://img.example.com/a.png" value={value} onChange={onChange} />);
  const img = view.container.querySelector("img") as HTMLImageElement;
  Object.defineProperty(img, "naturalWidth", { value: width, configurable: true });
  Object.defineProperty(img, "naturalHeight", { value: height, configurable: true });
  fireEvent.load(img);
  return screen.getByRole("group", { name: /arrow keys/ });
};

describe("positioning the crop by keyboard", () => {
  it("can be reached by keyboard and says so", () => {
    expect(loaded()).toHaveAttribute("tabindex", "0");
  });

  it("moves the picture with the arrow keys, further with Shift, and does nothing for other keys", () => {
    const box = loaded();
    const zoomIn = screen.getByRole("slider", { name: "Zoom the picture" });
    fireEvent.change(zoomIn, { target: { value: "2" } });
    onChange.mockClear();
    fireEvent.keyDown(box, { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledTimes(1);
    const first = onChange.mock.calls[0][0];
    fireEvent.keyDown(box, { key: "ArrowRight", shiftKey: true });
    const second = onChange.mock.calls[1][0];
    expect(second.x).not.toBe(first.x);
    onChange.mockClear();
    fireEvent.keyDown(box, { key: "a" });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("stops the page from scrolling when an arrow key moves the picture", () => {
    const box = loaded();
    fireEvent.change(screen.getByRole("slider", { name: "Zoom the picture" }), { target: { value: "2" } });
    const event = createEvent.keyDown(box, { key: "ArrowDown" });
    fireEvent(box, event);
    expect(event.defaultPrevented).toBe(true);
  });
});

describe("the height of the frame", () => {
  it("starts on the whole picture: nothing is cropped until the height or the zoom is changed", () => {
    loaded();
    expect(screen.getByRole("slider", { name: "Height of the banner" })).toHaveValue("1");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("makes a thin strip of the full width when the height is lowered, and the whole picture again when it is put back", () => {
    loaded();
    const height = screen.getByRole("slider", { name: "Height of the banner" });
    fireEvent.change(height, { target: { value: "0" } });
    expect(onChange).toHaveBeenLastCalledWith({ x: 0, y: 300, width: 1200, height: 200 });
    fireEvent.change(height, { target: { value: "1" } });
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("keeps the frame's shape when it is zoomed, and calls zooming all the way out no crop", () => {
    loaded();
    fireEvent.change(screen.getByRole("slider", { name: "Height of the banner" }), { target: { value: "0" } });
    fireEvent.change(screen.getByRole("slider", { name: "Zoom the picture" }), { target: { value: "2" } });
    const zoomed = onChange.mock.calls[onChange.mock.calls.length - 1][0];
    expect(zoomed.width / zoomed.height).toBeCloseTo(6, 1);
    expect(zoomed.width).toBe(600);
  });

  it("starts a reset at the whole picture", () => {
    loaded();
    fireEvent.change(screen.getByRole("slider", { name: "Height of the banner" }), { target: { value: "0" } });
    onChange.mockClear();
    fireEvent.change(screen.getByRole("slider", { name: "Height of the banner" }), { target: { value: "1" } });
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});

describe("a very tall picture", () => {
  it("can still be the whole picture: the frame is narrower, so the whole of it fits, and putting the height back is no crop", () => {
    loaded(1000, 3000);
    const height = screen.getByRole("slider", { name: "Height of the banner" });
    fireEvent.change(height, { target: { value: "0" } });
    const strip = onChange.mock.calls[onChange.mock.calls.length - 1][0];
    expect(strip.width).toBe(1000);
    expect(strip.width / strip.height).toBeCloseTo(6, 1);
    fireEvent.change(height, { target: { value: "1" } });
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("has no dead zone: just under the top of the slider already crops a little", () => {
    loaded(1000, 3000);
    fireEvent.change(screen.getByRole("slider", { name: "Height of the banner" }), { target: { value: "0.95" } });
    const crop = onChange.mock.calls[onChange.mock.calls.length - 1][0];
    expect(crop).not.toBeNull();
    expect(crop.height).toBeLessThan(3000);
    expect(crop.height).toBeGreaterThan(2000);
  });
});

describe("reopening a saved crop", () => {
  const last = () => onChange.mock.calls[onChange.mock.calls.length - 1][0];

  it("keeps the shape of a crop the slider could not make: a very wide picture zoomed in, as the earlier editor saved it", () => {
    const box = loaded(3000, 300, { x: 750, y: 0, width: 1500, height: 300 });
    fireEvent.keyDown(box, { key: "ArrowRight" });
    expect(last().width).toBe(1500);
    expect(last().height).toBe(300);
  });

  it("keeps the shape of an ordinary saved crop too", () => {
    const box = loaded(1200, 800, { x: 0, y: 100, width: 1200, height: 300 });
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(last().width).toBe(1200);
    expect(last().height).toBe(300);
  });

  it("keeps that shape when the editor is resized, wider or narrower, not the height it had in pixels", () => {
    const observers: (() => void)[] = [];
    vi.stubGlobal("ResizeObserver", class { constructor(cb: () => void) { observers.push(cb); } observe() {} unobserve() {} disconnect() {} });
    try {
      const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get");
      width.mockReturnValue(320);
      const box = loaded(4096, 512, { x: 1024, y: 0, width: 2048, height: 512 });
      width.mockReturnValue(512);
      act(() => observers.forEach((cb) => cb()));
      fireEvent.keyDown(box, { key: "ArrowRight" });
      expect(last().width).toBe(2048);
      expect(last().height).toBe(512);
      width.mockReturnValue(300);
      act(() => observers.forEach((cb) => cb()));
      fireEvent.keyDown(box, { key: "ArrowLeft" });
      expect(last().height / last().width).toBeCloseTo(0.25, 2);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("lets go of the kept shape as soon as the Height slider is used", () => {
    loaded(3000, 300, { x: 750, y: 0, width: 1500, height: 300 });
    fireEvent.change(screen.getByRole("slider", { name: "Height of the banner" }), { target: { value: "0.5" } });
    expect(last().height).toBe(150);
  });

  it("still opens a picture with no saved crop as the whole picture", () => {
    loaded(3000, 300);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("slider", { name: "Height of the banner" })).toHaveValue("1");
  });
});

