import EleventyVitePlugin from "@11ty/eleventy-plugin-vite";
import tailwindcss from "@tailwindcss/vite";

export default function (eleventyConfig) {
  // Passthrough copy for CSS, scripts, and assets
  eleventyConfig.addPassthroughCopy({ "src/css": "css" });
  eleventyConfig.addPassthroughCopy({ "src/scripts": "scripts" });
  eleventyConfig.addPassthroughCopy({ "src/images": "images" });

  // Add date filters
  eleventyConfig.addFilter("year", (dateObj) => {
    if (!dateObj || dateObj === "now") {
      return new Date().getFullYear();
    }
    const d = new Date(dateObj);
    return isNaN(d.getFullYear()) ? new Date().getFullYear() : d.getFullYear();
  });

  eleventyConfig.addFilter("groupByYear", (items) => {
    if (!items || !Array.isArray(items)) return [];
    const groups = {};
    for (const item of items) {
      let year = null;
      if (item.data && item.data.year) {
        year = String(item.data.year);
      } else if (item.year) {
        year = String(item.year);
      } else if (item.data && item.data.date) {
        const d = new Date(item.data.date);
        year = !isNaN(d.getFullYear()) ? String(d.getFullYear()) : "Other";
      } else if (item.date) {
        const d = new Date(item.date);
        year = !isNaN(d.getFullYear()) ? String(d.getFullYear()) : "Other";
      } else {
        year = "Other";
      }
      if (!groups[year]) {
        groups[year] = [];
      }
      groups[year].push(item);
    }
    // Sort years descending (e.g. 2026, 2025, 2024)
    const sortedYears = Object.keys(groups).sort((a, b) => b.localeCompare(a));
    return sortedYears.map((year) => ({
      year,
      items: groups[year],
    }));
  });

  eleventyConfig.addFilter("readableDate", (dateObj) => {
    const d = (!dateObj || dateObj === "now") ? new Date() : new Date(dateObj);
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  });

  eleventyConfig.addFilter("htmlDateString", (dateObj) => {
    const d = new Date(dateObj);
    return d.toISOString().split("T")[0];
  });

  eleventyConfig.addFilter("slice", (array, limit) => {
    if (!Array.isArray(array)) return [];
    return array.slice(0, limit);
  });

  eleventyConfig.addFilter("primaryTag", (tags) => {
    if (!tags) return null;
    const arr = Array.isArray(tags) ? tags : [tags];
    return arr.find((t) => t !== "post") || null;
  });

  // Vite Plugin configuration with Tailwind CSS v4
  eleventyConfig.addPlugin(EleventyVitePlugin, {
    viteOptions: {
      plugins: [tailwindcss()],
    },
  });

  return {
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
