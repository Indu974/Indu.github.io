import { gsap } from "gsap";
import Lenis from "lenis";

function initHeroAscii(prefersReducedMotion) {
	document.querySelectorAll("[data-hero-ascii]").forEach((canvas) => {
		initAsciiCanvas(canvas, prefersReducedMotion);
	});
}

function initAsciiCanvas(canvas, prefersReducedMotion) {
	const section = canvas.parentElement;
	const context = canvas.getContext("2d", { alpha: true });
	if (!section || !context) {
		console.warn("ASCII gradient could not initialize a 2D canvas context.");
		return;
	}

	const glyphs = " .,:;+=*#%@";
	const letterGlyphs =
		"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*+-=/<>[]{}";
	const letterGlitch = canvas.dataset.asciiEffect === "letter-glitch";
	const glyphSet = letterGlitch ? letterGlyphs : glyphs;
	const paletteProperties = [
		"--color-primary",
		"--color-secondary",
		"--color-accent",
	];
	const pointer = { x: 0, y: 0, active: false };
	const click = { x: 0, y: 0, time: -Infinity };

	let colors = [];
	let width = 0;
	let height = 0;
	let pixelRatio = 1;
	let cellWidth = 10;
	const cellHeight = 15;
	let columns = 0;
	let rows = 0;
	let slotW = 0;
	let slotH = 0;
	let atlas = null;

	// Cached layout bounds (updated on resize / pointerenter to avoid forced layout during scroll)
	let cachedLeft = 0;
	let cachedDocTop = 0;

	// Precomputed grid typed arrays rebuilt only on resize
	let cellX = new Float32Array(0);
	let cellY = new Float32Array(0);
	let cellStaticVal = new Float32Array(0);
	let cellVerticalFade = new Float32Array(0);
	let cellWaveBase = new Float32Array(0);
	let cellNoiseBase = new Float32Array(0);
	let cellColorIdx = new Uint8Array(0);

	let frame = 0;
	let lastFrame = 0;
	let isInViewport = true;

	function refreshColors() {
		const styles = getComputedStyle(document.documentElement);
		colors = paletteProperties
			.map((property) => styles.getPropertyValue(property).trim())
			.filter(Boolean);
	}

	function rebuildAtlas() {
		if (!colors.length) return;
		slotW = Math.ceil(cellWidth + 4);
		slotH = Math.ceil(cellHeight + 2);

		if (!atlas) {
			atlas = document.createElement("canvas");
		}
		atlas.width = Math.max(1, Math.round(glyphSet.length * slotW * pixelRatio));
		atlas.height = Math.max(1, Math.round(colors.length * slotH * pixelRatio));

		const atlasCtx = atlas.getContext("2d");
		if (!atlasCtx) return;

		atlasCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
		atlasCtx.clearRect(0, 0, glyphSet.length * slotW, colors.length * slotH);
		atlasCtx.font = '12px "Geist Mono", ui-monospace, monospace';
		atlasCtx.textAlign = "center";
		atlasCtx.textBaseline = "middle";

		for (let c = 0; c < colors.length; c += 1) {
			atlasCtx.fillStyle = colors[c];
			const cy = c * slotH + slotH / 2;
			for (let g = 0; g < glyphSet.length; g += 1) {
				if (!letterGlitch && g === 0) continue; // Space glyph is empty
				atlasCtx.fillText(glyphSet[g], g * slotW + slotW / 2, cy);
			}
		}
	}

	function rebuildGrid() {
		if (!width || !height || !colors.length) return;
		cellWidth = width < 640 ? 9 : 10;
		columns = Math.ceil(width / cellWidth);
		rows = Math.ceil(height / cellHeight);
		const count = columns * rows;

		cellX = new Float32Array(count);
		cellY = new Float32Array(count);
		cellStaticVal = new Float32Array(count);
		cellVerticalFade = new Float32Array(count);
		cellWaveBase = new Float32Array(count);
		cellNoiseBase = new Float32Array(count);
		cellColorIdx = new Uint8Array(count);

		const ambientX = width * 0.58;
		const ambientY = height * 0.16;
		const invAmbientW = 1 / (width * 0.72);
		const invAmbientH = 1 / (height * 0.72);
		const invFadeH = 1 / (height * 0.92);
		const maxColorIdx = colors.length - 1;

		let idx = 0;
		for (let row = 0; row < rows; row += 1) {
			const y = row * cellHeight + cellHeight / 2;
			const verticalFade = Math.max(0, 1 - y * invFadeH);
			const normY = y / height;
			const dyAmb = (y - ambientY) * invAmbientH;

			for (let column = 0; column < columns; column += 1) {
				const x = column * cellWidth + cellWidth / 2;
				const normX = x / width;
				const dxAmb = (x - ambientX) * invAmbientW;
				const ambient = Math.max(0, 1 - Math.hypot(dxAmb, dyAmb));

				cellX[idx] = x;
				cellY[idx] = y;
				cellVerticalFade[idx] = verticalFade;
				cellStaticVal[idx] = letterGlitch
					? 0.12 + verticalFade * 0.1 + ambient * 0.12
					: verticalFade * ambient * 0.48;
				cellWaveBase[idx] = normX * 11 + row * 0.16;
				cellNoiseBase[idx] = column * 12.9898 + row * 78.233;
				cellColorIdx[idx] = Math.min(
					maxColorIdx,
					Math.floor((normX * 0.65 + normY * 0.35) * colors.length),
				);
				idx += 1;
			}
		}
	}

	function draw(time = 0) {
		if (!width || !height || !colors.length || !atlas) return;

		context.clearRect(0, 0, width, height);

		const count = cellX.length;
		const phase = prefersReducedMotion ? 0 : time * 0.00035;
		const pointerRadius = Math.min(250, width * 0.32);
		const scrambleFrame = Math.floor(time / (letterGlitch ? 110 : 90));
		const clickAge = time - click.time;
		const clickProgress =
			letterGlitch && clickAge >= 0 && clickAge < 560
				? 1 - clickAge / 560
				: 0;
		const clickRadius = clickProgress > 0 ? Math.max(width * 0.42, 180) : 0;
		const tearTimeFloor = clickProgress > 0 ? Math.floor(time / 38) : 0;
		const tearBandHeight = height * 0.44;
		const glyphLen = glyphSet.length;
		const halfSlotW = slotW * 0.5;
		const halfSlotH = slotH * 0.5;
		const srcW = slotW * pixelRatio;
		const srcH = slotH * pixelRatio;

		let lastAlpha = -1;

		for (let i = 0; i < count; i += 1) {
			const x = cellX[i];
			const y = cellY[i];

			let cursorGlow = 0;
			if (pointer.active) {
				const dx = x - pointer.x;
				const dy = y - pointer.y;
				if (Math.abs(dx) < pointerRadius && Math.abs(dy) < pointerRadius) {
					const dist = Math.hypot(dx, dy);
					if (dist < pointerRadius) {
						cursorGlow = 1 - dist / pointerRadius;
					}
				}
			}

			const wave = 0.5 + 0.5 * Math.sin(cellWaveBase[i] - phase);

			let clickGlow = 0;
			let tearBand = 0;
			if (clickProgress > 0) {
				const cdx = x - click.x;
				const cdy = y - click.y;
				if (Math.abs(cdx) < clickRadius && Math.abs(cdy) < clickRadius) {
					const cDist = Math.hypot(cdx, cdy);
					if (cDist < clickRadius) {
						clickGlow = clickProgress * (1 - cDist / clickRadius);
					}
				}
				const absTearDy = Math.abs(cdy);
				if (absTearDy < tearBandHeight) {
					tearBand = clickProgress * (1 - absTearDy / tearBandHeight);
				}
			}

			const intensity = letterGlitch
				? Math.min(
						1,
						cellStaticVal[i] +
							wave * 0.06 +
							cursorGlow * 0.45 +
							clickGlow * 0.45,
					)
				: Math.min(
						1,
						cellStaticVal[i] +
							cellVerticalFade[i] * wave * 0.18 +
							cursorGlow * 0.78,
					);

			if (intensity < 0.08) continue;

			const frameTerm = tearBand > 0.1 ? tearTimeFloor : scrambleFrame;
			const noise =
				Math.abs(Math.sin(cellNoiseBase[i] + frameTerm * 37.719) * 43758.5453) %
				1;

			const glyphIndex = letterGlitch
				? Math.floor(noise * glyphLen)
				: cursorGlow > 0.12 && noise < cursorGlow * 0.72
					? Math.floor(noise * glyphLen)
					: Math.floor(Math.pow(intensity, 0.65) * (glyphLen - 1));

			const clampedGlyph = Math.min(glyphIndex, glyphLen - 1);
			if (!letterGlitch && clampedGlyph === 0) continue;

			const rawAlpha = letterGlitch
				? Math.min(0.52, 0.1 + intensity * 0.3) * (0.78 + noise * 0.22)
				: Math.min(0.8, 0.08 + intensity * 0.62);

			// Quantize alpha to avoid frequent state changes while preserving smooth falloff
			const qAlpha = Math.round(rawAlpha * 24) / 24;
			if (qAlpha <= 0) continue;
			if (qAlpha !== lastAlpha) {
				context.globalAlpha = qAlpha;
				lastAlpha = qAlpha;
			}

			const tearOffset =
				tearBand > 0
					? Math.sin((y / cellHeight) * 2 + time * 0.05) * tearBand * 12
					: 0;

			context.drawImage(
				atlas,
				clampedGlyph * srcW,
				cellColorIdx[i] * srcH,
				srcW,
				srcH,
				x + tearOffset - halfSlotW,
				y - halfSlotH,
				slotW,
				slotH,
			);
		}
		context.globalAlpha = 1;
	}

	function updateBounds() {
		const rect = section.getBoundingClientRect();
		cachedLeft = rect.left;
		cachedDocTop = rect.top + window.scrollY;
		return rect;
	}

	function resize() {
		const rect = updateBounds();
		pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
		width = rect.width;
		height = rect.height;
		canvas.width = Math.round(width * pixelRatio);
		canvas.height = Math.round(height * pixelRatio);
		context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
		rebuildGrid();
		rebuildAtlas();
		draw(performance.now());
	}

	function syncLoop() {
		const shouldAnimate =
			!prefersReducedMotion && isInViewport && !document.hidden;
		if (shouldAnimate && !frame) {
			frame = window.requestAnimationFrame(animate);
		} else if (!shouldAnimate && frame) {
			window.cancelAnimationFrame(frame);
			frame = 0;
		}
	}

	function animate(time) {
		frame = 0;
		if (prefersReducedMotion || !isInViewport || document.hidden) return;
		if (time - lastFrame >= 42) {
			draw(time);
			lastFrame = time;
		}
		frame = window.requestAnimationFrame(animate);
	}

	refreshColors();

	const resizeObserver = new ResizeObserver(resize);
	resizeObserver.observe(section);

	const themeObserver = new MutationObserver(() => {
		refreshColors();
		rebuildAtlas();
		draw(performance.now());
	});
	themeObserver.observe(document.documentElement, {
		attributes: true,
		attributeFilter: ["data-theme"],
	});

	if (document.fonts && document.fonts.ready) {
		document.fonts.ready.then(() => {
			rebuildAtlas();
			draw(performance.now());
		});
	}

	if (!prefersReducedMotion) {
		const visibilityObserver = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					isInViewport = entry.isIntersecting;
				}
				if (isInViewport) {
					draw(performance.now());
				}
				syncLoop();
			},
			{ rootMargin: "120px 0px" },
		);
		visibilityObserver.observe(section);

		document.addEventListener("visibilitychange", syncLoop);

		section.addEventListener(
			"pointerenter",
			() => {
				updateBounds();
			},
			{ passive: true },
		);

		section.addEventListener(
			"pointermove",
			(event) => {
				if (event.pointerType === "touch") return;
				pointer.x = event.clientX - cachedLeft;
				pointer.y = event.clientY - (cachedDocTop - window.scrollY);
				pointer.active = true;
			},
			{ passive: true },
		);

		section.addEventListener("pointerleave", () => {
			pointer.active = false;
		});

		if (letterGlitch) {
			section.addEventListener(
				"pointerdown",
				(event) => {
					if (event.pointerType !== "touch" && event.button !== 0) return;
					updateBounds();
					click.x = event.clientX - cachedLeft;
					click.y = event.clientY - (cachedDocTop - window.scrollY);
					click.time = performance.now();
				},
				{ passive: true },
			);
		}

		syncLoop();
	}
}

