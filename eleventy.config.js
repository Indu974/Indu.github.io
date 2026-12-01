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
import fs from "node:fs";
import path from "node:path";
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

  // Wrap Markdown tables in a horizontally scrollable container for narrow mobile viewports
  const origTableOpen = md.renderer.rules.table_open;
  const origTableClose = md.renderer.rules.table_close;
  md.renderer.rules.table_open = function (tokens, idx, options, env, self) {
    const inner = origTableOpen
      ? origTableOpen(tokens, idx, options, env, self)
      : self.renderToken(tokens, idx, options);
    return `<div class="prose-table-wrapper">${inner}`;
  };
  md.renderer.rules.table_close = function (tokens, idx, options, env, self) {
    const inner = origTableClose
      ? origTableClose(tokens, idx, options, env, self)
      : self.renderToken(tokens, idx, options);
    return `${inner}</div>`;
  };

  eleventyConfig.setLibrary("md", md);

  // Render inline Markdown (bold, links, inline code) inside CMS text fields
  eleventyConfig.addFilter("mdInline", (value) => {
    if (typeof value !== "string") return "";
    return md.renderInline(value);
  });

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

  /**
   * Returns a full ISO-8601 UTC timestamp for Atom feeds & structured data.
   * Usage: {{ post.date | isoDateString }}
   */
  eleventyConfig.addFilter("isoDateString", (dateObj) => {
    const d = !dateObj || dateObj === "now" ? new Date() : new Date(dateObj);
    if (isNaN(d)) return new Date().toISOString();
    return d.toISOString();
  });

  /**
   * Returns the newest valid date across a collection for feed <updated>.
   */
  eleventyConfig.addFilter("newestDate", (items) => {
    if (!Array.isArray(items) || items.length === 0) {
      return new Date().toISOString();
    }
    let latest = 0;
    for (const item of items) {
      const d = new Date(item.date || item.data?.date || 0);
      if (!isNaN(d.getTime()) && d.getTime() > latest) {
        latest = d.getTime();
      }
    }
    return latest > 0 ? new Date(latest).toISOString() : new Date().toISOString();
  });

  /**
   * Resolves a path or relative URL against the site's canonical base URL.
   * Usage: {{ page.url | absoluteUrl(site.url) }}
   */
  eleventyConfig.addFilter("absoluteUrl", (urlPath, baseUrl) => {
    if (!urlPath) return baseUrl || "";
    if (/^https?:\/\//i.test(urlPath)) return urlPath;
    const cleanBase = String(baseUrl || "").replace(/\/+$/, "");
    const cleanPath = String(urlPath).startsWith("/")
      ? String(urlPath)
      : `/${urlPath}`;
    return `${cleanBase}${cleanPath}`;
  });

  /**
   * Builds Schema.org JSON-LD structured data for the current page.
   */
  eleventyConfig.addFilter("buildJsonLd", (ctx) => {
    if (!ctx || ctx.noindex) return "";
    const site = ctx.site || {};
    const author = site.author || {};
    const baseUrl = String(site.url || "").replace(/\/+$/, "");
    const abs = (u) => {
      if (!u) return baseUrl;
      if (/^https?:\/\//i.test(u)) return u;
      return `${baseUrl}${String(u).startsWith("/") ? u : `/${u}`}`;
    };

    const sameAs = Array.isArray(site.socials)
      ? site.socials.map((s) => s.url).filter(Boolean)
      : [];

    const personSchema = {
      "@type": "Person",
      "@id": `${baseUrl}/#person`,
      name: author.name || site.title,
      url: `${baseUrl}/`,
      jobTitle: author.role,
      description: author.bio || site.description,
      image: abs(author.avatar || "/images/indu.jpg"),
      ...(author.location
        ? {
            homeLocation: {
              "@type": "Place",
              name: author.location,
            },
          }
        : {}),
      ...(sameAs.length ? { sameAs } : {}),
    };

    const websiteSchema = {
      "@type": "WebSite",
      "@id": `${baseUrl}/#website`,
      url: `${baseUrl}/`,
      name: site.title,
      description: site.description,
      publisher: { "@id": `${baseUrl}/#person` },
    };

    const pageUrl = abs(ctx.canonicalUrl || ctx.pageUrl || "/");
    const pageTitle = ctx.pageTitle || site.title;
    const pageDesc = ctx.pageDesc || site.description;
    const pageImage = abs(ctx.image || "/images/indu.jpg");
    const graph = [];

    if (ctx.seoKey === "home") {
      graph.push(websiteSchema, personSchema);
    } else if (ctx.seoKey === "about" || ctx.seoKey === "resume") {
      graph.push(personSchema, {
        "@type": "ProfilePage",
        url: pageUrl,
        name: pageTitle,
        description: pageDesc,
        mainEntity: { "@id": `${baseUrl}/#person` },
      });
    } else if (ctx.isPost) {
      const keywords = Array.isArray(ctx.tags)
        ? ctx.tags.filter((t) => t !== "post")
        : [];
      graph.push(personSchema, {
        "@type": "BlogPosting",
        headline: pageTitle,
        description: pageDesc,
        url: pageUrl,
        mainEntityOfPage: { "@type": "WebPage", "@id": pageUrl },
        image: pageImage,
        ...(ctx.date ? { datePublished: new Date(ctx.date).toISOString() } : {}),
        author: { "@id": `${baseUrl}/#person` },
        publisher: { "@id": `${baseUrl}/#person` },
        ...(keywords.length ? { keywords: keywords.join(", ") } : {}),
      });
      graph.push({
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${baseUrl}/` },
          { "@type": "ListItem", position: 2, name: "Blog", item: `${baseUrl}/blog/` },
          { "@type": "ListItem", position: 3, name: pageTitle, item: pageUrl },
        ],
      });
    } else if (ctx.isCaseStudy) {
      const keywords = Array.isArray(ctx.tags)
        ? ctx.tags.filter((t) => t !== "project")
        : [];
      graph.push(personSchema, {
        "@type": "TechArticle",
        headline: pageTitle,
        description: pageDesc,
        url: pageUrl,
        mainEntityOfPage: { "@type": "WebPage", "@id": pageUrl },
        image: pageImage,
        ...(ctx.date ? { datePublished: new Date(ctx.date).toISOString() } : {}),
        author: { "@id": `${baseUrl}/#person` },
        publisher: { "@id": `${baseUrl}/#person` },
        ...(keywords.length ? { keywords: keywords.join(", ") } : {}),
      });
      graph.push({
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${baseUrl}/` },
          { "@type": "ListItem", position: 2, name: "Projects", item: `${baseUrl}/projects/` },
          { "@type": "ListItem", position: 3, name: pageTitle, item: pageUrl },
        ],
      });
    } else {
      graph.push(personSchema, {
        "@type": "CollectionPage",
        url: pageUrl,
        name: pageTitle,
        description: pageDesc,
        isPartOf: { "@id": `${baseUrl}/#website` },
      });
      graph.push({
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${baseUrl}/` },
          { "@type": "ListItem", position: 2, name: pageTitle, item: pageUrl },
        ],
      });
    }

    return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(
      /<\/script/gi,
      "<\\/script",
    );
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
  // Vite's production build only treats .html files as entrypoints and wipes
  // non-HTML files in _site/; preserve Eleventy-generated SEO files at root.
  const preserveSeoRootAssets = () => {
    const seoFiles = ["sitemap.xml", "robots.txt", "feed.xml"];
    let captured = [];
    return {
      name: "preserve-seo-root-assets",
      buildStart() {
        const tempDir = path.resolve(".11ty-vite");
        captured = [];
        for (const name of seoFiles) {
          const srcPath = path.join(tempDir, name);
          if (fs.existsSync(srcPath)) {
            captured.push({ name, source: fs.readFileSync(srcPath, "utf8") });
          }
        }
        // Keep stable un-hashed /images/* copies so og:image, twitter:image,
        // JSON-LD image URLs, and site.webmanifest icon paths never 404.
        const imagesDir = path.join(tempDir, "images");
        if (fs.existsSync(imagesDir)) {
          const collectImages = (dir, relBase = "images") => {
            for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
              const full = path.join(dir, entry.name);
              const rel = path.posix.join(relBase, entry.name);
              if (entry.isDirectory()) {
                collectImages(full, rel);
              } else {
                captured.push({ name: rel, source: fs.readFileSync(full) });
              }
            }
          };
          collectImages(imagesDir);
        }
      },
      generateBundle() {
        for (const asset of captured) {
          this.emitFile({
            type: "asset",
            fileName: asset.name,
            source: asset.source,
          });
        }
      },
    };
  };

  eleventyConfig.addPlugin(EleventyVitePlugin, {
    viteOptions: {
      // Public base path for built assets (from the deploy workflow)
      base: BASE_PATH,
      plugins: [tailwindcss(), preserveSeoRootAssets()],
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