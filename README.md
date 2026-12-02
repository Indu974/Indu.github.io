# Indu Ghosh - 11ty + Tailwind CSS v4 + DaisyUI 5 + Motion + GSAP

A modern, fast, component-driven website built with the latest **Eleventy v3**, **Tailwind CSS v4**, **DaisyUI 5**, **Motion**, **GSAP**, and **Vite**.

## 🎨 Typography & Design Tokens

### Fonts

- **Headlines / Display / Brand**: `Fraunces` (Google Font &mdash; elegant variable optical-size serif)
- **Body / Interface**: `Sora` (Google Font &mdash; geometric, modern clean sans-serif)
- **Monospace / Code**: `Fira Code` (Google Font &mdash; developer programming font with ligatures)

### Light Mode (`data-theme="light"`)

- **Background**: `#F4F1E8` (Warm parchment cream)
- **Text**: `#2D3A1F` (Deep forest olive)
- **Primary**: `#2D3A1F`
- **Accent**: `#B8A678` (Warm wheat / muted gold)
- **Surface / Cards**: `#EAE6DB` (Elevated warm tone)

### Dark Mode (`data-theme="dark"`)

- **Background**: `#1A2340` (Midnight navy)
- **Text**: `#F4EAD5` (Warm antique cream)
- **Primary**: `#D4A574` (Warm terracotta amber)
- **Accent**: `#E8C77A` (Golden shimmer)
- **Surface / Cards**: `#243054` (Elevated midnight navy card)

---

## ✨ Radial Theme Transition & Microinteractions

1. **Radial Theme Transition**:
   - Driven by **GSAP** tactile button press (`scale: 0.78`), a relaxed **180ms anticipation pause**, and native **View Transitions API** circular reveal over **750ms** with fluid deceleration.
   - Originates from the exact center of the button.

2. **Clean Editorial Navbar**:
   - Left: **Indu Ghosh** in `Fraunces` display serif (no icon, no subtitle).
   - Right: All navigation links aligned right, grouped directly next to the theme toggle button.

3. **Hero Portrait Picture**:
   - Clean portrait photograph with ambient gradient glow and 3D perspective tilt (`.motion-card`).

4. **Interactive 3D Perspective Card Tilt (`.motion-card`)**:
   - Project cards, friend cards, and blog cards track the cursor with smooth 3D perspective rotation.

5. **Magnetic Action Buttons (`.motion-magnetic`)**:
   - Primary buttons subtly pull toward the cursor when hovered.

---

## 🌐 Pages & Routes

1. **Home (`/`)** &mdash; [`src/index.njk`](file:///c:/Users/amite\Development\Experiments\indughosh\src\index.njk)
2. **About (`/about/`)** &mdash; [`src/about.njk`](file:///c:/Users/amite\Development\Experiments\indughosh\src\about.njk)
3. **Projects (`/projects/`)** &mdash; [`src/projects.njk`](file:///c:/Users/amite\Development\Experiments\indughosh\src\projects.njk)
4. **Blog (`/blog/`)** &mdash; [`src/blog/index.njk`](file:///c:/Users/amite\Development\Experiments\indughosh\src\blog\index.njk)
5. **Resume (`/resume/`)** &mdash; [`src/resume.njk`](file:///c:/Users/amite\Development\Experiments\indughosh\src\resume.njk)
6. **Friends Webring (`/friends/`)** &mdash; [`src/friends.njk`](file:///c:/Users/amite\Development\Experiments\indughosh\src\friends.njk)

---

## 💻 Commands

```bash
# Start local development server with instant HMR
npm run dev

# Build production static bundle into _site/
npm run build
```
