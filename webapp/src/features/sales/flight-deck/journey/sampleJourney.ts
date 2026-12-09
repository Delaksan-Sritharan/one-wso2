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

/** Made-up content that exercises every block. Stands in for the backend until journeys are served. */
export const SAMPLE_JOURNEY: Journey = {
  product: "sample",
  label: "Sample product",
  stages: [
    {
      key: "platform",
      title: "Product overview",
      question: "What is it, in one minute?",
      description: "The short version an account manager can say out loud.",
      sections: [
        { id: 1, title: "In brief", sources: [{ contentId: 1, title: "Product one-pager" }], block: { type: "text", heading: "What it does", paragraphs: ["A platform that does one clear job for a customer."], bullets: ["Fast to start", "Built to scale"] } },
        { id: 2, title: "Key ideas", sources: [{ contentId: 2, title: "Product deck" }], block: { type: "cards", mode: "flip", cards: [{ title: "Idea one", body: "Tap to see more.", back: "The detail behind idea one." }, { title: "Idea two", body: "Tap to see more.", back: "The detail behind idea two." }, { title: "Idea three", body: "Tap to see more.", stat: "3x" }] } },
        { id: 3, title: "Message pillars", sources: [{ contentId: 2, title: "Product deck" }], block: { type: "tabs", tabs: [{ label: "Speed", paragraphs: ["Say this about speed."] }, { label: "Control", paragraphs: ["Say this about control."], bullets: ["Proof point"] }] } },
        { id: 4, title: "Walk-through", sources: [{ contentId: 2, title: "Product deck" }], block: { type: "steps", mode: "deck", steps: [{ title: "The problem", body: "Why customers look." }, { title: "The answer", body: "What we do." }] } },
        { id: 5, title: "What did you hear?", sources: [{ contentId: 3, title: "Discovery guide" }], block: { type: "accordion", items: [{ label: "\"We outgrew our tool\"", detail: "Growth pain. Ask about volume." }, { label: "\"Audit is coming\"", detail: "Compliance pressure." }] } },
        { id: 6, title: "Say this, not that", sources: [{ contentId: 3, title: "Discovery guide" }], block: { type: "table", columns: ["Say", "Instead of"], rows: [["Outcomes", "Features"], ["Your team", "Our product"]] } },
        { id: 7, title: "Handle with care", sources: [], block: { type: "callout", kind: "internal", text: "Not for customers." } },
        { id: 8, title: "Knowledge check", sources: [{ contentId: 1, title: "Product one-pager" }], block: { type: "quiz", passMark: 1, questions: [{ q: "What does the product do?", options: ["One clear job", "Everything"], answer: 0, why: "It is focused on one job." }] } },
      ],
    },
    { key: "problems", title: "Business problems", question: "Why do customers buy?", description: "The problems that start a deal.", sections: [{ id: 9, title: "Gap", sources: [], block: { type: "callout", kind: "gap", text: "No source material has been added for this stage yet." } }] },
    { key: "pricing", title: "Pricing", question: "How do we talk about price?", description: "Packaging and how to frame it.", sections: [] },
  ],
};
