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

import type { Journey } from "./journeyTypes";
import { SAMPLE_JOURNEY } from "./sampleJourney";

/** The journey for a product. Reads the built-in sample until the backend serves journeys. */
export function useJourney(product: string): { journey: Journey | null; isLoading: boolean } {
  return { journey: product === SAMPLE_JOURNEY.product ? SAMPLE_JOURNEY : null, isLoading: false };
}
