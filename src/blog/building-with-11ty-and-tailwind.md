---
title: Building Ultra-Fast Static Sites with Eleventy v3 and Tailwind CSS v4
date: 2026-10-15
description: A practical walkthrough on combining Eleventy 3's native ESM architecture with the speed and CSS-first configuration of Tailwind CSS v4.
readingTime: 4 min read
tags:
  - Eleventy
  - TailwindCSS
  - WebDev
---

Static site generators continue to be one of the best ways to build on the open web. In this post, we explore why pairing **Eleventy v3** with the newly streamlined **Tailwind CSS v4** engine produces a remarkably fast developer workflow and lightweight production output.

## The Evolution of 11ty v3

Eleventy v3 introduces native ECMAScript Modules (ESM) support by default. This makes importing modern JavaScript packages, plugins, and custom transforms completely painless:

```javascript
// eleventy.config.js
import EleventyVitePlugin from "@11ty/eleventy-plugin-vite";
import tailwindcss from "@tailwindcss/vite";

export default function(eleventyConfig) {
  eleventyConfig.addPlugin(EleventyVitePlugin, {
    viteOptions: {
      plugins: [tailwindcss()],
    },
  });
}
```

## Why Tailwind CSS v4 is a Game Changer

Tailwind CSS v4 has transitioned from JavaScript-based configurations (`tailwind.config.js`) to a pure **CSS-first configuration**. Everything starts with a single line:

```css
@import "tailwindcss";
```

### Key Advantages:
1. **Rust Oxide Engine**: Build times drop significantly. Even large templates are scanned in milliseconds.
2. **Native OKLCH Color Palette**: Vibrant, perceptually uniform color palettes out of the box.
3. **No Config Clutter**: Custom fonts, themes, and container rules live natively inside CSS using `@theme`.

## Reusable Components in Nunjucks

By defining Nunjucks macros for UI elements like cards, headers, and layout blocks, we avoid duplication while keeping our templates pure and server-rendered:

> Reusable code isn't just about reducing lines of code — it's about establishing clear design boundaries and consistency.

Stay tuned for more updates as we continue refining our static-first stack!

