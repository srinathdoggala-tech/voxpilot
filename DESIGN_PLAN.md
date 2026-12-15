# VoxPilot — Design Plan

## Product & Audience

**Product**: VoxPilot — Enterprise-grade real-time Voice AI Agent platform. Frame-based pipeline architecture, 60+ AI service integrations (STT, TTS, LLM), WebRTC transports, multi-worker orchestration, sub-millisecond latency observability, barge-in/interruption handling.

**Audience**: Developers/technical — API-first, SDKs, customization. They read latency metrics, debug pipeline frames, configure provider fallbacks, write custom processors.

**Primary Job**: Give developers a real-time view into the voice pipeline — live waveform, streaming transcript, latency breakdown (STT → LLM TTFT → TTS TTFA → E2E), agent routing decisions, interruption events. The interface IS the observability tool.

---

## Visual Direction: "Signal Processing Control Room"

Not a SaaS dashboard. Not a marketing site. A **developer's oscilloscope for voice pipelines**.

The visual language comes from:
- **Audio engineering**: VU meters, oscilloscope traces, signal flow diagrams
- **Terminal/IDE**: Monospace data, dense information, keyboard-first
- **Distributed systems**: Pipeline topology, node graphs, real-time telemetry
- **Real-time systems**: Motion that represents actual data flow, not decoration

**The memorable element**: A live, animated waveform that *is* the hero — not a decorative illustration, but the actual audio signal flowing through the pipeline, with latency markers overlaid in real time.

---

## Color Palette (Core: 6 named values)

| Token | Hex | Role |
|-------|-----|------|
| `void` | `#080C0F` | Deepest background — control room darkness with blue undertone |
| `surface` | `#10181F` | Primary surface — panels, containers |
| `elevated` | `#1A2430` | Raised elements — modals, dropdowns, active pipeline nodes |
| `signal` | `#E8A838` | **The accent** — amber/gold oscilloscope trace, VU meter peak, active signal |
| `text` | `#E4E8EC` | Primary text — high contrast, slightly cool |
| `muted` | `#6A7580` | Secondary text, inactive elements |

**Semantic extensions** (derived, not core):
- `signal-dim` `#B88828` — dimmed signal state
- `live` `#00D4AA` — actively streaming/recording
- `interrupt` `#E84D4D` — barge-in, interruption, errors
- `border` `#24303E` — subtle divisions
- `void-hover` `#0D1318` — hover on void background

**Why this palette**: The amber `signal` is the *only* warm color — it reads as "analog signal in a digital system." It appears on the waveform trace, active latency markers, live indicators. Everything else is cool/neutral. No acid green, no terracotta, no gradient washes.

---

## Typography

| Role | Family | Weights | Usage |
|------|--------|---------|-------|
| **Display** | **Space Grotesk** | 400, 500, 600, 700 | Headlines, key metrics (latency values), pipeline stage labels |
| **UI / Body** | **IBM Plex Sans** | 400, 500, 600 | Body copy, UI labels, form controls, navigation |
| **Mono** | **JetBrains Mono** | 400, 500, 600 | Code snippets, latency numbers (ms), frame IDs, provider names, JSON |

**Type Scale** (modular scale, base 1rem = 16px):

| Token | Size | Line Height | Weight | Family |
|-------|------|-------------|--------|--------|
| `display-xl` | 3.5rem (56px) | 1.1 | 600 | Space Grotesk |
| `display-lg` | 2.5rem (40px) | 1.15 | 500 | Space Grotesk |
| `display-md` | 1.75rem (28px) | 1.2 | 500 | Space Grotesk |
| `display-sm` | 1.25rem (20px) | 1.3 | 500 | Space Grotesk |
| `heading-lg` | 1.5rem (24px) | 1.3 | 600 | IBM Plex Sans |
| `heading-md` | 1.25rem (20px) | 1.35 | 600 | IBM Plex Sans |
| `heading-sm` | 1rem (16px) | 1.4 | 600 | IBM Plex Sans |
| `body-lg` | 1.125rem (18px) | 1.6 | 400 | IBM Plex Sans |
| `body` | 1rem (16px) | 1.6 | 400 | IBM Plex Sans |
| `body-sm` | 0.875rem (14px) | 1.5 | 400 | IBM Plex Sans |
| `mono-lg` | 1rem (16px) | 1.5 | 500 | JetBrains Mono |
| `mono` | 0.875rem (14px) | 1.5 | 400 | JetBrains Mono |
| `mono-sm` | 0.75rem (12px) | 1.4 | 400 | JetBrains Mono |
| `label` | 0.75rem (12px) | 1.3 | 500 | IBM Plex Sans (uppercase avoided) |

**Anti-defaults applied**:
- No single-word accent coloring in headlines
- No ALL CAPS labels (uses `label` token with 500 weight, normal case)
- No eyebrow labels above headings
- Monospace reserved for *data*, not UI labels

---

## Spacing & Layout Tokens

