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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations

import { useState, type JSX } from "react";
import { Box, Button, IconButton, Popover, Tooltip, Typography } from "@wso2/oxygen-ui";
import { InfoIcon } from "@wso2/oxygen-ui-icons-react";
import { FIGURE_HELP, FIGURE_NAME, type FigureHelp } from "./figureHelp";

/** A small (i) button that explains one figure. It takes focus, opens on hover, focus and tap. */
export function InfoTip({ figure }: { readonly figure: FigureHelp }): JSX.Element {
  return (
    <Tooltip title={FIGURE_HELP[figure]} enterTouchDelay={0} leaveTouchDelay={5000} arrow>
      <IconButton size="small" aria-label={`What is ${FIGURE_NAME[figure]}?`} sx={{ p: 0.25, ml: 0.25, color: "text.secondary", verticalAlign: "-3px" }}>
        <InfoIcon size={14} aria-hidden />
      </IconButton>
    </Tooltip>
  );
}

const steps = (from?: string): readonly string[] => {
  const when = from ? `From ${from}, ` : "";
  const cap = (t: string) => (from ? t : t.charAt(0).toUpperCase() + t.slice(1));
  return [
    "The allocation type decides the budget line. Nobody picks one for a single allocation.",
    `${when}${cap("if the line needs approval, its owners decide first. The travel request is created only after they approve.")}`,
    `${when}${cap("if the line has nothing left, leadership approves too.")}`,
    `${when}${cap("if the budget is rejected, the allocation stays without a travel request. Only a super admin of both apps can set another line.")}`,
    `${when}${cap("if the allocation type has no line yet, the allocation waits for one.")}`,
  ];
};

/** A quiet link that explains where the budget line comes from. Before budget approval starts, `startsOn` (a date) makes the steps say they begin then. */
export function HowLineIsChosen({ startsOn }: { readonly startsOn?: string }): JSX.Element {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <Button size="small" variant="text" onClick={(e) => setAnchor(e.currentTarget)} aria-haspopup="dialog" sx={{ textTransform: "none", fontSize: 12.5, p: 0, minWidth: 0, textDecoration: "underline" }}>
        How is the line chosen?
      </Button>
      <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: "bottom", horizontal: "left" }} slotProps={{ paper: { role: "dialog", "aria-label": "How the budget line is chosen", sx: { maxWidth: 380, p: 2 } } }}>
        <Typography sx={{ fontSize: 13, fontWeight: 600, mb: 0.5 }}>How the budget line is chosen</Typography>
        <Box component="ol" sx={{ m: 0, pl: 2.5, fontSize: 13, "& li": { mb: 0.5 } }}>
          {steps(startsOn).map((s) => (
            <li key={s}>{s}</li>
          ))}
        </Box>
        <Typography sx={{ fontSize: 12, color: "text.secondary", mt: 1 }}>Costs are converted to USD at NetSuite&apos;s rate on the day the trip is allocated.</Typography>
      </Popover>
    </>
  );
}
