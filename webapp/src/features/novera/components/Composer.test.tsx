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
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Composer, { MAX_QUESTION_LENGTH } from "./Composer";

function Harness({ available = true, busy = false, onSend = vi.fn() }: { available?: boolean; busy?: boolean; onSend?: () => void }) {
  const [draft, setDraft] = useState("");
  return (
    <Composer inputRef={null} draft={draft} onDraftChange={setDraft} onSend={onSend} available={available} busy={busy} />
  );
}

describe("Composer", () => {
  it("Enter sends; Shift+Enter adds a line", async () => {
    const onSend = vi.fn();
    render(<Harness onSend={onSend} />);
    const user = userEvent.setup();
    const field = screen.getByRole("textbox", { name: "Message Novera" });
    await user.type(field, "line one{Shift>}{Enter}{/Shift}line two");
    expect(onSend).not.toHaveBeenCalled();
    expect(field).toHaveValue("line one\nline two");
    await user.keyboard("{Enter}");
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it("Send sends, and is disabled while the text is empty", async () => {
    const onSend = vi.fn();
    render(<Harness onSend={onSend} />);
    const user = userEvent.setup();
    const send = screen.getByRole("button", { name: "Send" });
    expect(send).toBeDisabled();
    await user.type(screen.getByRole("textbox", { name: "Message Novera" }), "Q?");
    await user.click(send);
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it("Send is disabled while a question is on its way", async () => {
    render(<Harness busy />);
    await userEvent.setup().type(screen.getByRole("textbox", { name: "Message Novera" }), "Q?");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("is disabled, and says so, while Novera is not available", () => {
    render(<Harness available={false} />);
    const field = screen.getByRole("textbox", { name: "Message Novera" });
    expect(field).toBeDisabled();
    expect(field).toHaveAttribute("placeholder", "Novera is not available");
  });

  it(`takes at most ${MAX_QUESTION_LENGTH} characters`, () => {
    render(<Harness />);
    expect(screen.getByRole("textbox", { name: "Message Novera" })).toHaveAttribute("maxlength", String(MAX_QUESTION_LENGTH));
  });
});
