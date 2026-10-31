import { gsap } from "gsap";
import { animate, spring, inView } from "motion";
import Lenis from "lenis";

document.addEventListener("DOMContentLoaded", () => {
  // =========================================================================
  // 0. BUTTERY SMOOTH SCROLLING (Lenis + GSAP RAF)
  // =========================================================================
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let lenis = null;

  if (!prefersReducedMotion) {
    lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      wheelMultiplier: 1.0,
      touchMultiplier: 1.5,
      infinite: false,
    });

    // Synchronize Lenis with GSAP's high-precision ticker
    gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);

    // Smooth scroll for all hash anchor links (e.g. Back to Top, #top, in-page IDs)
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener("click", (e) => {
        const targetId = anchor.getAttribute("href");
        if (targetId && targetId !== "#") {
          e.preventDefault();
          const targetEl = targetId === "#top" ? 0 : document.querySelector(targetId);
          if (targetEl !== null) {
            lenis.scrollTo(targetEl, {
              offset: 0,
              duration: 1.2,
              easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            });
          }
        }
      });
    });
  }

  // =========================================================================
  // 1. THEME SWITCHER WITH GSAP & RADIAL VIEW TRANSITIONS
  // =========================================================================
  const themeToggle = document.getElementById("theme-toggle");
  const sunIcon = document.getElementById("theme-icon-sun");
  const moonIcon = document.getElementById("theme-icon-moon");

  function syncThemeIcons(theme) {
    if (theme === "dark") {
      sunIcon?.classList.remove("hidden");
      moonIcon?.classList.add("hidden");
    } else {
      sunIcon?.classList.add("hidden");
      moonIcon?.classList.remove("hidden");
    }
  }

  function updateThemeUI(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
    syncThemeIcons(theme);
  }

  // Initialize icons based on current theme
  const initialTheme = document.documentElement.getAttribute("data-theme") || "light";
  syncThemeIcons(initialTheme);

  themeToggle?.addEventListener("click", async (event) => {
    const currentTheme = document.documentElement.getAttribute("data-theme") || "light";
    const nextTheme = currentTheme === "dark" ? "light" : "dark";

    // A. GSAP Tactile Button Press
    gsap.to(themeToggle, {
      scale: 0.78,
      duration: 0.1,
      ease: "power2.inOut",
      yoyo: true,
      repeat: 1,
    });

    // B. Tactile anticipation pause (180ms) so the circle blooms a bit slower after the click
    await new Promise((resolve) => setTimeout(resolve, 180));

    // C. Check View Transitions API support and reduced motion preference
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!document.startViewTransition || prefersReducedMotion) {
      updateThemeUI(nextTheme);
      return;
    }

    // D. Compute origin precisely at the center of the theme toggle button
    const rect = themeToggle.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;

    // E. Calculate distance to the furthest screen corner
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    // F. Start Native View Transition
    const transition = document.startViewTransition(() => {
      updateThemeUI(nextTheme);
    });

    try {
      await transition.ready;

      // G. Hardware-accelerated circular reveal with slower, smoother bloom
      document.documentElement.animate(
        [
          { clipPath: `circle(0px at ${x}px ${y}px)` },
          { clipPath: `circle(${endRadius}px at ${x}px ${y}px)` },
        ],
        {
          duration: 750,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
          pseudoElement: "::view-transition-new(root)",
        }
      );

      // H. GSAP Icon Rotation & Pop
      const activeIcon = nextTheme === "dark" ? sunIcon : moonIcon;
      if (activeIcon) {
        gsap.fromTo(
          activeIcon,
          { rotate: -120, scale: 0.4, opacity: 0 },
          { rotate: 0, scale: 1, opacity: 1, duration: 0.5, ease: "back.out(2)" }
        );
      }
    } catch (err) {
      console.warn("Theme transition error:", err);
    }
  });

  // =========================================================================
  // 2. MOBILE MENU ACCESSIBILITY TOGGLE
  // =========================================================================
  const menuBtn = document.getElementById("mobile-menu-button");
  const mobileNav = document.getElementById("mobile-menu");
  if (menuBtn && mobileNav) {
    menuBtn.addEventListener("click", () => {
      const isExpanded = menuBtn.getAttribute("aria-expanded") === "true";
      menuBtn.setAttribute("aria-expanded", !isExpanded);
      mobileNav.classList.toggle("hidden");
    });
  }

  // =========================================================================
  // 3. MOTION HERO & SECTION ENTRANCE
  // =========================================================================
  const heroElements = document.querySelectorAll(".motion-hero");
  if (heroElements.length > 0) {
    animate(
      heroElements,
      { opacity: [0, 1], y: [20, 0] },
      { delay: (i) => i * 0.1, duration: 0.6, easing: spring({ damping: 18, stiffness: 120 }) }
    );
  }

  inView("section", (info) => {
    const cards = info.target.querySelectorAll(".motion-card");
    if (cards.length > 0) {
      animate(
        cards,
        { opacity: [0, 1], y: [24, 0] },
        { delay: (i) => i * 0.08, duration: 0.5, easing: spring({ damping: 20, stiffness: 140 }) }
      );
    }
  });

  // =========================================================================
  // 4. INTERACTIVE 3D PERSPECTIVE CARD TILT
  // =========================================================================
  const tiltCards = document.querySelectorAll(".motion-card");
  tiltCards.forEach((card) => {
    card.addEventListener("mousemove", (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      const rotateX = ((y - centerY) / centerY) * -6;
      const rotateY = ((x - centerX) / centerX) * 6;

      card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.015, 1.015, 1.015)`;
      card.style.transition = "transform 0.08s ease-out";
    });

    card.addEventListener("mouseleave", () => {
      animate(
        card,
        { transform: "perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)" },
        { easing: spring({ damping: 15, stiffness: 180 }) }
      );
    });
  });

  // =========================================================================
  // 5. MAGNETIC MICROINTERACTION FOR ACTION BUTTONS
  // =========================================================================
  const magneticButtons = document.querySelectorAll(".motion-magnetic");
  magneticButtons.forEach((btn) => {
    btn.addEventListener("mousemove", (e) => {
      const rect = btn.getBoundingClientRect();
      const x = e.clientX - (rect.left + rect.width / 2);
      const y = e.clientY - (rect.top + rect.height / 2);

      animate(
        btn,
        { x: x * 0.25, y: y * 0.25 },
        { duration: 0.2, easing: "ease-out" }
      );
    });

    btn.addEventListener("mouseleave", () => {
      animate(
        btn,
        { x: 0, y: 0 },
        { easing: spring({ damping: 12, stiffness: 200 }) }
      );
    });
  });

  // =========================================================================
  // 6. GSAP INFINITE VERTICAL CLOCK TICKING SCROLLER
  // =========================================================================
  function initVerticalClockTicker({
    trackId,
    interval = 1.8,
    duration = 0.55,
    iconId = null,
    staggerDelay = 0,
  }) {
    const track = document.getElementById(trackId);
    if (!track) return;

    const originalItems = Array.from(track.children);
    if (originalItems.length === 0) return;

    // Clone the first item to the end for seamless infinite looping
    const clone = originalItems[0].cloneNode(true);
    track.appendChild(clone);

    const totalSteps = originalItems.length;
    const totalItems = totalSteps + 1;
    const percentPerStep = 100 / totalItems;

    const iconEl = iconId ? document.getElementById(iconId) : null;
    let rotationDeg = 0;

    const tl = gsap.timeline({
      repeat: -1,
      delay: staggerDelay,
    });

    for (let i = 0; i < totalSteps; i++) {
      tl.to(
        track,
        {
          yPercent: -((i + 1) * percentPerStep),
          duration: duration,
          ease: "back.out(1.5)", // Snappy mechanical click/clock ticking feeling
        },
        `+=${interval}`
      );

      if (iconEl) {
        rotationDeg += 60;
        tl.to(
          iconEl,
          {
            rotate: rotationDeg,
            duration: 0.35,
            ease: "power2.out",
          },
          "<" // Synchronized with the tick!
        );
      }
    }

    // Instantly reset position to 0% with no transition (matches clone)
    tl.set(track, { yPercent: 0 });
    if (iconEl && rotationDeg >= 360) {
      tl.set(iconEl, { rotate: 0 });
      rotationDeg = 0;
    }
  }

  // Initialize Hero Focus Ticker (rotates every 1.8s with clock icon sync)
  initVerticalClockTicker({
    trackId: "clock-ticker-track",
    interval: 1.8,
    duration: 0.55,
    iconId: "clock-ticker-icon",
  });

  // Initialize Secondary Strip Tickers
  initVerticalClockTicker({
    trackId: "clock-sub-track-1",
    interval: 2.2,
    duration: 0.5,
    staggerDelay: 0.3,
  });

  initVerticalClockTicker({
    trackId: "clock-sub-track-2",
    interval: 2.2,
    duration: 0.5,
    staggerDelay: 0.6,
  });
});
