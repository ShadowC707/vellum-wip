# 🖋️ Vellum — Tablet-First Handwriting Music Notation Editor

**Vellum** is a "Digital Paper" web application designed for composing music notation naturally with a stylus. 

Instead of forcing users into rigid UI grids or multi-click notation menus, Vellum captures raw pen strokes on a dynamic staff, groups them in real-time, recognizes musical symbols via a neural network, and renders pristine VexFlow notation—while keeping your original handwriting seamlessly accessible underneath.

---

## 💡 Core Philosophy & Design Principles

Most notation software treats music as a spreadsheet. **Vellum treats music as paper.**

1. **Ink is Permanent, Render is Transient:** Raw stylus strokes (`Ink layer`) are the fundamental source of truth. They are never deleted or discarded. When validation or rendering happens, the clean score (`Score layer`) is projected over the ink.
2. **True Stylus & Tablet Ergonomics:** Strict hardware pointer filtering (`pointerType === 'pen'`) guarantees zero-latency palm rejection, allowing composers to rest their hand naturally on the screen without triggering UI glitches.
3. **The "Stroke Group" as the Atomic Unit:** All CRUD operations, ML recognition, spatial editing, and rendering revolve around the `StrokeGroup`—an isolated symbol containing raw Douglas-Peucker simplified strokes, bounding box coordinates, and neural recognition metadata.
4. **Human-Driven Timing (Stream Auditor):** We do not force notes into rigid measure containers. Users draw barlines manually. A passive, reactive auditor audits the rhythmic math ($\sum d_i$) on the fly, gently highlighting overflowing notes in red rather than blocking the creative flow.

---

## 🏛️ Architectural Highlights

### 1. Spatial Alignment & The "Domino Shift"
To ensure that handwritten notes and rendered symbols share the same visual screen coordinates, Vellum bypasses traditional auto-formatters in favor of absolute positioning (`TickContext`). 
When notes overlap physically, Vellum applies an algorithmic **Domino Shift**—an $O(n)$ rightward sweep that dynamically resolves bounding-box collisions and proportionally shifts raw ink coordinates to maintain perfect ink-to-print harmony.

### 2. Svelte 5 Runes & State Mutation
The frontend is built entirely around **Svelte 5 Runes** (`$state`, `$derived`, `$props`) for granular, high-performance reactivity without virtual DOM overhead. 
Complex mathematical transformations (such as **MusicWheel Transposition** or Harmonization) execute as **Hard State Mutations**. These transformations generate pristine *"Computed Nodes"* (`isComputed: true`), cleanly overriding the underlying handwriting for mathematically generated notes.

### 3. Overwrite & Hinting Mechanics
Editing a note does not require deleting it. Users simply draw over an existing group to append strokes. The frontend transmits the appended strokes along with the `previous_result` as an ML Hint to the FastAPI backend, drastically improving contextual recognition accuracy during rapid revisions.

---

## 🛠️ Tech Stack

- **Frontend:**
  - **Framework:** Svelte 5 (strictly leveraging Runes for state architecture)
  - **Language:** TypeScript
  - **Music Rendering Engine:** VexFlow 5 (Custom absolute TickContext positioning)
- **Backend:**
  - **Framework:** FastAPI (Python 3.x)
  - **ML Pipeline:** Asynchronous neural symbol recognition (Notes, Clefs, Barlines)
- **Algorithms:** Douglas-Peucker stroke simplification, Custom Domino Shift collision solver, Stream Rhythmic Auditor

---

## 🚀 Status & Roadmap (Work in Progress)

Vellum is currently in active development, transitioning from core spatial layout stabilization to intelligent editing mechanics:

- [x] **Core System:** A4 dynamic pagination, `StrokeGroup` state engineering, Project CRUD.
- [x] **Backend Contract:** Real-time pause grouping, Douglas-Peucker simplification, asynchronous ML recognition requests.
- [x] **Dual-Layer Layout:** Absolute VexFlow rendering + "Hover-to-reveal-ink" handwriting inspection.
- [ ] **Ergonomics & Tablet UI:** Collapsible toolbar states and strict hardware Palm Rejection.
- [ ] **Domino Shift Engine:** Dynamic horizontal spacing dictionary and ink-layer collision sweeps.
- [ ] **Passive Stream Auditor:** $\sum d_i$ rhythmic sliding window validation and visual error tagging.
- [ ] **MusicWheel Transformations:** Hard state mutation for algorithmic transposition and harmonization.

---

## 💻 Getting Started (Development Setup)

### Prerequisites
- **Node.js** 18+ & **pnpm** / **npm**
- **Python** 3.10+

### 1. Frontend Setup (`vellum-frontend`)
```bash
cd vellum-frontend
npm install
npm run dev
```

_The Svelte 5 editor will be available at `http://localhost:5173`._

### 2. Backend API Setup (`vellum-backend`)

Bash

```
cd vellum-backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install fastapi uvicorn
uvicorn main:app --reload --port 8000
```

_API docs and recognition schemas can be inspected at `http://localhost:8000/docs`._

## 🤝 Contributing & Research

This project explores novel human-computer interaction (HCI) concepts in digital music notation. Discussions regarding stroke grouping algorithms, spatial layout mathematics, and ML recognition dictionaries are highly encouraged!