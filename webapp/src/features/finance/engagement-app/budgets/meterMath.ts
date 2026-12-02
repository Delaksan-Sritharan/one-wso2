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
// under the License.

// Spent so far is blue, upcoming trips green and this trip amber, three hues checked for colour-blind separation and contrast in both modes. Red is kept for the over part. The amber is deeper than the warning alert's yellow.
export const SERIES = {
  spent: { light: "#2a78d6", dark: "#3987e5" },
  committed: { light: "#0b7a5a", dark: "#1f9a74" },
  trip: { light: "#d97706", dark: "#d97706" },
} as const;
