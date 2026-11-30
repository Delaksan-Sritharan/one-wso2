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

import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RichAnswer from "./RichAnswer";

describe("RichAnswer", () => {
  it("splits an answer into paragraphs, bullet and numbered lists, and headings", () => {
    const { container } = render(
      <RichAnswer
        text={["### Steps", "First paragraph", "goes on.", "", "- one", "* two", "  more of two", "1. first", "2) second"].join(
          "\r\n",
        )}
      />,
    );
    expect(screen.getByText("Steps")).toBeInTheDocument();
    expect(screen.getByText("First paragraph goes on.")).toBeInTheDocument();
    const [ul] = container.querySelectorAll("ul");
    expect([...ul.querySelectorAll("li")].map((li) => li.textContent)).toEqual(["one", "two more of two"]);
    const [ol] = container.querySelectorAll("ol");
    expect([...ol.querySelectorAll("li")].map((li) => li.textContent)).toEqual(["first", "second"]);
  });

  it("an indented line after a paragraph stays in the paragraph", () => {
    render(<RichAnswer text={"### Title\n  indented line"} />);
    expect(screen.getByText("indented line")).toBeInTheDocument();
  });

  it("shows **bold** as bold, and never interprets HTML", () => {
    const { container } = render(<RichAnswer text={'Read **this** <img src=x onerror="alert(1)"> first'} />);
    expect(container.querySelector("strong")).toHaveTextContent("this");
    expect(container.querySelector("img")).toBeNull();
    expect(container).toHaveTextContent('<img src=x onerror="alert(1)">');
  });

  it("turns only One WSO2 paths into links, which open in the app", async () => {
    const onOpenLink = vi.fn();
    render(
      <RichAnswer
        text="Open [Leave](/me/leave), not [Evil](https://evil.example/x), [Proto](//evil.example) or [Script](javascript:alert(1))."
        onOpenLink={onOpenLink}
      />,
    );
    const links = screen.getAllByRole("button");
    expect(links.map((l) => l.textContent)).toEqual(["Leave"]);
    await userEvent.setup().click(links[0]);
    expect(onOpenLink).toHaveBeenCalledWith("/me/leave");
    expect(screen.getByText(/Evil/)).toBeInTheDocument();
  });

  it("without onOpenLink, links are plain text", () => {
    render(<RichAnswer text="Open [Leave](/me/leave)" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("Open Leave")).toBeInTheDocument();
  });
});