function initApp() {
	const prefersReducedMotion = window.matchMedia(
		"(prefers-reduced-motion: reduce)",
	).matches;

	initHeroAscii(prefersReducedMotion);

	// =========================================================================
	// 0. SMOOTH SCROLLING (Lenis with framerate-independent lerp & native VSync RAF)
	// =========================================================================
	let lenis = null;

	if (!prefersReducedMotion) {
		lenis = new Lenis({
			lerp: 0.1,
			smoothWheel: true,
			wheelMultiplier: 1,
			syncTouch: false,
			orientation: "vertical",
			gestureOrientation: "vertical",
			overscroll: true,
			autoRaf: true,
			stopInertiaOnNavigate: true,
			respectReducedMotion: true,
		});
	}

	// Smooth scroll for all hash anchor links (#top, in-page IDs)
	document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
		anchor.addEventListener("click", (e) => {
			const targetId = anchor.getAttribute("href");
			if (!targetId || targetId === "#") return;

			let targetEl = null;
			if (targetId === "#top") {
				targetEl = 0;
			} else {
				try {
					targetEl = document.querySelector(targetId);
				} catch {
					targetEl = null;
				}
			}
			if (targetEl === null) return;

			e.preventDefault();
			if (lenis) {
				lenis.scrollTo(targetEl, {
					offset: 0,
					duration: 0.85,
					easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
				});
			} else if (targetEl === 0) {
				window.scrollTo({ top: 0, behavior: "auto" });
			} else {
				targetEl.scrollIntoView({ behavior: "auto" });
			}
		});
	});

	// Pause off-screen marquee animations to save compositor work
	const marquees = document.querySelectorAll(".animate-infinite-scroll");
	if (marquees.length > 0 && "IntersectionObserver" in window) {
		const marqueeObserver = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					entry.target.classList.toggle("is-offscreen", !entry.isIntersecting);
				}
			},
			{ rootMargin: "100px 0px" },
		);
		marquees.forEach((marquee) => marqueeObserver.observe(marquee));
	}

	// Pause Lenis while quick-contact dialog is open
	const contactModal = document.getElementById("contact_modal");
	const contactModalTrigger = document.getElementById("contact-modal-trigger");
	if (contactModal) {
		contactModalTrigger?.addEventListener("click", () => {
			lenis?.stop();
			contactModal.showModal();
		});
		contactModal.addEventListener("close", () => {
			lenis?.start();
		});
	}

	// =========================================================================
	// 1. THEME SWITCHER WITH GSAP & RADIAL VIEW TRANSITIONS
	// =========================================================================
	const themeToggle = document.getElementById("theme-toggle");
	const sunIcon = document.getElementById("theme-icon-sun");
	const moonIcon = document.getElementById("theme-icon-moon");
	const mobileMenuThemeToggle = document.getElementById(
		"mobile-menu-theme-toggle",
	);
	const mobileMenuThemeIcon = document.getElementById("mobile-menu-theme-icon");
	const mobileMenuThemeLabel = document.getElementById(
		"mobile-menu-theme-label",
	);

	function syncThemeIcons(theme) {
		const nextTheme = theme === "dark" ? "light" : "dark";
		mobileMenuThemeIcon?.classList.toggle("ph-sun", nextTheme === "light");
		mobileMenuThemeIcon?.classList.toggle("ph-moon", nextTheme === "dark");
		if (mobileMenuThemeLabel) {
			mobileMenuThemeLabel.textContent =
				nextTheme.charAt(0).toUpperCase() + nextTheme.slice(1);
		}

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

	const initialTheme =
		document.documentElement.getAttribute("data-theme") || "light";
	syncThemeIcons(initialTheme);
	mobileMenuThemeToggle?.addEventListener("click", () => themeToggle?.click());

	themeToggle?.addEventListener("click", async () => {
		const currentTheme =
			document.documentElement.getAttribute("data-theme") || "light";
		const nextTheme = currentTheme === "dark" ? "light" : "dark";

		const reduceMotion = window.matchMedia(
			"(prefers-reduced-motion: reduce)",
		).matches;

		if (!reduceMotion) {
			gsap.to(themeToggle, {
				scale: 0.78,
				duration: 0.1,
				ease: "power2.inOut",
				yoyo: true,
				repeat: 1,
			});
			await new Promise((resolve) => setTimeout(resolve, 180));
		}

		if (!document.startViewTransition || reduceMotion) {
			updateThemeUI(nextTheme);
			return;
		}

		const rect = themeToggle.getBoundingClientRect();
		const x = rect.left + rect.width / 2;
		const y = rect.top + rect.height / 2;
		const endRadius = Math.hypot(
			Math.max(x, window.innerWidth - x),
			Math.max(y, window.innerHeight - y),
		);

		const transition = document.startViewTransition(() => {
			updateThemeUI(nextTheme);
		});

		try {
			await transition.ready;

			document.documentElement.animate(
				[
					{ clipPath: `circle(0px at ${x}px ${y}px)` },
					{ clipPath: `circle(${endRadius}px at ${x}px ${y}px)` },
				],
				{
					duration: 750,
					easing: "cubic-bezier(0.16, 1, 0.3, 1)",
					pseudoElement: "::view-transition-new(root)",
				},
			);

			const activeIcon = nextTheme === "dark" ? sunIcon : moonIcon;
			if (activeIcon) {
				gsap.fromTo(
					activeIcon,
					{ rotate: -120, scale: 0.4, opacity: 0 },
					{
						rotate: 0,
						scale: 1,
						opacity: 1,
						duration: 0.5,
						ease: "back.out(2)",
						clearProps: "transform,opacity",
					},
				);
			}
		} catch (err) {
			console.warn("Theme transition error:", err);
		}
	});

	// =========================================================================
	// 2. FULL-SCREEN MOBILE MENU OVERLAY
	// =========================================================================
	const menuBtn = document.getElementById("mobile-menu-button");
	const mobileNav = document.getElementById("mobile-menu");
	const hamburgerIcon = document.getElementById("hamburger-icon");
	const closeIcon = document.getElementById("close-icon");
	const menuCloseButton = document.getElementById("mobile-menu-close");
	let isMenuOpen = false;

	function animateMenuIcon(isOpen) {
		if (!hamburgerIcon || !closeIcon) return;

		gsap.killTweensOf([hamburgerIcon, closeIcon]);
		hamburgerIcon.classList.toggle("hidden", isOpen);
		closeIcon.classList.toggle("hidden", !isOpen);

		const activeIcon = isOpen ? closeIcon : hamburgerIcon;
		if (prefersReducedMotion) {
			gsap.set(activeIcon, { clearProps: "all" });
			return;
		}

		gsap.fromTo(
			activeIcon,
			{ scale: 0.65, rotate: isOpen ? -90 : 90 },
			{
				scale: 1,
				rotate: 0,
				duration: 0.22,
				ease: "back.out(2)",
				clearProps: "transform",
			},
		);
	}

	function openMobileMenu() {
		isMenuOpen = true;
		menuBtn?.setAttribute("aria-expanded", "true");
		document.body.classList.add("mobile-menu-open");
		lenis?.stop();
		mobileNav.hidden = false;
		mobileNav.setAttribute("aria-hidden", "false");
		animateMenuIcon(true);

		const navLinks = mobileNav.querySelectorAll(".mobile-nav-link");
		gsap.killTweensOf([mobileNav, ...navLinks]);
		if (prefersReducedMotion) {
			gsap.set(mobileNav, { clearProps: "opacity,transform" });
			gsap.set(navLinks, { clearProps: "opacity,transform" });
		} else {
			gsap.fromTo(
				mobileNav,
				{ opacity: 0, y: 18 },
				{
					opacity: 1,
					y: 0,
					duration: 0.32,
					ease: "power2.out",
					clearProps: "opacity,transform",
				},
			);
			gsap.fromTo(
				navLinks,
				{ opacity: 0, y: 14 },
				{
					opacity: 1,
					y: 0,
					duration: 0.28,
					stagger: 0.045,
					ease: "power2.out",
					delay: 0.06,
					clearProps: "opacity,transform",
				},
			);
		}
		navLinks[0]?.focus({ preventScroll: true });
	}

	function closeMobileMenu(immediate = false, restoreFocus = false) {
		if (!isMenuOpen) return;
		isMenuOpen = false;
		menuBtn?.setAttribute("aria-expanded", "false");
		animateMenuIcon(false);

		const finishClose = () => {
			mobileNav.setAttribute("aria-hidden", "true");
			mobileNav.hidden = true;
			gsap.set(mobileNav, { clearProps: "opacity,transform" });
			gsap.set(mobileNav.querySelectorAll(".mobile-nav-link"), {
				clearProps: "opacity,transform",
			});
			document.body.classList.remove("mobile-menu-open");
			lenis?.start();
			if (restoreFocus) menuBtn?.focus();
		};

		const navLinks = mobileNav.querySelectorAll(".mobile-nav-link");
		gsap.killTweensOf([mobileNav, ...navLinks]);
		if (immediate || prefersReducedMotion) {
			finishClose();
			return;
		}

		gsap.to(navLinks, {
			opacity: 0,
			y: -8,
			duration: 0.14,
			stagger: 0.015,
			overwrite: true,
		});
		gsap.to(mobileNav, {
			opacity: 0,
			y: -14,
			duration: 0.24,
			ease: "power2.in",
			onComplete: finishClose,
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

		mobileNav.querySelectorAll(".mobile-nav-link").forEach((link) => {
			link.addEventListener("click", () => {
				closeMobileMenu();
			});
		});
		menuCloseButton?.addEventListener("click", () =>
			closeMobileMenu(false, true),
		);

		mobileNav.addEventListener("click", (event) => {
			if (event.target === mobileNav) closeMobileMenu();
		});

		mobileNav.addEventListener("keydown", (event) => {
			if (event.key !== "Tab") return;
			const focusableItems = Array.from(
				mobileNav.querySelectorAll('button:not([disabled]), a[href]'),
			);
			if (!focusableItems.length) return;
			const firstItem = focusableItems[0];
			const lastItem = focusableItems[focusableItems.length - 1];
			if (event.shiftKey && document.activeElement === firstItem) {
				event.preventDefault();
				lastItem.focus();
			} else if (!event.shiftKey && document.activeElement === lastItem) {
				event.preventDefault();
				firstItem.focus();
			}
		});

		document.addEventListener("keydown", (event) => {
			if (event.key === "Escape" && isMenuOpen) {
				closeMobileMenu(false, true);
			}
		});

		window.addEventListener("resize", () => {
			if (window.innerWidth >= 768 && isMenuOpen) {
				closeMobileMenu(true);
			}
		});
	}

	// =========================================================================
	// 3. BELOW-THE-FOLD CARD ENTRANCE (GSAP — zero above-fold flash)
	// =========================================================================
	const isInternalNav =
		document.documentElement.classList.contains("skip-preloader");

	if (!isInternalNav && !prefersReducedMotion) {
		const cards = Array.from(document.querySelectorAll(".motion-card"));
		const foldCutoff = window.innerHeight * 0.92;
		const deferredCards = cards.filter(
			(card) => card.getBoundingClientRect().top > foldCutoff,
		);

		if (deferredCards.length > 0) {
			gsap.set(deferredCards, { opacity: 0, y: 18 });

			const cardObserver = new IntersectionObserver(
				(entries) => {
					const entering = [];
					for (const entry of entries) {
						if (entry.isIntersecting) {
							entering.push(entry.target);
							cardObserver.unobserve(entry.target);
						}
					}
					if (entering.length > 0) {
						gsap.to(entering, {
							opacity: 1,
							y: 0,
							duration: 0.45,
							stagger: 0.06,
							ease: "power2.out",
							clearProps: "opacity,transform",
						});
					}
				},
				{ threshold: 0.05, rootMargin: "0px 0px -24px 0px" },
			);

			deferredCards.forEach((card) => cardObserver.observe(card));
		}
	}

	// =========================================================================
	// 4. INTERNAL PAGE CHANGE TRANSITIONS (Smooth fade without preloader reload)
	// =========================================================================
	document.addEventListener("click", (e) => {
		const link = e.target.closest("a");
		if (!link) return;

		const href = link.getAttribute("href");
		if (!href) return;

		if (
			href.startsWith("#") ||
			href.startsWith("http://") ||
			href.startsWith("https://") ||
			href.startsWith("mailto:") ||
			href.startsWith("tel:") ||
			link.target === "_blank" ||
			link.hasAttribute("download") ||
			e.ctrlKey ||
			e.metaKey ||
			e.shiftKey ||
			e.altKey
		) {
			return;
		}

		try {
			const targetUrl = new URL(link.href, window.location.origin);
			if (targetUrl.origin !== window.location.origin) return;
			if (
				targetUrl.pathname === window.location.pathname &&
				targetUrl.search === window.location.search
			) {
				return;
			}

			sessionStorage.setItem("internal-nav", "true");

			if (!prefersReducedMotion) {
				e.preventDefault();

				const main = document.querySelector("main");
				if (main) {
					gsap.to(main, {
						opacity: 0,
						duration: 0.14,
						ease: "power1.in",
						onComplete: () => {
							window.location.href = targetUrl.href;
						},
					});
				} else {
					window.location.href = targetUrl.href;
				}
			}
		} catch {
			// Let standard navigation occur on invalid URLs
		}
	});

	window.addEventListener("pageshow", (event) => {
		if (event.persisted) {
			const preloader = document.getElementById("page-preloader");
			if (preloader) preloader.remove();
			gsap.set("main", { opacity: 1, y: 0, clearProps: "all" });
			gsap.set(".motion-hero, .motion-card", {
				opacity: 1,
				y: 0,
				clearProps: "all",
			});
			document.documentElement.classList.remove("skip-preloader");
			lenis?.resize();
		}
	});

	// =========================================================================
	// 7. 1-CLICK CLIPBOARD COPY (FOR BUILD-TIME CODE CARDS)
	// =========================================================================
	document.addEventListener("click", async (e) => {
		const copyBtn = e.target.closest(".code-copy-floating-btn");
		if (!copyBtn) return;
		const wrapper =
			copyBtn.closest(".code-block-wrapper") || copyBtn.parentElement;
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

// =========================================================================
// 8. GSAP COLUMN REVEAL (OUTSIDE ENTRY ONLY) & INTERNAL TRANSITIONS
// =========================================================================
let isSiteRevealed = false;

function revealSite(isFromOutside = true) {
	if (isSiteRevealed) return;
	isSiteRevealed = true;

	const preloader = document.getElementById("page-preloader");

	if (
		!isFromOutside ||
		document.documentElement.classList.contains("skip-preloader")
	) {
		if (preloader) {
			preloader.style.display = "none";
			preloader.remove();
		}
		gsap.set(".motion-hero", { opacity: 1, y: 0, clearProps: "all" });
		const main = document.querySelector("main");
		if (main) {
			gsap.fromTo(
				main,
				{ opacity: 0 },
				{
					opacity: 1,
					duration: 0.22,
					ease: "power2.out",
					clearProps: "all",
					onComplete: () => {
						document.documentElement.classList.remove("skip-preloader");
					},
				},
			);
		}
		return;
	}

	if (!preloader) {
		gsap.fromTo(
			".motion-hero",
			{ opacity: 0, y: 20 },
			{
				opacity: 1,
				y: 0,
				duration: 0.6,
				stagger: 0.08,
				clearProps: "opacity,transform",
			},
		);
		return;
	}

	const prefersReducedMotion = window.matchMedia(
		"(prefers-reduced-motion: reduce)",
	).matches;
	if (prefersReducedMotion) {
		preloader.style.display = "none";
		preloader.remove();
		gsap.set(".motion-hero", { opacity: 1, y: 0, clearProps: "all" });
		return;
	}

	preloader.style.pointerEvents = "none";

	const tl = gsap.timeline({
		onComplete: () => {
			preloader.style.display = "none";
			preloader.remove();
		},
	});

	const isMobile = window.innerWidth < 640;
	const loaderContent = document.getElementById("loader-content");

	if (loaderContent) {
		tl.to(loaderContent, {
			opacity: 0,
			y: -24,
			duration: 0.32,
			ease: "power2.in",
		});
	}

	const columns = Array.from(
		preloader.querySelectorAll(".loader-column"),
	).filter((col) => window.getComputedStyle(col).display !== "none");

	if (columns.length > 0) {
		tl.to(
			columns,
			{
				yPercent: -100,
				duration: isMobile ? 0.7 : 0.8,
				stagger: {
					each: isMobile ? 0.09 : 0.06,
					from: "start",
				},
				ease: "power4.inOut",
			},
			"-=0.1",
		);
	}

	const main = document.querySelector("main");
	if (main) {
		tl.fromTo(
			main,
			{ opacity: 0, y: 16 },
			{
				opacity: 1,
				y: 0,
				duration: 0.5,
				ease: "power2.out",
				clearProps: "opacity,transform",
			},
			"-=0.45",
		);
	}

	const heroElements = document.querySelectorAll(".motion-hero");
	if (heroElements.length > 0) {
		tl.fromTo(
			heroElements,
			{ opacity: 0, y: 20 },
			{
				opacity: 1,
				y: 0,
				duration: 0.65,
				stagger: 0.08,
				ease: "power2.out",
				clearProps: "opacity,transform",
			},
			"-=0.4",
		);
	}
}

async function bootstrap() {
	const isInternal =
		document.documentElement.classList.contains("skip-preloader");
	const isFromOutside = !isInternal;

	if (document.readyState === "loading") {
		await new Promise((resolve) =>
			document.addEventListener("DOMContentLoaded", resolve, { once: true }),
		);
	}

	if (isFromOutside) {
		try {
			if (document.fonts && document.fonts.ready) {
				await Promise.race([
					document.fonts.ready,
					new Promise((resolve) => setTimeout(resolve, 650)),
				]);
			}
		} catch (err) {
			console.warn("Font readiness check bypassed:", err);
		}
	}

	initApp();
	revealSite(isFromOutside);
}

setTimeout(() => revealSite(false), 1200);

bootstrap();
