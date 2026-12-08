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


import { describe, expect, it } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import type { FlightDeckTestimonial } from "../api/flightDeckTypes";
import { SpotlightCard, SpotlightRow } from "./CustomerSpotlight";

const customer = (logoUrl: string): FlightDeckTestimonial => ({ id: 1, name: "Harbourline Bank", logoUrl, websiteUrl: "https://example.com", linkLabel: "Visit", isShareable: true }) as unknown as FlightDeckTestimonial;
const logo = (container: HTMLElement) => container.querySelector("img:not([aria-hidden])");

describe("a customer's logo that fails to load", () => {
  it("falls back to the initials, and tries a new logo address for the same customer", () => {
    const { container, rerender } = render(<SpotlightCard t={customer("https://example.com/old.png")} index={0} />);
    expect(logo(container)?.getAttribute("src")).toBe("https://example.com/old.png");
    fireEvent.error(logo(container) as HTMLImageElement);
    expect(logo(container)).toBeNull();
    expect(container.textContent).toContain("HB");
    rerender(<SpotlightCard t={customer("https://example.com/new.png")} index={0} />);
    expect(logo(container)?.getAttribute("src")).toBe("https://example.com/new.png");
  });

  it("keeps the same failed address hidden", () => {
    const { container, rerender } = render(<SpotlightCard t={customer("https://example.com/old.png")} index={0} />);
    fireEvent.error(logo(container) as HTMLImageElement);
    rerender(<SpotlightCard t={customer("https://example.com/old.png")} index={0} />);
    expect(logo(container)).toBeNull();
  });
});

describe("a customer's logo shape", () => {
  it("shows the whole picture, with a hidden blurred copy to fill the box", () => {
    const { container } = render(<SpotlightCard t={customer("https://example.com/wide.png")} index={0} />);
    const imgs = container.querySelectorAll("img");
    expect(imgs).toHaveLength(2);
    expect(getComputedStyle(logo(container) as Element).objectFit).toBe("contain");
    expect(getComputedStyle(container.querySelector("img[aria-hidden]") as Element).objectFit).toBe("cover");
  });
});

describe("the subtitle place of the cards in a row", () => {
  const person = (id: number, subTitle: string | null | undefined): FlightDeckTestimonial => ({ id, name: `Customer ${id}`, logoUrl: "", subTitle, websiteUrl: "https://example.com", linkLabel: "Visit", isShareable: true }) as unknown as FlightDeckTestimonial;
  // How many subtitle places each card has: a card with no subtitle still has one when another card in its row does, so the names and links line up.
  const places = (container: HTMLElement) => [...container.querySelectorAll('[role="listitem"]')].map((card) => card.querySelectorAll(".MuiTypography-caption").length);

  it("is kept by every card when one card in the row has a subtitle", () => {
    const { container } = render(<SpotlightRow list={[person(1, "Retail bank"), person(2, null), person(3, undefined)]} />);
    expect(places(container)).toEqual([1, 1, 1]);
  });

  it("is not kept by anyone when no card has a subtitle, or each is blank or only spaces", () => {
    const { container, unmount } = render(<SpotlightRow list={[person(1, null), person(2, undefined)]} />);
    expect(places(container)).toEqual([0, 0]);
    unmount();
    const blank = render(<SpotlightRow list={[person(1, ""), person(2, "   ")]} />);
    expect(places(blank.container)).toEqual([0, 0]);
  });

  it("is let go when the last card with a subtitle loses it, and comes back when one gets it again", () => {
    const { container, rerender } = render(<SpotlightRow list={[person(1, "Retail bank"), person(2, null)]} />);
    expect(places(container)).toEqual([1, 1]);
    rerender(<SpotlightRow list={[person(1, null), person(2, null)]} />);
    expect(places(container)).toEqual([0, 0]);
    rerender(<SpotlightRow list={[person(1, null), person(2, "Insurer")]} />);
    expect(places(container)).toEqual([1, 1]);
  });

  it("shows the subtitle text itself on the card that has one", () => {
    const { getByText } = render(<SpotlightRow list={[person(1, "Retail bank"), person(2, null)]} />);
    expect(getByText("Retail bank")).toBeInTheDocument();
  });
});