| Token | Value | Usage |
|-------|-------|-------|
| `space-1` | 4px | Base unit |
| `space-2` | 8px | Tight element gaps |
| `space-3` | 12px | Standard gaps |
| `space-4` | 16px | Component padding |
| `space-5` | 24px | Section gaps |
| `space-6` | 32px | Major section gaps |
| `space-7` | 48px | Page-level gaps |
| `space-8` | 64px | Hero/top-level gaps |

**Border radius**: `radius-sm` 4px, `radius-md` 8px, `radius-lg` 12px — *not* uniform. Inputs: 6px. Panels: 8px. Modals: 12px. Buttons: 6px. No "one radius everywhere."

**Container widths**:
- `container-narrow`: 720px (text-heavy)
- `container-standard`: 1024px (standard)
- `container-wide`: 1440px (pipeline view, metrics)
- `container-full`: 100% (waveform canvas)

**Alignment**: Left-aligned by default. Centered only for true hero moments. Monospace data right-aligned in tables.

---

## Layout Concept (ASCII Wireframes)

### Primary View: Pipeline Observatory (Desktop ≥1024px)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  VoxPilot                                    [Status: LIVE] [Session: abc123] │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │  WAVEFORM CANVAS (real-time, 16kHz PCM)                             │   │
│   │  ▁▂▃▅▆▇█▇▆▅▃▂▁  ▁▂▃▅▆▇  ▁▂▃▅▆▇█▇▆▅▃▂▁  ▁▂▃▅▆▇█▇▆▅▃▂▁                │   │
│   │  ┌─STT─┐  ┌─LLM─┐    ┌─TTS─┐  Latency: STT 42ms │ TTFT 180ms │      │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
├─────────────────────────────────────────────────────────────────────────────┤
│  PIPELINE TOPOLOGY                    │  LIVE METRICS                       │
│  ┌─────────────────────────────────┐  │  ┌──────────────┬──────────────┐   │
│  │  [Mic] → [VAD] → [STT] → [Router]   │  │ STT Latency    │ 42 ms        │   │
│  │         ↓        ↓        ↙  ↘     │  │ LLM TTFT       │ 180 ms       │   │
│  │      [Knowledge] [Task] [Support]  │  │ TTS TTFA       │ 95 ms        │   │
│  │         ↘        ↓        ↙        │  │ E2E Turnaround │ 317 ms       │   │
│  │           → [TTS] → [Speaker]      │  │ Interruptions  │ 0            │   │
│  └─────────────────────────────────┘  │  └──────────────┴──────────────┘   │
│                                       │                                     │
│  TRANSCRIPT STREAM                    │  PROVIDER STATUS                    │
│  ┌─────────────────────────────────┐  │  ┌────────────┬─────┬────────────┐ │
│  │ User: "What's the weather?"     │  │  │ Deepgram     │ ●   │ Connected  │ │
│  │ Assistant: "It's sunny, 72°F"   │  │  │ OpenAI GPT-4 │ ●   │ Streaming  │ │
│  │ User: "Wait, I meant Tokyo"     │  │  │ Cartesia     │ ●   │ Connected  │ │
│  │ ▲ INTERRUPTION at 2.3s          │  │  │ Chroma       │ ○   │ Standby    │ │
│  └─────────────────────────────────┘  │  └────────────┴─────┴────────────┘ │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Mobile (≤640px) — Stacked, Scrollable

```
┌─────────────────────────────┐
│ VoxPilot          [LIVE ●]  │
├─────────────────────────────┤
│  WAVEFORM (full width)      │
│  ▁▂▃▅▆▇█▇▆▅▃▂▁ ▁▂▃▅▆▇       │
│  STT 42ms • TTFT 180ms      │
├─────────────────────────────┤
│  PIPELINE (horizontal scroll)│
│  [Mic]→[VAD]→[STT]→[Router]→│
│        ↓      ↓    ↙   ↘    │
│     [Know] [Task] [Supp]    │
├─────────────────────────────┤
│  METRICS (cards, stacked)   │
│  ┌────────────────────────┐ │
│  │ STT Latency    42 ms   │ │
│  │ LLM TTFT       180 ms  │ │
│  │ TTS TTFA       95 ms   │ │
│  │ E2E            317 ms  │ │
│  └────────────────────────┘ │
├─────────────────────────────┤
│  TRANSCRIPT                 │
│  User: "What's weather?"    │
│  Assistant: "Sunny, 72°F"   │
│  ▲ INTERRUPTION 2.3s        │
├─────────────────────────────┤
│  PROVIDERS (collapsible)    │
└─────────────────────────────┘
```

---

## Component Architecture

### Core Components

