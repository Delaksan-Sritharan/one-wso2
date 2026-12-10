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

import { afterEach, describe, expect, it, vi } from "vitest";

// Whether Novera's preview flag is on, per test. The registry reads it as it
// loads, so each test loads a fresh copy.
const flag = vi.hoisted(() => ({ on: false }));
vi.mock("@config/previewFeatures", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@config/previewFeatures")>()),
  isPreviewEnabled: (feature: string) => feature === "novera" && flag.on,
}));

async function loadRegistry() {
  vi.resetModules();
  return import("@constants/perspectives");
}

afterEach(() => {
  flag.on = false;
});

describe("Novera in the app registry", () => {
  it("is left out entirely with the flag off: no locked tile, no rail on /novera", async () => {
    const { PERSPECTIVES, findPerspectiveByPath } = await loadRegistry();
    expect(PERSPECTIVES.some((p) => p.key === "novera")).toBe(false);
    expect(findPerspectiveByPath("/novera")).toBeUndefined();
  });

  it("is an app with the flag on, opening at /novera with New chat", async () => {
    flag.on = true;
    const { PERSPECTIVES, findPerspectiveByPath } = await loadRegistry();
    const novera = PERSPECTIVES.find((p) => p.key === "novera");
    expect(novera).toMatchObject({ access: true, path: "/novera", forwardsToFirstItem: true });
    expect(novera?.sections?.map((s) => s.id)).toEqual(["novera-new-chat"]);
    expect(findPerspectiveByPath("/novera")?.key).toBe("novera");
  });
});

describe("Novera's page, edge to edge", () => {
  it("only with the flag on: without it /novera is the not-found page, with the usual padding", async () => {
    vi.resetModules();
    const { isEdgeToEdgeLocation } = await import("@layouts/fullPageRoutes");
    expect(isEdgeToEdgeLocation({ pathname: "/novera" })).toBe(false);
    flag.on = true;
    expect(isEdgeToEdgeLocation({ pathname: "/novera" })).toBe(true);
  });
});
