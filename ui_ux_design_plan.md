# NEET Dost — Mobile UI/UX Design Plan

## App Structure — 5 Main Tabs (Bottom Navigation)

```
┌─────────────────────────────────────┐
│           NEET Dost App             │
├─────────────────────────────────────┤
│                                     │
│         [Active Page Content]       │
│                                     │
├──────┬──────┬──────┬──────┬────────┤
│  🏠  │  📊  │  🔮  │  📝  │  💬   │
│ Home │Analy │Pred  │ Q's  │ Chat  │
└──────┴──────┴──────┴──────┴────────┘
```

---

## TAB 1 — 🏠 HOME (Dashboard)

**Purpose:** First impression. Show key stats at a glance. Entry point to everything.

```
┌─────────────────────────────────┐
│  NEET Dost          [🔔] [👤]  │
│─────────────────────────────────│
│                                 │
│  ┌─────────────────────────┐   │
│  │  📚 Total Questions     │   │
│  │     2,240               │   │
│  │  12 Years • 3 Subjects  │   │
│  └─────────────────────────┘   │
│                                 │
│  ┌────────┐ ┌────────┐ ┌────┐ │
│  │ Bio    │ │ Chem   │ │Phys│ │
│  │ 1120   │ │  560   │ │560 │ │
│  │ 37 ch  │ │ 28 ch  │ │29ch│ │
│  └────────┘ └────────┘ └────┘ │
│                                 │
│  🔥 Hot Right Now               │
│  ┌─────────────────────────┐   │
│  │ ↑ Current Electricity   │   │
│  │ ↑ Molecular Basis Inher │   │
│  │ ↑ Aldehydes & Ketones   │   │
│  └─────────────────────────┘   │
│                                 │
│  ⚠️ Overdue — Likely Next       │
│  ┌─────────────────────────┐   │
│  │ ⏰ Solid State (2yr gap)│   │
│  │ ⏰ p-Block C11 (2yr)   │   │
│  │ ⏰ Env. Issues (2yr)   │   │
│  └─────────────────────────┘   │
│                                 │
│  📈 Difficulty Trend (miniChart)│
│  ┌─────────────────────────┐   │
│  │  Easy ████░░ 28%        │   │
│  │  Med  █████████░ 48%    │   │
│  │  Hard ████░░░░ 24%      │   │
│  └─────────────────────────┘   │
│                                 │
├──────┬──────┬──────┬──────┬────┤
│  🏠  │  📊  │  🔮  │  📝  │ 💬 │
└──────┴──────┴──────┴──────┴────┘
```

### Components:
| Component | What It Shows | Tap Action |
|---|---|---|
| Hero Stats Card | Total Qs, years, subjects | — |
| Subject Pill Cards (3) | Question count + chapter count per subject | → Analytics for that subject |
| Hot Topics Section | Top 3 rising chapters (from trends) | → Trend detail page |
| Overdue Alerts | Top 3 overdue chapters with gap years | → Gap detail page |
| Difficulty Mini-Chart | Easy/Med/Hard % bars (latest year) | → Full difficulty page |

---

## TAB 2 — 📊 ANALYTICS

**Purpose:** Deep-dive into chapter/topic weightage, trends, difficulty, and gaps. This is the core value screen.

### 2A. Analytics Landing (Sub-tab selector at top)

```
┌─────────────────────────────────┐
│  📊 Analytics                   │
│─────────────────────────────────│
│  [Weightage] [Trends] [Gaps]   │
│  ─────────── (selected)         │
│                                 │
│  Subject Filter:                │
│  [All] [Bio] [Chem] [Physics]  │
│─────────────────────────────────│
```

### 2B. Weightage View

```
│  📊 Chapter Weightage           │
│                                 │
│  ┌─ Biology ──────────────────┐│
│  │                            ││
│  │  Mol. Basis Inherit  ████████ 6.7%│
│  │  Biotechnology P&P   █████░░ 4.6%│
│  │  Cell Unit of Life   █████░░ 4.4%│
│  │  Principles Inherit  ████░░░ 4.3%│
│  │  Sexual Repro Plants ████░░░ 4.0%│
│  │  ...see all (37)     [→]   ││
│  └────────────────────────────┘│
│                                 │
│  Tap any chapter bar → Detail:  │
│  ┌────────────────────────────┐│
│  │ Molecular Basis of Inherit ││
│  │ 75 Qs across 10 years     ││
│  │ Avg 6.25 Qs/year          ││
│  │ Difficulty: Med 60% Hard25%││
│  │                            ││
│  │ Topics Inside:             ││
│  │ • DNA Replication    (6yr) ││
│  │ • Transcription      (6yr) ││
│  │ • DNA Double Helix   (6yr) ││
│  │ • Translation        (5yr) ││
│  │ • Genetic Code       (3yr) ││
│  │                [View Qs →] ││
│  └────────────────────────────┘│
```

