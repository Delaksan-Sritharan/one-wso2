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

import { Link } from "react-router";
import { Box } from "@wso2/oxygen-ui";
import { FolderIcon } from "@wso2/oxygen-ui-icons-react";

/** A sales asset as the Flight Deck design draws it: a dark rounded card, a blue icon square, the name beside it. */
export default function AssetTile({ label, to }: { label: string; to: string }) {
  return (
    <Box
      component={Link}
      to={to}
      aria-label={label}
      sx={{
        height: "100%", minHeight: 76, boxSizing: "border-box", textDecoration: "none", display: "flex", alignItems: "center", gap: "12px", p: "14px 16px", borderRadius: "16px",
        color: "var(--fd-ink)", bgcolor: "var(--fd-panel)", border: "1px solid var(--fd-line)",
        boxShadow: "var(--fd-shadow)",
        transition: "transform .22s cubic-bezier(.4,0,.2,1)", "&:hover": { transform: "translateY(-3px)" },
        "@media (prefers-reduced-motion: reduce)": { transition: "none", "&:hover": { transform: "none" } },
      }}
    >
      <Box component="span" aria-hidden sx={{ flex: "none", width: 44, height: 44, borderRadius: "12px", bgcolor: "var(--fd-blue-tint)", display: "grid", placeItems: "center", color: "var(--fd-blue)", "& .lucide:not(.lucide-logo)": { strokeWidth: "2.4px" } }}>
        <FolderIcon size={22} />
      </Box>
      <Box component="span" sx={{ fontSize: 15, fontWeight: 600, lineHeight: 1.3, overflowWrap: "anywhere" }}>{label}</Box>
    </Box>
  );
}
