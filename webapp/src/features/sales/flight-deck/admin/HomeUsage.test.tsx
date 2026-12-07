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


import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HomeUsageNote } from "./HomeUsage";

describe("HomeUsageNote", () => {
  it("says it is checking while it waits", () => {
    render(<HomeUsageNote usage={{ isPending: true, isError: false }} />);
    expect(screen.getByText("Checking what Home shows from this…")).toBeInTheDocument();
  });

  it("lists what goes from Home with it", () => {
    render(<HomeUsageNote usage={{ isPending: false, isError: false, data: ["Quick link: Products", "Card: Launch deck"] }} />);
    expect(screen.getByText("These will also be removed from Home:")).toBeInTheDocument();
    expect(screen.getByText("Quick link: Products")).toBeInTheDocument();
    expect(screen.getByText("Card: Launch deck")).toBeInTheDocument();
  });

  it("shows the first eight and counts the rest", () => {
    const items = Array.from({ length: 11 }, (_, i) => `Card: ${i + 1}`);
    render(<HomeUsageNote usage={{ isPending: false, isError: false, data: items }} />);
    expect(screen.getByText("Card: 8")).toBeInTheDocument();
    expect(screen.queryByText("Card: 9")).not.toBeInTheDocument();
    expect(screen.getByText("and 3 more")).toBeInTheDocument();
  });

  it("shows nothing when Home doesn't use it", () => {
    const { container } = render(<HomeUsageNote usage={{ isPending: false, isError: false, data: [] }} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("says the check failed but the Home items will still go", () => {
    render(<HomeUsageNote usage={{ isPending: false, isError: true }} />);
    expect(screen.getByText(/Couldn't check what Home shows from this/)).toBeInTheDocument();
    expect(screen.getByText(/will still be removed/)).toBeInTheDocument();
  });
});