### 2C. Trends View

```
│  📈 Trend Analysis              │
│                                 │
│  Year Range: [2014 ——●—— 2025] │
│                                 │
│  ┌─ Line Chart ───────────────┐│
│  │ 5│      ╱╲    ╱╲          ││
│  │ 4│     ╱  ╲  ╱  ╲   ╱    ││
│  │ 3│ ╱╲╱    ╲╱    ╲ ╱     ││
│  │ 2│╱                ╲      ││
│  │  └──────────────────────   ││
│  │   14 16 18 20 22 24       ││
│  │  — Current Elec  — Optics  ││
│  └────────────────────────────┘│
│                                 │
│  🔥 Rising (tap to expand)      │
│  ├─ Current Electricity ↑0.18  │
│  ├─ Ray Optics          ↑0.15  │
│  └─ Biotechnology P&P   ↑0.12  │
│                                 │
│  ❄️ Falling                     │
│  ├─ Env. Issues        ↓-0.09  │
│  └─ Thermal Properties ↓-0.06  │
│                                 │
│  ➡️ Stable                      │
│  ├─ Semiconductors      →0.02  │
│  └─ Equilibrium          →0.01  │
```

### 2D. Gap Analysis View

```
│  ⏰ Gap Analysis                │
│                                 │
│  Overdue Chapters               │
│  (Appeared regularly but not    │
│   recently — HIGH probability)  │
│                                 │
│  ┌────────────────────────────┐│
│  │ 🔴 Solid State             ││
│  │ Last: 2023 • Gap: 2 years  ││
│  │ Avg gap: 1.0yr • Score: 2.0││
│  │ Usually: 1-2 Qs/year       ││
│  │              [View Qs →]   ││
│  ├────────────────────────────┤│
│  │ 🟠 p-Block (Class 11)     ││
│  │ Last: 2023 • Gap: 2 years  ││
│  │ Avg gap: 1.0yr • Score: 2.0││
│  ├────────────────────────────┤│
│  │ 🟡 Metallurgy              ││
│  │ Last: 2023 • Gap: 2 years  ││
│  └────────────────────────────┘│
│                                 │
│  ── Gap Timeline (mini) ──      │
│  Chapter     14 16 18 20 22 24 │
│  Solid State  ● ●  ●  ●  ●  ○ │
│  p-Block 11   ○ ●  ●  ●  ●  ○ │
│  Metallurgy   ○ ●  ●  ●  ●  ○ │
│  (● = appeared, ○ = absent)     │
```

---

## TAB 3 — 🔮 PREDICTIONS

**Purpose:** "What's coming next?" — the money screen. Students see ranked predictions for the upcoming NEET.

```
┌─────────────────────────────────┐
│  🔮 NEET 2026 Predictions       │
│─────────────────────────────────│
│  Subject: [All▼]                │
│                                 │
│  How it works: Score combines   │
│  frequency(40%)+trend(35%)+     │
│  gap(25%) from 12 years data    │
│                                 │
│  ── Chapter Predictions ──      │
│                                 │
│  ┌────────────────────────────┐│
│  │ #1 Current Electricity     ││
│  │ ████████████████░░ 0.854   ││
│  │ 🔥Rising • ~3.25 Qs/yr    ││
│  │ Confidence: HIGH           ││
│  │                            ││
│  │ Score Breakdown:           ││
│  │ Freq ████████ 1.00         ││
│  │ Trend █████░░ 0.73         ││
│  │ Gap   ███░░░░ 0.42         ││
│  ├────────────────────────────┤│
│  │ #2 Ray Optics              ││
│  │ ███████████████░░░ 0.788   ││
│  │ 🔥Rising • ~3.25 Qs/yr    ││
│  │ Confidence: HIGH           ││
│  ├────────────────────────────┤│
│  │ #3 Physical World & Meas.  ││
│  │ ██████████████░░░░ 0.696   ││
│  │ 🔥Rising • ~1.83 Qs/yr    ││
│  └────────────────────────────┘│
│                                 │
│  ── Topic Predictions ──        │
│  (Finer detail within chapters) │
│                                 │
│  ┌────────────────────────────┐│
│  │ Ohm's Law (Curr. Elec)    ││
│  │ Appeared 10/12 years       ││
│  │ Last: 2025 • Score: 0.91   ││
│  ├────────────────────────────┤│
│  │ Logic Gates (Semiconduct)  ││
│  │ Appeared 10/12 years       ││
│  │ Last: 2025 • Score: 0.88   ││
│  └────────────────────────────┘│
```

