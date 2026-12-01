// =============================================================================
// Eleventy (11ty) configuration
// =============================================================================
// Stack: Eleventy + Vite + Tailwind CSS v4 + Shiki (build-time highlighting)
//
// BASE_PATH (set by the deploy workflow) is the URL prefix for the site:
//   - "/"            → user/org site or custom domain
//   - "/repo-name/"  → project site at username.github.io/repo-name/
// =============================================================================

import EleventyVitePlugin from "@11ty/eleventy-plugin-vite";
import tailwindcss from "@tailwindcss/vite";
import MarkdownIt from "markdown-it";
import shiki from "@shikijs/markdown-it";
import {
  transformerNotationDiff,
  transformerNotationHighlight,
  transformerNotationFocus,
  transformerRemoveLineBreak,
} from "@shikijs/transformers";

// Base path for the deployed site. Falls back to "/" for local development.
const BASE_PATH = process.env.BASE_PATH || "/";

export default async function (eleventyConfig) {
  // ---------------------------------------------------------------------------
  // Markdown: markdown-it + Shiki
  // ---------------------------------------------------------------------------
  // Code blocks are highlighted at build time, so no highlighting JS ships to
  // the browser. Light and dark themes are both emitted as CSS variables.
  const md = MarkdownIt({
    html: true, // Allow raw HTML inside Markdown
    breaks: true, // Treat single newlines as <br>
    linkify: true, // Auto-link bare URLs
  });

  md.use(
    await shiki({
      themes: {
        light: "github-light",
        dark: "github-dark-default",
      },
      defaultColor: false, // Use CSS variables only (theme switching via CSS)
      fallbackLanguage: "txt", // Unknown languages render as plain text
      langAlias: {
        jinja2: "jinja",
        nunjucks: "jinja",
        njk: "jinja",
        sh: "bash",
        shell: "bash",
        zsh: "bash",
        js: "javascript",
        ts: "typescript",
        rs: "rust",
        py: "python",
        yml: "yaml",
      },
      transformers: [
        transformerRemoveLineBreak(), // Removes extra \n so lines don't get double-spaced
        transformerNotationDiff(), // // [!code ++] / // [!code --]
        transformerNotationHighlight(), // // [!code highlight]
        transformerNotationFocus(), // // [!code focus]
      ],
    })
  );

  // Wrap fenced code blocks at build time with permanent corner controls (Language Badge + Copy Button)
  const origFence = md.renderer.rules.fence;
  md.renderer.rules.fence = function (tokens, idx, options, env, self) {
    const token = tokens[idx];
    const info = token.info ? token.info.trim() : "";
    const rawLang = info.split(/\s+/)[0] || "";
    const renderedCode = origFence(tokens, idx, options, env, self);

    let langLabel = rawLang.toUpperCase();
    if (langLabel === "JS") langLabel = "JAVASCRIPT";
    if (langLabel === "TS") langLabel = "TYPESCRIPT";
    if (langLabel === "RS") langLabel = "RUST";
    if (langLabel === "PY") langLabel = "PYTHON";
    if (langLabel === "YML") langLabel = "YAML";
    if (langLabel === "JINJA2" || langLabel === "JINJA" || langLabel === "NJK") langLabel = "NUNJUCKS / JINJA";
    if (langLabel === "TXT" || langLabel === "TEXT" || !langLabel) langLabel = "ARCHITECTURE";

    const isDiagram = !rawLang || rawLang === "txt" || rawLang === "text";
    const badgeHtml = `<span class="code-lang-badge">${langLabel}</span>`;

    return `<div class="code-block-wrapper not-prose ${isDiagram ? "is-diagram" : ""}"><div class="code-block-corner-controls">${badgeHtml}<button type="button" class="code-copy-floating-btn" aria-label="Copy code to clipboard"><i class="ph ph-copy text-sm"></i><span>Copy</span></button></div>${renderedCode}</div>`;
  };

  eleventyConfig.setLibrary("md", md);

  // ---------------------------------------------------------------------------
  // Passthrough copy
  // ---------------------------------------------------------------------------
  // Copies these folders to the output as-is (input path → output path).
  eleventyConfig.addPassthroughCopy({ "src/css": "css" });
  eleventyConfig.addPassthroughCopy({ "src/scripts": "scripts" });
  eleventyConfig.addPassthroughCopy({ "src/images": "images" });

  // ---------------------------------------------------------------------------
  // Filters: dates
  // ---------------------------------------------------------------------------

  /**
   * Returns the four-digit year of a date.
   * Falls back to the current year for empty, "now" or invalid values.
   * Usage: {{ page.date | year }}
   */
  eleventyConfig.addFilter("year", (dateObj) => {
    if (!dateObj || dateObj === "now") {
      return new Date().getFullYear();
    }
    const d = new Date(dateObj);
    return isNaN(d.getFullYear()) ? new Date().getFullYear() : d.getFullYear();
  });

  /**
   * Formats a date for display, e.g. "Oct 31, 2026".
   * Uses the current date for empty or "now" values.
   * Usage: {{ post.date | readableDate }}
   */
  eleventyConfig.addFilter("readableDate", (dateObj) => {
    const d = !dateObj || dateObj === "now" ? new Date() : new Date(dateObj);
    if (isNaN(d)) return ""; // Guard against invalid dates
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  });

  /**
   * Returns an ISO date string (YYYY-MM-DD) for <time datetime="...">.
   * Returns "" for invalid dates instead of throwing.
   * Usage: <time datetime="{{ post.date | htmlDateString }}">
   */
  eleventyConfig.addFilter("htmlDateString", (dateObj) => {
    const d = new Date(dateObj);
    if (isNaN(d)) return "";
    return d.toISOString().split("T")[0];
  });

  // ---------------------------------------------------------------------------
  // Filters: collections
  // ---------------------------------------------------------------------------

  /**
   * Groups collection items by year, newest year first.
   * Year is taken from (in order): data.year, item.year, data.date, item.date.
   * Items with no usable year go into an "Other" group.
   * Returns: [{ year: "2026", items: [...] }, ...]
   * Usage: {% for group in collections.post | groupByYear %}
   */
  eleventyConfig.addFilter("groupByYear", (items) => {
    if (!items || !Array.isArray(items)) return [];

    /** Extracts a year string from a valid date value, or "Other". */
    const yearFromDate = (value) => {
      const d = new Date(value);
      return !isNaN(d.getFullYear()) ? String(d.getFullYear()) : "Other";
    };

    const groups = {};
    for (const item of items) {
      let year;
      if (item.data && item.data.year) {
        year = String(item.data.year);
      } else if (item.year) {
        year = String(item.year);
      } else if (item.data && item.data.date) {
        year = yearFromDate(item.data.date);
      } else if (item.date) {
        year = yearFromDate(item.date);
      } else {
        year = "Other";
      }
      (groups[year] ||= []).push(item);
    }

    // Sort years descending (e.g. 2026, 2025, 2024)
    return Object.keys(groups)
      .sort((a, b) => b.localeCompare(a))
      .map((year) => ({ year, items: groups[year] }));
  });

  /**
   * Returns the first `limit` items of an array or a standard slice(start, end)
   * on arrays and strings.
   * Usage: {{ collections.post | slice(3) }} or {{ name | slice(0, 1) }}
   */
  eleventyConfig.addFilter("slice", (value, startOrLimit, end) => {
    if (typeof value === "string" || Array.isArray(value)) {
      return end === undefined
        ? value.slice(0, startOrLimit)
        : value.slice(startOrLimit, end);
    }
    return [];
  });

  /**
   * Returns a post's main tag, ignoring the generic "post" tag.
   * Returns null if there isn't one.
   * Usage: {{ tags | primaryTag }}
   */
  eleventyConfig.addFilter("primaryTag", (tags) => {
    if (!tags) return null;
    const arr = Array.isArray(tags) ? tags : [tags];
    return arr.find((t) => t !== "post") || null;
  });

  // ---------------------------------------------------------------------------
  // Filters: Devicon icons
  // ---------------------------------------------------------------------------

  /**
   * Maps a technology name to its Devicon CSS classes.
   * Matching is case-insensitive and by substring, so "Next.js" and "nextjs"
   * both work. Returns "" if there is no match.
   * Usage: <i class="{{ 'TypeScript' | deviconClass }}"></i>
   */
  eleventyConfig.addFilter("deviconClass", (name) => {
    if (!name) return "";
    const n = name.toLowerCase().trim();

    // Order matters: more specific names must come before broader ones
    if (n.includes("typescript")) return "devicon-typescript-plain colored";
    if (n.includes("javascript")) return "devicon-javascript-plain colored";
    if (n.includes("react")) return "devicon-react-original colored";
    if (n.includes("next")) return "devicon-nextjs-plain";
    if (n.includes("tailwind")) return "devicon-tailwindcss-plain colored";
    if (n.includes("eleventy") || n.includes("11ty"))
      return "devicon-eleventy-plain colored";
    if (n.includes("vite")) return "devicon-vite-plain colored";
    if (n.includes("node")) return "devicon-nodejs-plain colored";
    if (n.includes("express")) return "devicon-express-original";
    if (n.includes("postgres")) return "devicon-postgresql-plain colored";
    if (n.includes("redis")) return "devicon-redis-plain colored";
    if (n.includes("sqlite")) return "devicon-sqlite-plain colored";
    if (n.includes("graphql")) return "devicon-graphql-plain colored";
    if (n === "go" || n.includes("golang")) return "devicon-go-plain colored";
    if (n.includes("rust")) return "devicon-rust-original";
    if (n.includes("python")) return "devicon-python-plain colored";
    if (n.includes("docker")) return "devicon-docker-plain colored";
    if (n.includes("git")) return "devicon-git-plain colored";
    if (n.includes("linux")) return "devicon-linux-plain";
    if (n.includes("html")) return "devicon-html5-plain colored";
    if (n.includes("css")) return "devicon-css3-plain colored";
    if (n.includes("playwright")) return "devicon-playwright-plain colored";
    if (n.includes("jest")) return "devicon-jest-plain colored";
    if (n.includes("storybook")) return "devicon-storybook-plain colored";
    if (n.includes("figma")) return "devicon-figma-plain colored";
    return "";
  });

  // ---------------------------------------------------------------------------
  // Vite plugin (with Tailwind CSS v4)
  // ---------------------------------------------------------------------------
  eleventyConfig.addPlugin(EleventyVitePlugin, {
    viteOptions: {
      // Public base path for built assets (from the deploy workflow)
      base: BASE_PATH,
      plugins: [tailwindcss()],
    },
  });

  // ---------------------------------------------------------------------------
  // Eleventy settings
  // ---------------------------------------------------------------------------
  return {
    // Prefix applied by the `| url` filter in templates
    pathPrefix: BASE_PATH,

    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
      data: "_data",
    },
    templateFormats: ["html", "njk", "md"],
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
  };
}