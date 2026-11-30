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

import type { FormEvent, JSX, KeyboardEvent, Ref } from "react";
import { Box, IconButton, TextField, Typography } from "@wso2/oxygen-ui";
import { SendIcon } from "@wso2/oxygen-ui-icons-react";
import { NOVERA_GRADIENT } from "./NoveraMark";

/** The longest question Novera takes. */
export const MAX_QUESTION_LENGTH = 2000;

interface ComposerProps {
  inputRef: Ref<HTMLTextAreaElement>;
  draft: string;
  onDraftChange: (text: string) => void;
  /** Sends the draft. */
  onSend: () => void;
  /** Novera is configured and up. */
  available: boolean;
  /** A question is on its way; another can't be sent yet. */
  busy: boolean;
}

/**
 * Where the user types: Enter sends, Shift+Enter adds a line. Disabled while
 * Novera isn't available; Send is disabled while the draft is empty or a
 * question is on its way.
 */
export default function Composer({ inputRef, draft, onDraftChange, onSend, available, busy }: ComposerProps): JSX.Element {
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSend();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  return (
    <Box sx={{ px: 3, pt: 1, pb: 2 }}>
      <Box sx={{ maxWidth: 760, mx: "auto" }}>
        <Box
          component="form"
          onSubmit={onSubmit}
          sx={{
            display: "flex",
            alignItems: "flex-end",
            gap: 1,
            border: 1,
            borderColor: "divider",
            borderRadius: 1.5,
            bgcolor: "background.paper",
            pl: 2,
            pr: 1,
            py: 1,
            boxShadow: "0 2px 12px rgba(0,0,0,.06)",
            transition: "border-color .15s, box-shadow .15s",
            "&:focus-within": { borderColor: "primary.main", boxShadow: "0 0 0 3px rgba(255,115,0,.12)" },
          }}
        >
          <TextField
            inputRef={inputRef}
            fullWidth
            multiline
            maxRows={8}
            variant="standard"
            placeholder={available ? "Reply to Novera…" : "Novera is not available"}
            disabled={!available}
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            onKeyDown={onKeyDown}
            slotProps={{
              input: {
                disableUnderline: true,
                sx: {
                  fontSize: 15,
                  py: 0.75,
                  color: "text.primary",
                  "& textarea::placeholder": { color: "text.secondary", opacity: 1 },
                  bgcolor: "transparent",
                  "&:hover, &.Mui-focused": { bgcolor: "transparent" },
                },
              },
              htmlInput: { "aria-label": "Message Novera", maxLength: MAX_QUESTION_LENGTH },
            }}
          />
          <IconButton
            type="submit"
            aria-label="Send"
            disabled={!available || !draft.trim() || busy}
            sx={{
              width: 36,
              height: 36,
              color: "common.white",
              background: NOVERA_GRADIENT,
              "&:hover": { background: NOVERA_GRADIENT, filter: "brightness(1.05)" },
              "&.Mui-disabled": { background: "none", bgcolor: "action.disabledBackground", color: "action.disabled" },
            }}
          >
            <SendIcon size={16} />
          </IconButton>
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", textAlign: "center", mt: 0.75 }}>
          Novera can make mistakes, and legal answers are information, not legal advice. Enter to send · Shift+Enter for a
          new line
        </Typography>
      </Box>
    </Box>
  );
}
