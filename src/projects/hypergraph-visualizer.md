---
layout: layouts/casestudy.njk
title: "HyperGraph Visualizer"
description: "Interactive WebGL and canvas-based graph engine to visualize million-node knowledge graphs in real time."
date: 2025-11-10
year: "2025"
featured: true
status: "Active"
role: "Graphics & Frontend Systems Engineer"
timeline: "4 Months · 2025"
focus: "WebGL, Three.js, Graph Theory"
outcome: "Engineered a GPU-accelerated graph renderer capable of sustaining 60 FPS across 1.2M nodes while slashing client memory overhead by 85%."
link: "https://example.com/hypergraph"
github: "https://github.com/example/hypergraph"
tags: ["project", "JavaScript", "WebGL", "Three.js", "Algorithms"]
---

## 1. Context

Enterprise cybersecurity analysts and threat intelligence investigators were struggling with traditional data exploration tools. When investigating cyber threat networks or corporate ownership topologies, graph datasets regularly scale to over **1,000,000 entities and 4,000,000 interconnecting relationships**.

Existing web solutions built on SVG (such as D3 force layouts) or standard 2D HTML5 canvas elements choked and froze the browser tab above 15,000 nodes. Analysts had to wait minutes for queries or rely on heavy desktop software that lacked cloud collaboration.

My mandate was to design an interactive, in-browser graph visualization engine capable of rendering 1M+ entities with fluid 60 FPS panning, zooming, and dynamic semantic filtering.

---

## 2. Outcome

- **Real-Time 60 FPS Performance**: Sustained 60 FPS during continuous camera movement and clustering queries on 1.2 million active nodes.
- **85% Memory Reduction**: Reduced client RAM consumption from 1.8 GB to under 260 MB through compact TypedArray buffers and GPU instancing.
- **Immediate Analyst Adoption**: Deployed across 3 security operations centers (SOC), reducing average investigation times from 45 minutes to under 8 minutes.

---

## 3. Key Stages

### Stage 1: Performance Profiling & Bottleneck Identification
Benchmarking revealed that DOM object allocations and garbage collection cycles were the primary cause of browser frame drops. Rendering 50,000 DOM or Three.js Object3D elements created millions of JavaScript objects that triggered continuous garbage collection pauses.

### Stage 2: GPU Instancing & Custom Shaders
We abandoned individual mesh geometry in favor of Three.js `InstancedBufferGeometry`:
- All node positions, colors, and radii are stored in contiguous `Float32Array` buffers uploaded to GPU VRAM once.
- Custom GLSL vertex and fragment shaders compute projection, size attenuation, and interactive highlights entirely on GPU hardware threads in single draw calls.

### Stage 3: Off-Thread Physics Simulation with Web Workers
Force-directed layout calculations (Barnes-Hut quadtree algorithms) were decoupled from the UI thread and executed inside dedicated Web Workers utilizing `SharedArrayBuffer` for zero-copy memory synchronization.

### Stage 4: Spatial Indexing & Level of Detail (LOD)
To allow fluid interactive hover, selection, and search, we implemented an in-memory 3D Octree. When the camera zooms out, distant node clusters automatically merge into volumetric hulls, drastically minimizing GPU fill-rate overhead.

---

## 4. Final Design & Architecture

```
┌────────────────────────────────────────────────────────┐
│                   Main Browser Thread                  │
│   Camera Navigation (GSAP / Orbit Controls)            │
│   Octree Spatial Hover Queries (16ms deadline)         │
└──────────────────────────┬─────────────────────────────┘
                           │ SharedArrayBuffer
┌──────────────────────────▼─────────────────────────────┐
│                   Web Worker Cluster                   │
│   Barnes-Hut N-Body Force Simulation (Off-Thread)      │
│   Dynamic Graph Partitioning & Clustering              │
└──────────────────────────┬─────────────────────────────┘
                           │ Zero-Copy VRAM Upload
┌──────────────────────────▼─────────────────────────────┐
│                      GPU Pipeline                      │
│   Instanced Vertex Shader (Position & Size)            │
│   Fragment Shader (SDF Circle Rendering & Glow)        │
└────────────────────────────────────────────────────────┘
```

### Vertex Shader Optimization
```glsl
// shaders/instancedNode.vert
attribute vec3 instancePosition;
attribute vec3 instanceColor;
attribute float instanceRadius;

varying vec3 vColor;

void main() {
  vColor = instanceColor;
  vec4 mvPosition = modelViewMatrix * vec4(instancePosition, 1.0);
  gl_PointSize = instanceRadius * (400.0 / -mvPosition.z);
  gl_Position = projectionMatrix * mvPosition;
}
```

---

## 5. Measurable Impact

- **Node Scale Capacity**: Expanded from 15,000 nodes (legacy SVG engine) to **1,200,000 nodes** without frame drops.
- **Initial Graph Load Time**: Dropped from 24.2 seconds to **1.4 seconds** using binary Protobuf streaming.
- **SOC Investigation Speed**: Analysts reported a **5.6x speedup** in identifying root-cause attack vectors.

---

## 6. Learnings & Next Steps

### Key Learnings:
- **Zero-copy memory pipelines are essential**: Avoiding JSON serialization across worker boundaries was the single biggest contributor to sustained 60 FPS frame rates.
- **Perceptual LOD beats raw precision**: Users cannot differentiate 20,000 individual nodes at high zoom levels; procedural clustering improves readability and performance simultaneously.

### Next Steps & Roadmap:
- Transitioning shader pipelines to WebGPU for direct compute shader force simulation.
- Adding temporal playback sliders to animate network graph evolution over historical timeframes.
