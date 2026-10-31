---
title: Designing Component-Driven Static Sites Without Client-Side Framework Bloat
date: 2026-09-28
description: How to maintain modular, reusable component patterns with server-rendered HTML while keeping JavaScript bundles near zero.
readingTime: 5 min read
tags:
  - Architecture
  - DesignSystems
  - Performance
---

Single-page applications (SPAs) often bring excessive runtime overhead for content-focused websites. But how do we achieve the modularity of React or Vue without sending 300KB of hydration runtime to the user's browser?

## The Component Pattern with Server Macros

Nunjucks macros provide first-class functional components on the server:

{% raw %}
```jinja2
{% macro projectCard(project) %}
  <article class="p-6 rounded-2xl bg-slate-900 border border-slate-800">
    <h3 class="text-lg font-bold text-white">{{ project.title }}</h3>
    <p class="text-sm text-slate-400">{{ project.description }}</p>
  </article>
{% endmacro %}
```
{% endraw %}

Whenever you need a project card, you simply invoke:

{% raw %}
```jinja2
{% for item in projects %}
  {{ projectCard(item) }}
{% endfor %}
```
{% endraw %}

## Benefits of the Macro Architecture

- **Zero Client Hydration Cost**: Everything renders ahead of time into static HTML.
- **Single Source of Truth**: When styling or markup needs to change, update only the macro definition.
- **Predictable Accessibility**: Semantic HTML tags are guaranteed across all card instances.

By treating template macros as our component layer, we achieve high developer ergonomics without compromising user load times.

