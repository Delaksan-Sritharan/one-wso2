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

import { useId, type JSX, type ReactNode } from "react";
import { Box, Button, IconButton, TextField, Typography } from "@wso2/oxygen-ui";
import { PlusIcon, XIcon } from "@wso2/oxygen-ui-icons-react";
import { isValidHttpsLink } from "../util/claimForm";

/** The backend takes at most three links (backend-spec 6.1). */
const MAX_LINKS = 3;

interface LinksFieldProps {
  /** The link rows as typed, blank ones included. An empty list shows one blank row. */
  readonly links: readonly string[];
  readonly onChange: (links: string[]) => void;
  /** The form's message about the links, such as the one for a link that is not https://. */
  readonly error?: ReactNode;
}

/**
 * Up to three links as evidence, one text row each. A row is an input, not an "add" step, so a link typed and not
 * yet added can never be left out of the claim unseen. When the form says the links are wrong, the filled rows
 * that are not https links are marked.
 */
export default function LinksField({ links, onChange, error }: LinksFieldProps): JSX.Element {
  const errorId = useId();
  const rows = links.length > 0 ? links : [""];
  const set = (index: number, value: string) => onChange(rows.map((row, i) => (i === index ? value : row)));
  const remove = (index: number) => onChange(rows.filter((_, i) => i !== index));
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      {rows.map((link, index) => (
        // Rows have no identity beyond their place, and their values are controlled, so the place is the key.
        <Box key={index} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <TextField
            label={`Link ${index + 1}`}
            placeholder="https://"
            autoComplete="off"
            fullWidth
            value={link}
            onChange={(e) => set(index, e.target.value)}
            error={Boolean(error) && link.trim() !== "" && !isValidHttpsLink(link)}
            slotProps={{
              htmlInput: { inputMode: "url", "aria-describedby": error ? errorId : undefined },
            }}
          />
          {rows.length > 1 ? (
            <IconButton aria-label={`Remove link ${index + 1}`} onClick={() => remove(index)}>
              <XIcon size={18} aria-hidden="true" />
            </IconButton>
          ) : null}
        </Box>
      ))}
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
        <Button
          variant="outlined"
          startIcon={<PlusIcon size={16} aria-hidden="true" />}
          disabled={rows.length >= MAX_LINKS}
          onClick={() => onChange([...rows, ""])}
        >
          Add another link
        </Button>
        <Typography variant="caption" color="text.secondary">
          Up to {MAX_LINKS} links, each starting with https://.
        </Typography>
      </Box>
      {error ? (
        <Typography id={errorId} role="alert" variant="caption" color="error">
          {error}
        </Typography>
      ) : null}
    </Box>
  );
}
