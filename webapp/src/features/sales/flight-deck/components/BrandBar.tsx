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

import { Box } from "@wso2/oxygen-ui";
import { useLiveScheme } from "@components/charts/useLiveScheme";
import FlightVars, { FD } from "../flight/palette";

const BASE = `${import.meta.env.BASE_URL}flight-deck/wingman/`;
const FONT = "'Sora Variable', Sora, Inter, Arial, sans-serif";
const LOGO_ON_DARK = `${BASE}choreo-labs-logo.png`;
const LOGO_ON_LIGHT = "https://choreolabs.com/themes/wso2theme/images/choreo/brand/choreo-labs-logo-navy-400px.png";

/** The top of every Flight Deck page: the Flight Deck mark and name, "by Choreo Labs", a divider and the Choreo Labs logo. */
export default function BrandBar() {
  const dark = useLiveScheme() === "dark";
  return (
    <Box component="header" sx={{ WebkitFontSmoothing: "auto", MozOsxFontSmoothing: "auto", display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap", pt: 0, pb: 0.5, mb: 0.5, fontFamily: FONT }}>
      <FlightVars />
      <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "11px" }}>
        <svg width="40" height="40" viewBox="0 0 100 86" role="img" aria-label="Flight Deck mark">
          <ellipse cx="50" cy="24" rx="14" ry="7.2" style={{ fill: FD.accent }} />
          <ellipse cx="33" cy="43" rx="11.5" ry="6" style={{ fill: FD.mark }} />
          <ellipse cx="67" cy="43" rx="11.5" ry="6" style={{ fill: FD.mark }} />
          <ellipse cx="17" cy="62" rx="9" ry="4.8" style={{ fill: FD.mark }} />
          <ellipse cx="83" cy="62" rx="9" ry="4.8" style={{ fill: FD.mark }} />
          <ellipse cx="50" cy="58" rx="7" ry="3.8" style={{ fill: FD.mark }} />
        </svg>
        <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: "3px", lineHeight: 1 }}>
          <Box component="span" sx={{ fontFamily: FONT, fontSize: 21, fontWeight: 600, letterSpacing: "-0.3px", color: FD.ink }}>Flight Deck</Box>
          <Box component="span" sx={{ fontFamily: FONT, fontSize: 10, fontWeight: 600, letterSpacing: "2.5px", color: FD.blueLabel }}>BY CHOREO LABS</Box>
        </Box>
      </Box>
      <Box component="span" aria-hidden sx={{ width: "1px", height: 28, bgcolor: FD.line }} />
      <Box component="img" src={dark ? LOGO_ON_DARK : LOGO_ON_LIGHT} alt="Choreo Labs" sx={{ height: 20 }} />
    </Box>
  );
}
