import { gsap } from "gsap";
import { inView } from "motion";
import Lenis from "lenis";

function initApp() {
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
  // 2. ANIMATED MOBILE HAMBURGER MENU (GSAP Height Reveal + Icon Morph)
  // =========================================================================
  const menuBtn = document.getElementById("mobile-menu-button");
  const mobileNav = document.getElementById("mobile-menu");
  const hamburgerIcon = document.getElementById("hamburger-icon");
  const closeIcon = document.getElementById("close-icon");
  let isMenuOpen = false;

  function openMobileMenu() {
    isMenuOpen = true;
    menuBtn?.setAttribute("aria-expanded", "true");

    // Animate hamburger to close cross
    if (hamburgerIcon && closeIcon) {
      gsap.to(hamburgerIcon, {
        scale: 0,
        rotate: 90,
        duration: 0.18,
        ease: "power2.in",
        onComplete: () => {
          hamburgerIcon.classList.add("hidden");
          closeIcon.classList.remove("hidden");
          gsap.fromTo(
            closeIcon,
            { scale: 0, rotate: -90 },
            { scale: 1, rotate: 0, duration: 0.22, ease: "back.out(2)" }
          );
        },
      });
    }

    // Expand mobile nav smoothly
    mobileNav.classList.remove("hidden");
    const targetHeight = mobileNav.scrollHeight;

    gsap.killTweensOf(mobileNav);
    gsap.fromTo(
      mobileNav,
      { height: 0, opacity: 0 },
      {
        height: targetHeight,
        opacity: 1,
        duration: 0.35,
        ease: "power3.out",
        onComplete: () => {
          mobileNav.style.height = "auto";
        },
      }
    );

    // Stagger navigation link entries
    const navLinks = mobileNav.querySelectorAll(".mobile-nav-link");
    if (navLinks.length > 0) {
      gsap.fromTo(
        navLinks,
        { opacity: 0, y: -8, x: -6 },
        {
          opacity: 1,
          y: 0,
          x: 0,
          duration: 0.25,
          stagger: 0.04,
          ease: "power2.out",
          delay: 0.05,
        }
      );
    }
  }

  function closeMobileMenu(immediate = false) {
    if (!isMenuOpen) return;
    isMenuOpen = false;
    menuBtn?.setAttribute("aria-expanded", "false");

    // Animate close cross back to hamburger
    if (hamburgerIcon && closeIcon) {
      if (immediate) {
        closeIcon.classList.add("hidden");
        hamburgerIcon.classList.remove("hidden");
        gsap.set(hamburgerIcon, { scale: 1, rotate: 0 });
      } else {
        gsap.to(closeIcon, {
          scale: 0,
          rotate: -90,
          duration: 0.18,
          ease: "power2.in",
          onComplete: () => {
            closeIcon.classList.add("hidden");
            hamburgerIcon.classList.remove("hidden");
            gsap.fromTo(
              hamburgerIcon,
              { scale: 0, rotate: 90 },
              { scale: 1, rotate: 0, duration: 0.22, ease: "back.out(2)" }
            );
          },
        });
      }
    }

    if (immediate) {
      mobileNav.classList.add("hidden");
      mobileNav.style.height = "";
      mobileNav.style.opacity = "";
      return;
    }

    gsap.killTweensOf(mobileNav);
    gsap.to(mobileNav, {
      height: 0,
      opacity: 0,
      duration: 0.25,
      ease: "power3.in",
      onComplete: () => {
        mobileNav.classList.add("hidden");
        mobileNav.style.height = "";
        mobileNav.style.opacity = "";
      },
    });
  }

  if (menuBtn && mobileNav) {
    menuBtn.addEventListener("click", () => {
      if (isMenuOpen) {
        closeMobileMenu();
      } else {
        openMobileMenu();
      }
    });

    // Close menu smoothly when clicking any nav link
    mobileNav.querySelectorAll(".mobile-nav-link").forEach((link) => {
      link.addEventListener("click", () => {
        closeMobileMenu();
      });
    });

    // Automatically reset when resizing to desktop
    window.addEventListener("resize", () => {
      if (window.innerWidth >= 768 && isMenuOpen) {
        closeMobileMenu(true);
      }
    });
  }

  // =========================================================================
  // 3. HERO & SECTION ENTRANCE (GSAP)
  // =========================================================================
  const heroElements = document.querySelectorAll(".motion-hero");
  if (heroElements.length > 0) {
    gsap.fromTo(
      heroElements,
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.6, stagger: 0.1, ease: "power2.out" }
    );
  }

  inView("section", (info) => {
    const cards = info.target.querySelectorAll(".motion-card");
    if (cards.length > 0) {
      gsap.fromTo(
        cards,
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0, duration: 0.5, stagger: 0.08, ease: "power2.out" }
      );
    }
  });

  // =========================================================================
  // 4. INTERACTIVE 3D PERSPECTIVE CARD TILT & 5. MAGNETIC BUTTONS (GSAP)
  // =========================================================================
  if (!prefersReducedMotion) {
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
        gsap.to(card, {
          transform: "perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)",
          duration: 0.45,
          ease: "power2.out",
        });
      });
    });

    const magneticButtons = document.querySelectorAll(".motion-magnetic");
    magneticButtons.forEach((btn) => {
      btn.addEventListener("mousemove", (e) => {
        const rect = btn.getBoundingClientRect();
        const x = e.clientX - (rect.left + rect.width / 2);
        const y = e.clientY - (rect.top + rect.height / 2);

        gsap.to(btn, {
          x: x * 0.25,
          y: y * 0.25,
          duration: 0.2,
          ease: "power2.out",
        });
      });

      btn.addEventListener("mouseleave", () => {
        gsap.to(btn, {
          x: 0,
          y: 0,
          duration: 0.4,
          ease: "elastic.out(1, 0.4)",
        });
      });
    });
  }

  // =========================================================================
  // 6. 1-CLICK CLIPBOARD COPY (FOR BUILD-TIME CODE CARDS)
  // =========================================================================
  document.addEventListener("click", async (e) => {
    const copyBtn = e.target.closest(".code-copy-floating-btn");
    if (!copyBtn) return;
    const wrapper = copyBtn.closest(".code-block-wrapper") || copyBtn.parentElement;
    const code = wrapper ? wrapper.querySelector("code") : null;
    if (!code) return;

    try {
      await navigator.clipboard.writeText(code.innerText);
      const originalHtml = copyBtn.innerHTML;
      copyBtn.innerHTML = `
        <i class="ph ph-check text-sm text-success"></i>
        <span class="text-success font-medium">Copied!</span>
      `;
      setTimeout(() => {
        copyBtn.innerHTML = originalHtml;
      }, 2000);
    } catch (err) {
      console.error("Failed to copy code: ", err);
    }
  });
}

// Bulletproof execution: runs whether the DOM is still loading or already parsed
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}
