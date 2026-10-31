---
layout: layouts/casestudy.njk
title: "StaticPulse CMS"
description: "A Git-backed headless markdown publishing platform tailored for 11ty and static site generators."
date: 2025-08-01
year: "2025"
featured: true
status: "Open Source"
role: "Creator & Lead Full-Stack Architect"
timeline: "3 Months · 2025"
focus: "Static Sites, Git API, Markdown"
outcome: "Built an open-source headless publishing system with zero database dependencies, adopted by over 450 technical writers and developer blogs."
link: "https://example.com/staticpulse"
github: "https://github.com/example/staticpulse"
tags: ["project", "Eleventy", "Node.js", "Markdown", "Edge Functions"]
---

## 1. Context

Content creators and engineering teams building with modern static site generators (like 11ty, Astro, and Hugo) frequently face an unfortunate dilemma:
- **Traditional Headless CMSs** (Contentful, Sanity) enforce monthly subscription fees, database vendor lock-in, and proprietary schema definitions that take content outside of source control.
- **Raw Git Workflows** require content writers to learn Git CLI commands, handle merge conflicts, clone massive repositories, and write raw YAML frontmatter in terminal editors.

The goal of **StaticPulse** was to create a zero-database, serverless editorial dashboard where writers get a fluid, Notion-like rich text editor while all content commits automatically as clean Markdown and frontmatter into their GitHub repositories.

---

## 2. Outcome

- **Zero Database Infrastructure**: 100% serverless edge runtime consuming 0 MB of persistent database storage and $0 hosting overhead.
- **Over 450 Active Deployments**: Starred 1,200+ times on GitHub and used across production developer blogs, documentation sites, and digital gardens.
- **Sub-Second Static Previews**: Real-time side-by-side rendering powered by incremental 11ty build caches.

---

## 3. Key Stages

### Stage 1: Edge Authentication & GitHub App Handshake
We engineered a stateless OAuth exchange running on Cloudflare Workers. Writers authenticate with GitHub permissions scoped strictly to content directories, eliminating the need to store sensitive access tokens on third-party servers.

### Stage 2: Notion-Style WYSIWYG Markdown Engine
Using a custom ProseMirror and Tiptap foundation, we built an editorial interface that automatically translates visual formatting (callouts, image galleries, footnotes, table structures) into pure CommonMark-compliant Markdown with clean YAML frontmatter.

### Stage 3: Instant Live Preview Architecture
We integrated Eleventy's incremental build pipeline with Vite HMR over WebSockets. As writers type in the dashboard, content drafts compile and render in an adjacent preview iframe with sub-200ms latency.

### Stage 4: Git-Native Media Optimization Pipeline
Uploaded images are converted to modern WebP format on the client before being committed directly to the repository's media directory via the GitHub Tree API, guaranteeing zero external CDN dependencies.

---

## 4. Final Design & Architecture

```
┌────────────────────────────────────────────────────────┐
│             StaticPulse Client Dashboard               │
│   Tiptap WYSIWYG Editor ──► CommonMark Serializer      │
│   WebP Image Compression ──► Direct Base64 Payloads    │
└──────────────────────────┬─────────────────────────────┘
                           │ Authenticated REST/GraphQL
┌──────────────────────────▼─────────────────────────────┐
│              Serverless Edge Relay Worker              │
│   GitHub App OAuth & Scoped Branch Permissions         │
│   Atomic Git Commit Batching via Tree API              │
└──────────────────────────┬─────────────────────────────┘
                           │ Git Commit & PR
┌──────────────────────────▼─────────────────────────────┐
│                 GitHub Content Repo                    │
│   src/posts/*.md ──► 11ty CI Build ──► Static Deploy   │
└────────────────────────────────────────────────────────┘
```

---

## 5. Measurable Impact

- **Editorial Onboarding**: Non-technical writers published their first articles in **under 4 minutes** without touching a terminal.
- **Hosting Cost**: **$0.00 / month** for individual authors, utilizing Cloudflare free-tier workers and static GitHub pages.
- **Data Integrity**: **100% content ownership**—all revisions remain permanent Git commits in the user's private repository.

---

## 6. Learnings & Next Steps

### Key Learnings:
- **Git Tree API is vastly superior to single-file commits**: Batching image uploads and markdown edits into a single atomic tree commit prevents cluttering git history with messy micro-commits.
- **Writers hate merge conflicts**: Implementing soft branch locks when multiple users edit the same markdown file prevented 95% of merge disputes.

### Next Steps & Roadmap:
- Adding Git LFS support for high-resolution video and podcast audio assets.
- Building custom schema generators for complex relational collections.
