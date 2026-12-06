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

export interface Visitor {
  email: string;
  name: string;
}

export interface Totals {
  totalViews: number;
  uniqueVisitors: number;
  visitors: Visitor[];
  timeSpentSeconds: number;
  actions: number;
  avgActionsPerVisit: number;
}

export interface DailyTrend {
  date: string;
  totalViews: number;
  uniqueViews: number;
  timeSpentSeconds: number;
  totalEngagements: number;
  avgActionsPerVisit: number;
  visitorEmails: string[];
  sessionIds: string[];
}

export interface ContentRow {
  contentId: number;
  title: string;
  previewClicks: number;
  outlinkClicks: number;
  totalViews: number;
  uniqueViews: number;
  visitors: Visitor[];
}

export interface LeaderRow {
  userEmail: string;
  userName: string;
  department: string;
  region: string;
  visits: number;
  actions: number;
  avgTimeSpentSeconds: number;
}

export interface RegionRow {
  region: string;
  uniqueVisits: number;
  totalVisits: number;
  actions: number;
  avgTimeSpentSeconds: number;
  visitors: Visitor[];
}

export interface SearchRow {
  searchTerm: string;
  searchCount: number;
  uniqueSearchCount: number;
}

export interface PeakRow {
  peakHour: number;
  dayOfWeek: string;
  visitCount: number;
}

export interface HeatCell {
  dayOfWeek: string;
  hour: number;
  count: number;
}

export interface RouteRow {
  routeId: number;
  parentId: number | null;
  path: string;
  label: string;
  order: number;
}

export type ContentSort = "totalViews" | "uniqueViews";
export type LeaderSort = "actions" | "visits" | "avgTimeSpentSeconds";
export type RegionSort = "totalVisits" | "uniqueVisits" | "actions" | "avgTimeSpentSeconds";