### Prediction Card Expanded (on tap):

```
│  ┌────────────────────────────┐│
│  │ Current Electricity        ││
│  │                            ││
│  │ [Radar Chart]              ││
│  │     Freq                   ││
│  │      ╱╲                    ││
│  │  Gap╱  ╲Trend              ││
│  │     ╲  ╱                   ││
│  │      ╲╱                    ││
│  │                            ││
│  │ Year History:              ││
│  │ 14:3 15:3 16:3 17:3 18:4  ││
│  │ 19:3 20:3 21:4 22:4 23:4  ││
│  │ 24:4 25:4                  ││
│  │                            ││
│  │ Key Topics to Focus:       ││
│  │ • Ohm's Law (10/12 yr)    ││
│  │ • Kirchhoff's (6/12 yr)   ││
│  │ • Wheatstone (4/12 yr)    ││
│  │                            ││
│  │ [Browse Questions →]       ││
│  │ [Find Repeated Qs →]      ││
│  └────────────────────────────┘│
```

---

## TAB 4 — 📝 QUESTIONS (Browser)

**Purpose:** Browse, search, and filter the full 2,240 question bank.

```
┌─────────────────────────────────┐
│  📝 Question Bank               │
│─────────────────────────────────│
│  🔍 [Search questions...     ]  │
│                                 │
│  Filters:                       │
│  Subject: [Bio▼] [Chem▼] [Phy▼]│
│  Year:    [2014 ——●—— 2025]    │
│  Chapter: [All Chapters    ▼]   │
│  Difficulty: [E] [M] [H]       │
│  Type: [All▼]                   │
│                                 │
│  Showing 45 of 2240 questions   │
│─────────────────────────────────│
│                                 │
│  ┌────────────────────────────┐│
│  │ Q_2025_PHY_001             ││
│  │ Physics • 2025 • Medium    ││
│  │ Chapter: Current Electricity│
│  │ Topic: Ohm's Law           ││
│  │                            ││
│  │ "A wire of resistance R is ││
│  │ bent into a circle..."     ││
│  │                            ││
│  │ [A] 4Ω  [B] 2Ω            ││
│  │ [C] 1Ω  [D] 8Ω            ││
│  │                            ││
│  │ ✅ Answer: B               ││
│  │ [Show/Hide Answer]         ││
│  │ [Find Similar Qs →]        ││
│  ├────────────────────────────┤│
│  │ Q_2025_PHY_002             ││
│  │ Physics • 2025 • Hard      ││
│  │ ...                        ││
│  └────────────────────────────┘│
│                                 │
│  [Load More ↓]                  │
```

### Question Detail (Full Expand):

```
│  ┌────────────────────────────┐│
│  │ Full Question Text here... ││
│  │                            ││
│  │ Options:                   ││
│  │ (A) ○ Option text          ││
│  │ (B) ● Option text ✅      ││
│  │ (C) ○ Option text          ││
│  │ (D) ○ Option text          ││
│  │                            ││
│  │ ── Metadata ──             ││
│  │ Subject: Physics           ││
│  │ Chapter: Current Elec.     ││
│  │ Topic: Ohm's Law           ││
│  │ Sub-Topic: Resistance calc ││
│  │ Difficulty: Medium (2/3)   ││
│  │ Type: Numerical            ││
│  │ Cognitive: Apply           ││
│  │                            ││
│  │ ── Similar Questions ──    ││
│  │ 87% match: Q_2020_PHY_008 ││
│  │ 74% match: Q_2018_PHY_012 ││
│  │ 68% match: Q_2016_PHY_003 ││
│  └────────────────────────────┘│
```

---

## TAB 5 — 💬 CHAT ASSISTANT

**Purpose:** Natural language Q&A. Students ask in plain English/Hinglish, get data-backed answers.

