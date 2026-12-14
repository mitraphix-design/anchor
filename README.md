# Mitraphix Anchor Tools - Precision Vector Cleanup & Tangency Suite 🚀

A production-grade Adobe Illustrator ExtendScript suite engineered for type designers, logo artists, and vector illustrators. Combines automated redundant anchor point selection (with multi-tiered script and calligraphic font protection) and mathematical Bézier extrema tangency insertion directly on native Illustrator paths—100% headless, plugin-free, and non-destructive.

![Mitraphix Anchor Tools Preview](screenshot.png)

## 📥 Download Latest Release
[![Download v2.0.0](https://img.shields.io/badge/Download-v2.0.0--Stable-blue?style=for-the-badge&logo=gitlab)](https://gitlab.com/mitraphix/anchor/-/releases)

> 🚀 **[Click Here to Download the Latest Scripts from GitLab Releases](https://gitlab.com/mitraphix/anchor/-/releases)**

Built by **[Mitraphix Design](https://gitlab.com/mitraphix)**, this suite is optimized for precision, typographical fidelity, and seamless integration into professional graphic production workflows.

---

## 🎬 Video Demonstration

[![Mitraphix Anchor Tools Video Demonstration](https://img.youtube.com/vi/jGz4z0P8EDA/hqdefault.jpg)](https://youtu.be/jGz4z0P8EDA)

Click the thumbnail above to watch the demonstration on YouTube.

---

## 🚀 Core Technical Highlights

* **Modular Architecture for Stability:** The suite deliberately separates extrema placement from redundant anchor selection into two distinct tools. Merging both operations into a single monolithic script creates excessive memory overhead and risks crashing Adobe Illustrator during complex path calculations on dense vectors or outlined fonts.
* **Headless & Action-Ready Execution:** Both scripts operate 100% silently without modal dialogs, alerts, or UI reflow lag, enabling instantaneous execution via Illustrator Actions, keyboard shortcuts, or the Mitraphix Script Launcher.
* **Two-Tier Universal Classification Engine:** Intelligently distinguishes essential shape nodes from redundant geometry across geometric sans-serifs, modern display typefaces, intricate script calligraphy, and complex custom logo paths.
* **Non-Destructive Selection Workflow:** Rather than triggering destructive native deletion—which breaks open closed paths or destroys adjacent Bézier handle continuity—`MX_Unwanted_Anchor_Selector.jsx` cleanly selects confirmed redundant anchors (`PathPointSelection.ANCHORPOINT`) for curvature-preserving Smart Removal.
* **Script & Calligraphic Font Safeguards:** Employs true-tangent vector dot-product calculations (> 80°) and narrow handle-divergence guards (< 30°) to protect delicate calligraphic tips, loops, and asymmetric cusps from accidental flattening.
* **Native Bézier Extrema Mathematics:** `MX_Native_Tangency_Adder.jsx` uses analytical derivatives to find exact horizontal ($dy/dt = 0$) and vertical ($dx/dt = 0$) curve extrema, inserting flawless axis-aligned tangencies (0°, 90°, 180°, 270°) using De Casteljau's algorithm.
* **Zero External Script Dependencies:** Built purely in ES3 Adobe ExtendScript. Requires no third-party runtime plugins, Node.js runtimes, or external DLLs.
* **Deep Hierarchy Traversal:** Recursively processes regular paths (`PathItem`), nested groups (`GroupItem`), and compound paths (`CompoundPathItem`).

---

## 🧹 Script 1: MX Unwanted Anchor Selector (`v2.0 Universal Edition`)

A silent, headless script that scans active artwork, evaluates each anchor point against a two-tier mathematical classification engine, and highlights redundant anchors without corrupting path contours.

> [!WARNING]
> **The Problem with Native Deletion:** Standard Adobe Illustrator tools (such as pressing the `Delete` / `Backspace` key, or using the native *Delete Anchor Point Tool* `[-]`) either break open closed paths or destroy Bézier handle continuity, severely distorting surrounding curves. This script is engineered to pair with smart curvature-preserving tools (e.g. Astute Graphics PathScribe/InkScribe) to maintain 100% curve fidelity.

### 🎯 Targeted Redundant Anchors
* **Line Sitters:** Flat or smooth points that sit along continuous curves or straight spans without defining curvature or directional shifts.
* **Micro-Handle Points:** Smooth anchors whose handle lengths fall below **0.5 pt** (automatically scaled for document units in points or millimeters), eliminating microscopic rasterization artefacts and sub-pixel noise.

### 🛡️ Two-Tier Protection Architecture

An anchor point is classified as **essential** (and left unselected) if it fulfills any of the following criteria:

#### Tier 1 — Classic Geometric Shape Anchors
| Guard | Threshold / Criterion | Geometry Protected |
|---|---|---|
| **Corner** | Angle deviation $> 3^\circ$ (0-handle) or sharp anchor turn ($< 25^\circ$ or $> 155^\circ$) with unaligned handles ($> 5^\circ$) | True directional path changes, acute geometric vertices, and sharp angle transitions. |
| **Tangency** | 2 handles, flanked by 2 curved segments, both handles within $0.5^\circ$ of 0°, 90°, 180°, or 270° | Mathematically precise horizontal and vertical curve-to-curve transitions. |
| **Connector** | Boundary between straight and curved segments (1 or 2 handles); or 1-handle asymmetric cusp with anchor turn $> 15^\circ$ | Smooth transitions from lines to arcs, and intentional calligraphic crotches/joints. |
| **Sharp Cusp** | 2-handle divergence between **30° and 150°** | Classic V-shaped interior and exterior letterform cusps (e.g., `A`, `V`, `M`, `W`). |

#### Tier 2 — Script Font & Calligraphic Sharp Corner Protection
Specially engineered to resolve edge cases in brush scripts, handwritten lettering, and ornate flourishes:

| Guard | Threshold / Criterion | Geometry Protected |
|---|---|---|
| **Geometric Sharp Corner** | True tangent turn **$> 80^\circ$** (`SHARP_CORNER_THRESHOLD`) | Evaluates true incoming and outgoing handle direction vectors using the vector dot product: $\cos\theta = \frac{\mathbf{u} \cdot \mathbf{v}}{\|\mathbf{u}\| \|\mathbf{v}\|}$. Catches acute points where anchor-to-anchor geometry under-reports sharpness. |
| **Sharp Handle Cusp** | Handle divergence **$< 30^\circ$** AND anchor turn deviation **$> 50^\circ$** | Protects ultra-narrow, pointed script loops and pen-lift terminals where handles form a tight, near-parallel V-shape. |

### ⚙️ Tuning Parameters
* `SHARP_CORNER_THRESHOLD = 80.0`: Located within the Tier 2 section of `MX_Unwanted_Anchor_Selector.jsx`. Increase to make corner detection more selective; decrease to protect broader corner transitions.

---

## 📐 Script 2: MX Native Tangency Adder

A mathematical curve-subdivision utility that scans selected vector paths, locates missing horizontal and vertical extrema, and introduces clean, smooth anchor points at the exact mathematical apexes.

### 🔬 Mathematical Engine & Mechanics
1. **Quadratic Derivative Analysis:**  
   Given a cubic Bézier segment defined by $P_0$ (start anchor), $P_1$ (outgoing handle), $P_2$ (incoming handle), and $P_3$ (end anchor), the parametric derivative is:
   $$\frac{d}{dt} B(t) = 3(1-t)^2 (P_1 - P_0) + 6(1-t)t (P_2 - P_1) + 3t^2 (P_3 - P_2) = at^2 + bt + c$$
   The script solves $at^2 + bt + c = 0$ for both $X$ (vertical tangents) and $Y$ (horizontal tangents) dimensions to find all root parameters $t \in (0.001, 0.999)$.

2. **De Casteljau Subdivision:**  
   When a valid root $t$ is identified, the curve is split cleanly at parameter $t$ using De Casteljau's algorithm into two continuous cubic Bézier segments with exact coordinate derivation:
   * Retains the original contour curve with zero visual deformation.
   * Inserts a new `PointType.SMOOTH` anchor point with right and left direction handles oriented exactly along the orthogonal axis (0°, 90°, 180°, or 270°).
   * Dynamically rebuilds path points without corrupting compound path index boundaries.

3. **Production Benefit:**  
   Proper extrema placement is essential for clean font exports (OTF/TTF/WOFF), CNC cutting paths, pen-plotter routines, and predictable bounding box calculations.

---

## 🛠️ System Requirements & Compatibility

* **Adobe Illustrator:** CS6, CC 2018 through modern CC 2026 releases.
* **Scripting Engine:** Adobe ExtendScript (JavaScript 1.5 / ES3). 100% self-contained with no external dependencies or runtime installations.
* **Supported Vector Objects:** Single Paths (`PathItem`), Grouped Artwork (`GroupItem`), and Compound Paths (`CompoundPathItem`).
* **Document Units:** Supports Points and Millimeters (automatically scales micro-handle detection thresholds).
* **Platform:** Fully verified on macOS and Windows.
* **Execution Mode:** 100% Headless & Silent (zero modal popups or alerts; ideal for recording into Illustrator Actions and binding to dedicated keyboard shortcuts / Function keys).

---

## 🛠️ Installation & Usage

### 1. Installation & Launching

* 🚀 **Recommended:** Run both scripts via the **[Mitraphix Script Launcher](https://gitlab.com/mitraphix/mitraphix-script-launcher)** for instant, one-click access directly inside your workspace without digging through menus.
* **Alternative:** Go to **File > Scripts > Other Script...** and select either `MX_Native_Tangency_Adder.jsx` or `MX_Unwanted_Anchor_Selector.jsx`.
* *(Tip: To make them permanently accessible from the menu, drop the `.jsx` files into your Illustrator presets scripts folder and restart Illustrator)*:
  * **Windows:** `C:\Program Files\Adobe\Adobe Illustrator <Version>\Presets\<Locale>\Scripts\`
  * **macOS:** `/Applications/Adobe Illustrator <Version>/Presets/<Locale>/Scripts/`

---

### 2. Recommended Production Workflow

#### Step 1: Extrema & Tangency Placement
* **Target:** Outlined text, expanded logos, icons, or complex vector artwork.
* **Action:** Select the artwork and run `MX_Native_Tangency_Adder.jsx`.
* **Details:** Calculates and inserts missing orthogonal tangency points (0°, 90°, 180°, 270°). Completely safe to run on paths with existing tangencies, as it only adds anchors where extrema are missing.

#### Step 2: Redundant Anchor Selection
* **Action:** Keep the artwork selected and run `MX_Unwanted_Anchor_Selector.jsx`.
* **Details:** Silently analyzes the path geometry via its two-tier protection engine and highlights only the redundant anchors and micro-handles (`< 0.5 pt`), keeping corners, connectors, and calligraphic cusps safe.

#### Step 3: Curvature-Preserving Smart Removal
* **Tool Required:** Astute Graphics **PathScribe** or **InkScribe** panel.
* **Action:** With the redundant points highlighted from Step 2, click the **Smart Remove Point** button in the PathScribe or InkScribe panel.
* **Result:** Removes all selected redundant points in a single click while automatically recalculating remaining Bézier handles to preserve 100% of the original curve integrity without manual re-drawing.

---

## 💼 About Mitraphix Design

Mitraphix Design is committed to delivering high-quality visual communication, precision vector typography tools, and professional workflow automations. The Mitraphix Anchor Tools suite was created to eliminate manual path cleanup tedium and bridge the gap between creative vector artwork and mathematically pristine production assets.

**Founder & Developer:** Suman Mitra  
**Brand:** Mitraphix Design  
**Official Repository:** [GitLab Profile](https://gitlab.com/mitraphix)  
**YouTube Channel:** [Mitraphix on YouTube](https://www.youtube.com/@mitraphix)

---

## ❤️ Support the Project

If **Mitraphix Anchor Tools** saves you time and speeds up your workflow, consider supporting its development! Your contributions help keep these tools maintained, documented, and freely available.

[![PayPal Donate](https://img.shields.io/badge/PayPal-Donate-00457C?style=for-the-badge&logo=paypal&logoColor=white)](https://paypal.me/mitraphix)

---
Copyright (c) 2026 Mitraphix Design. All rights reserved.
