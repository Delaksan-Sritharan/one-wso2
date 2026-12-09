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

import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import BlockEditor from "./BlockEditor";
import type { Block } from "./blocks";

function Harness({ start, onBlock }: { start: Block; onBlock: (b: Block) => void }) {
  const [block, setBlock] = useState(start);
  return <BlockEditor block={block} onChange={(b) => { setBlock(b); onBlock(b); }} />;
}

describe("block editor", () => {
  it("keeps the spaces and new lines being typed, and turns them into paragraphs and bullets", async () => {
    const seen = { block: { type: "text", paragraphs: [""] } as Block };
    render(<Harness start={seen.block} onBlock={(b) => { seen.block = b; }} />);
    await userEvent.type(screen.getByLabelText("Paragraphs"), "First idea here.{Enter}{Enter}Second idea.");
    await userEvent.type(screen.getByLabelText("Bullet points (optional)"), "Fast to start{Enter}Built to scale");
    expect(screen.getByLabelText("Paragraphs")).toHaveValue("First idea here.\n\nSecond idea.");
    expect(seen.block).toMatchObject({ paragraphs: ["First idea here.", "Second idea."], bullets: ["Fast to start", "Built to scale"] });
  });
  it("lets a quiz question have its right answer chosen and an answer added", async () => {
    const seen = { block: { type: "quiz", passMark: 1, questions: [{ q: "Q?", options: ["a", "b"], answer: 0, why: "w" }] } as Block };
    render(<Harness start={seen.block} onBlock={(b) => { seen.block = b; }} />);
    await userEvent.click(screen.getByRole("radio", { name: "Answer 2 is right" }));
    await userEvent.click(screen.getByRole("button", { name: "Add an answer" }));
    expect(seen.block).toMatchObject({ questions: [{ answer: 1, options: ["a", "b", ""] }] });
  });
});