```
┌─────────────────────────────────┐
│  💬 NEET Dost Chat              │
│─────────────────────────────────│
│                                 │
│  ┌────────────────────────────┐│
│  │ 🤖 Hi! I'm NEET Dost.     ││
│  │ Ask me anything about NEET ││
│  │ patterns, weightage, or    ││
│  │ predictions!               ││
│  └────────────────────────────┘│
│                                 │
│        ┌──────────────────────┐│
│        │ How many questions   ││
│        │ from Genetics?    👤 ││
│        └──────────────────────┘│
│                                 │
│  ┌────────────────────────────┐│
│  │ 🤖 Principles of Inherit. ││
│  │ & Variation has 48 Qs     ││
│  │ across 10/12 years.       ││
│  │                            ││
│  │ Avg: 4.0 Qs/year          ││
│  │ Trend: Stable (→)         ││
│  │ Difficulty: Med 55%       ││
│  │                            ││
│  │ ┌──────────────────┐      ││
│  │ │ Bar: 14:3 15:4   │      ││
│  │ │ 16:5 17:4 18:5   │      ││
│  │ │ 19:4 20:5 21:4   │      ││
│  │ └──────────────────┘      ││
│  │                            ││
│  │ [View All Qs →]            ││
│  └────────────────────────────┘│
│                                 │
│  Quick Prompts:                 │
│  [Hot topics?] [What's overdue?]│
│  [NEET 2026?] [Compare Bio/Phy]│
│                                 │
│  ┌─────────────────────[Send]─┐│
│  │ Type your question...      ││
│  └────────────────────────────┘│
```

### Chat Response Types:

| Query Type | Response Format |
|---|---|
| Weightage query | Text + inline bar chart |
| Trend query | Text + mini line chart |
| Prediction query | Text + ranked list cards |
| Comparison | Text + side-by-side stats |
| Question search | Text + question cards |

---

## SUB-PAGES (Accessed from within tabs)

### S1. Chapter Detail Page (from any chapter tap)

```
│  ← Back                        │
│  Equilibrium — Chemistry        │
│─────────────────────────────────│
│  ┌───────┐ ┌───────┐ ┌───────┐│
│  │ 35 Qs │ │12 Yrs │ │ 2.9/yr││
│  │ Total  │ │Active │ │ Avg   ││
│  └───────┘ └───────┘ └───────┘│
│                                 │
│  [Year Distribution Chart]      │
│  [Difficulty Pie Chart]         │
│  [Topic Breakdown List]         │
│  [All Questions List]           │
│  [Similar/Repeated Qs]          │
```

### S2. Repetition Clusters Page

```
│  ← Back                        │
│  🔄 Repeated Questions          │
│─────────────────────────────────│
│  Subject: [Chemistry▼]         │
│                                 │
│  Cluster #14 — 92% Similar      │
│  ┌────────────────────────────┐│
│  │ Q_2019: "Calculate the     ││
│  │ cell potential of..."      ││
│  │ Q_2022: "Find the EMF      ││
│  │ of the cell..."            ││
│  │ Chapter: Electrochemistry  ││
│  │ → Same concept, new numbers││
│  └────────────────────────────┘│
│                                 │
│  Cluster #7 — 87% Similar       │
│  ┌────────────────────────────┐│
│  │ Q_2016: "Among the..."    ││
│  │ Q_2020: "Which of the..." ││
│  │ Q_2024: "Select the..."   ││
│  └────────────────────────────┘│
```

---

## Navigation Flow Map

```mermaid
graph TD
    A[🏠 Home] --> B[📊 Analytics]
    A --> C[🔮 Predictions]
    A --> D[📝 Questions]
    A --> E[💬 Chat]

    B --> B1[Weightage View]
    B --> B2[Trends View]
    B --> B3[Gap View]

    B1 --> F[Chapter Detail]
    B2 --> F
    B3 --> F
    C --> F

    F --> D
    F --> G[Repetition Clusters]

    D --> H[Question Detail]
    H --> G

    E --> D
    E --> F
```

---

## Interaction Patterns

| Pattern | Where Used | Behavior |
|---|---|---|
| **Pull-to-refresh** | Home, Questions | Re-fetch data |
| **Infinite scroll** | Questions list | Load 20 more on scroll |
| **Expandable cards** | Predictions, Analytics | Tap card → expand details |
| **Filter pills** | Questions, Analytics | Toggle on/off, multi-select |
| **Swipe tabs** | Analytics sub-views | Swipe left/right between Weightage/Trends/Gaps |
| **Bottom sheet** | Question detail, Filters | Slides up from bottom |
| **Skeleton loaders** | All pages | Gray shimmer while loading |
| **Haptic feedback** | Tab switch, card tap | Light vibration on interaction |

---

## Screen Count Summary

| Screen | Type | Priority |
|---|---|---|
| Home Dashboard | Main Tab | P0 — Must have |
| Weightage View | Sub-tab | P0 |
| Trends View | Sub-tab | P0 |
| Gap Analysis View | Sub-tab | P0 |
| Predictions | Main Tab | P0 |
| Question Browser | Main Tab | P0 |
| Question Detail | Sub-page | P0 |
| Chat Assistant | Main Tab | P1 |
| Chapter Detail | Sub-page | P1 |
| Repetition Clusters | Sub-page | P1 |
| **Total: 10 screens** | | |