| Component | Responsibility | Key Props |
|-----------|----------------|-----------|
| `WaveformCanvas` | Real-time WebGL/Canvas2D audio visualization, latency markers overlay | `audioData: Float32Array`, `latencyMarkers: LatencyMarker[]`, `isLive: boolean` |
| `PipelineTopology` | Interactive node graph of frame processors, highlights active path | `nodes: PipelineNode[]`, `edges: PipelineEdge[]`, `activePath: string[]` |
| `MetricsPanel` | Dense data display: latency breakdown, counters, sparklines | `metrics: PipelineMetrics`, `compact?: boolean` |
| `TranscriptStream` | Streaming transcript with interruption markers, speaker labels | `segments: TranscriptSegment[]`, `maxSegments?: number` |
| `ProviderStatus` | Grid of provider connection states, latency, health | `providers: ProviderStatus[]` |
| `SessionHeader` | Session ID, connection status, duration, controls | `session: SessionInfo`, `onDisconnect: () => void` |

### Supporting Components

| Component | Responsibility |
|-----------|----------------|
| `LatencyBadge` | Single metric: label + value (mono) + unit + trend sparkline |
| `StatusIndicator` | ● Live / ○ Standby / ◐ Connecting / ✕ Error — color-coded |
| `PipelineNode` | Topology node: processor name, type badge, latency, throughput |
| `InterruptMarker` | Visual marker on waveform + transcript: "▲ INTERRUPTION at 2.3s" |
| `ConnectionBanner` | Top banner: WebSocket state, reconnecting, session expiry |

---

## Motion Principles

| Motion | Trigger | Duration | Easing | Purpose |
|--------|---------|----------|--------|---------|
| Waveform render | Continuous (60fps) | — | — | **Data**, not decoration |
| Latency marker appear | New turn complete | 300ms | ease-out | Draw attention to new data |
| Pipeline node highlight | Active processor changes | 150ms | ease-out | Show data flow direction |
| Transcript segment slide | New segment arrives | 200ms | ease-out | Preserve reading position |
| Panel expand/collapse | User click | 250ms | ease-in-out | Reveal/hide density |
| Connection state change | WebSocket event | 200ms | ease-out | Communicate state change |

**No**: Fade-in-up on scroll, hover transitions on every card, stagger animations, decorative parallax.

**Yes**: Motion that *is* the data (waveform), motion that answers "what just changed?" (new latency marker, node highlight, transcript segment).

---

## Design Principles (The "Rules")

1. **Signal over chrome** — The waveform, latency numbers, pipeline topology *are* the interface. No decorative cards, no gradient washes, no "hero illustrations."

2. **Technical honesty** — Monospace for data (latency, frame IDs, provider names). Proportional for prose. No fake "code font" for UI labels.

3. **Real-time feel** — Motion represents actual pipeline state. A node highlights *because* a frame passed through it. A marker appears *because* a turn completed.

4. **Density with hierarchy** — Developers scan dense data. Use typographic weight, mono vs. proportional, color (signal vs. muted), spatial grouping — not cards with shadows.

5. **Pipeline as structure** — The frame-based architecture (Mic → VAD → STT → Router → Agents → TTS → Speaker) is the information architecture. The topology view mirrors the code.

6. **One warm color** — `signal` amber appears *only* on active signal: waveform trace, live latency markers, recording indicator. Everything else cool/neutral.

7. **No template chrome** — No ALL-CAPS eyebrows. No middle-dot meta strings. No spaced em-dash labels. No `→` on buttons. No tinted near-black pretending to be black.

---

## Review Against Generic Defaults

| Default Cluster | VoxPilot Decision |
|-----------------|-------------------|
| Warm cream + terracotta | **Rejected** — `void`/`surface`/`elevated` cool dark; `signal` amber is *only* warm |
| Near-black + acid green | **Rejected** — `signal` is amber (analog), `live` is cyan (digital active), not acid green |
| Broadsheet newspaper | **Rejected** — Left-aligned technical density, not justified columns |
| SaaS card kit | **Rejected** — No uniform cards, no soft shadows, no gradient washes. Panels use `border` + `elevated` |
| Template chrome | **Rejected** — No eyebrows, no middle dots, no spaced em-dash, no `→` arrows, no monospace UI labels |

---

## Implementation Stack

- **Framework**: Next.js 14+ (App Router), React 18, TypeScript
- **Styling**: Tailwind CSS v4 (CSS-first config, `@theme` directive)
- **Canvas**: HTML5 Canvas 2D (waveform) — lighter than WebGL, sufficient for 16kHz
- **State**: React Query / SWR for server state, Zustand for client UI state
- **Real-time**: Native WebSocket + RTVI protocol (Pipecat's `RTVIProcessor`)
- **Fonts**: `@fontsource/space-grotesk`, `@fontsource/ibm-plex-sans`, `@fontsource/jetbrains-mono`

---

## Next Steps

1. **Set up Tailwind v4 theme** with tokens above (`@theme` in `globals.css`)
2. **Build `WaveformCanvas`** — the memorable element, test with mock audio data
3. **Build `PipelineTopology`** — SVG-based node graph, highlight active path
4. **Build `MetricsPanel`** — dense data, mono numbers, sparklines
5. **Build `TranscriptStream`** — virtualized list, interruption markers
6. **Assemble `PipelineObservatory`** page — the primary view
7. **Critique & refine** — reduce motion, check contrast, verify density reads on mobile