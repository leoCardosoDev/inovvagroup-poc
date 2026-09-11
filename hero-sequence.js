(() => {
  "use strict";

  const FRAME_COUNT = 604;
  const FRAME_PATH = (index) => `assets/video/sequence/frame-${String(index + 1).padStart(6, "0")}.webp`;
  const hero = document.querySelector(".hero");
  const canvas = document.querySelector("#scroll-sequence-canvas");
  const narrative = document.querySelector(".hero__narrative");
  const narrativeCards = narrative?.querySelectorAll(".hero__narrative-card");
  const isMobile = window.matchMedia("(max-width: 980px), (pointer: coarse)").matches;

  if (!hero || !canvas || !narrative || !narrativeCards || !window.gsap || !window.ScrollTrigger) return;

  const { gsap, ScrollTrigger } = window;
  canvas.style.opacity = "0";
  const context = canvas.getContext("2d", { alpha: false, desynchronized: true });
  if (!context) return;
  const frames = new Array(FRAME_COUNT);
  const loadedOrder = new Set();
  const failedFrames = new Set();
  const MAX_CACHED_FRAMES = isMobile ? 10 : 16;
  const queuedFrames = new Set();
  const frameQueue = [];
  const MAX_CONCURRENT_LOADS = isMobile ? 3 : 5;
  const FRAME_STEP = isMobile ? 4 : 1;
  const NEARBY_FRAME_COUNT = isMobile ? 2 : 4;
  const NARRATIVE_CARD_COUNT = narrativeCards.length;
  let activeLoads = 0;
  let lastDrawnImage = null;
  let pendingImage = null;
  let paintRequest;
  let canvasDimensions;
  let currentFrame = 0;
  let lastRenderedFrame = -1;
  let lastNarrativeState = -1;
  let lastPreloadTarget = -1;
  const playbackMedia = window.gsap.matchMedia();
  let resizeObserver;

  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  const clampFrame = (index) => Math.min(FRAME_COUNT - 1, Math.max(0, Math.round(index)));
  const getPlaybackFrame = (index) => {
    const frameIndex = clampFrame(index);
    return isMobile ? clampFrame(Math.round(frameIndex / FRAME_STEP) * FRAME_STEP) : frameIndex;
  };

  const getNearestLoadedFrame = (targetIndex) => {
    if (frames[targetIndex]) return frames[targetIndex];
    const maxSearch = isMobile ? 40 : 25;
    for (let distance = 1; distance <= maxSearch; distance += 1) {
      const prev = targetIndex - distance;
      if (prev > 0 && frames[prev]) return frames[prev];
      const next = targetIndex + distance;
      if (next < FRAME_COUNT && frames[next]) return frames[next];
    }
    return lastDrawnImage || frames[0] || null;
  };

  const getCanvasDimensions = () => {
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || canvas.clientWidth || canvas.parentElement?.clientWidth || window.innerWidth;
    const height = rect.height || canvas.clientHeight || canvas.parentElement?.clientHeight || window.innerHeight;
    return { width, height };
  };

  const drawCover = (image) => {
    if (!image) return;
    const { width, height } = canvasDimensions || getCanvasDimensions();
    if (width <= 0 || height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    const pixelWidth = Math.max(1, Math.round(width * dpr));
    const pixelHeight = Math.max(1, Math.round(height * dpr));

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const imageWidth = image.naturalWidth || image.width;
    const imageHeight = image.naturalHeight || image.height;
    if (!imageWidth || !imageHeight) return;

    const scale = Math.max(width / imageWidth, height / imageHeight);
    const drawWidth = imageWidth * scale;
    const drawHeight = imageHeight * scale;
    const offsetX = (width - drawWidth) / 2;
    const offsetY = (height - drawHeight) / 2;

    context.drawImage(image, offsetX, offsetY, drawWidth, drawHeight);
    lastDrawnImage = image;
    canvas.style.opacity = "1";
  };

  const renderFrame = (index, force = false) => {
    const frameIndex = getPlaybackFrame(index);
    currentFrame = frameIndex;

    const exactImage = frames[frameIndex];
    const imageToDraw = exactImage || getNearestLoadedFrame(frameIndex);

    if (!imageToDraw) {
      queueFrame(frameIndex, true);
      return;
    }

    if (!force && frameIndex === lastRenderedFrame && exactImage) return;

    // Coalesce scroll and image completion updates into a single canvas paint.
    if (force || imageToDraw !== lastDrawnImage) {
      pendingImage = imageToDraw;
      if (!paintRequest) paintRequest = window.requestAnimationFrame(() => {
        paintRequest = undefined;
        drawCover(pendingImage);
      });
    }
    if (exactImage) {
      lastRenderedFrame = frameIndex;
    }

    if (!exactImage) {
      queueFrame(frameIndex, true);
    }
  };

  const updateNarrative = (progress) => {
    const state = Math.min(
      NARRATIVE_CARD_COUNT - 1,
      Math.floor(Math.max(0, Math.min(1, progress)) * NARRATIVE_CARD_COUNT),
    );
    if (state === lastNarrativeState) return;

    narrative.dataset.active = String(state);
    narrativeCards.forEach((card, index) => {
      if (index === state) card.setAttribute("aria-current", "step");
      else card.removeAttribute("aria-current");
    });
    lastNarrativeState = state;
  };

  const pumpFrameQueue = () => {
    while (activeLoads < MAX_CONCURRENT_LOADS && frameQueue.length) {
      const frameIndex = frameQueue.shift();
      if (frames[frameIndex]) {
        queuedFrames.delete(frameIndex);
        continue;
      }

      activeLoads += 1;
      const image = new Image();
      image.decoding = "async";
      image.fetchPriority = "low";
      image.onload = async () => {
        // Decode off the drawing path before making a frame eligible for paint.
        try { await image.decode(); } catch { image.onerror(); return; }
        frames[frameIndex] = image;
        loadedOrder.add(frameIndex);
        while (loadedOrder.size > MAX_CACHED_FRAMES) {
          const oldest = [...loadedOrder].find((index) => index !== 0 && index !== currentFrame);
          if (oldest === undefined) break;
          loadedOrder.delete(oldest);
          frames[oldest] = undefined;
        }
        activeLoads -= 1;
        queuedFrames.delete(frameIndex);

        if (frameIndex === currentFrame || Math.abs(frameIndex - currentFrame) <= (isMobile ? 4 : 2)) {
          renderFrame(currentFrame, true);
        }
        pumpFrameQueue();
        if (frameIndex === 0) warmup();
      };
      image.onerror = () => {
        failedFrames.add(frameIndex);
        activeLoads -= 1;
        queuedFrames.delete(frameIndex);
        pumpFrameQueue();
      };
      image.src = FRAME_PATH(frameIndex);
    }
  };

  const queueFrame = (index, priority = false) => {
    const frameIndex = getPlaybackFrame(index);
    if (frames[frameIndex] || queuedFrames.has(frameIndex) || failedFrames.has(frameIndex)) return;

    queuedFrames.add(frameIndex);
    if (priority) {
      frameQueue.unshift(frameIndex);
    } else {
      frameQueue.push(frameIndex);
    }
    pumpFrameQueue();
  };

  const preloadNearbyFrames = (index) => {
    const center = getPlaybackFrame(index);
    if (Math.abs(center - lastPreloadTarget) < (isMobile ? 3 : 2)) return;
    lastPreloadTarget = center;
    if (center === 0) return;

    // Discard stale pending work after a large scroll jump.
    for (let i = frameQueue.length - 1; i >= 0; i -= 1) {
      if (Math.abs(frameQueue[i] - center) > NEARBY_FRAME_COUNT * FRAME_STEP) {
        queuedFrames.delete(frameQueue[i]);
        frameQueue.splice(i, 1);
      }
    }
    queueFrame(center, true);
    for (let offset = 1; offset <= NEARBY_FRAME_COUNT; offset += 1) {
      queueFrame(center + (offset * FRAME_STEP), false);
      queueFrame(center - (offset * FRAME_STEP), false);
    }
  };

  const resizeCanvas = () => {
    canvasDimensions = getCanvasDimensions();
    const { width, height } = canvasDimensions;
    if (width <= 0 || height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    const pixelWidth = Math.max(1, Math.round(width * dpr));
    const pixelHeight = Math.max(1, Math.round(height * dpr));

    if (canvas.width === pixelWidth && canvas.height === pixelHeight) {
      renderFrame(currentFrame, true);
      return;
    }

    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderFrame(currentFrame, true);
  };

  // Reuse the HTML poster through the same deduplicated loading queue.
  queueFrame(0, true);
  // A small startup buffer covers the first scroll gesture without hiding content.
  // Sparse frames keep the transfer bounded; exact frames follow during playback.
  const warmup = () => {
    if (currentFrame !== 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (let index = 4; index <= 32; index += 4) queueFrame(index);
  };
  // Warmup starts after frame zero is decoded, independently of window.load.

  resizeCanvas();
  updateNarrative(0);

  // Pin only on wide screens with a precise pointer. Mobile keeps native flow,
  // including after rotation or a breakpoint change.
  playbackMedia.add({
    desktop: "(min-width: 981px) and (pointer: fine)",
    native: "(max-width: 980px), (pointer: coarse), (pointer: none)",
    reduced: "(prefers-reduced-motion: reduce)",
  }, ({ conditions }) => {
    if (conditions.reduced) {
      renderFrame(0, true);
      updateNarrative(0);
      return;
    }
    const shouldPin = conditions.desktop;
    const sequence = { frame: 0, progress: 0 };
    gsap.to(sequence, {
      frame: FRAME_COUNT - 1,
      progress: 1,
      ease: "none",
      scrollTrigger: {
        trigger: hero,
        start: "top top",
        end: shouldPin ? "+=165%" : "bottom top",
        pin: shouldPin,
        pinSpacing: shouldPin,
        scrub: shouldPin ? 0.55 : true,
        anticipatePin: shouldPin ? 1 : 0,
        onEnterBack: () => {
          resizeCanvas();
          const frameIndex = getPlaybackFrame(sequence.frame);
          renderFrame(frameIndex, true);
        },
        onLeaveBack: () => {
          resizeCanvas();
          renderFrame(0, true);
        },
        onRefresh: () => {
          resizeCanvas();
          const frameIndex = getPlaybackFrame(sequence.frame);
          renderFrame(frameIndex, true);
        },
      },
      onUpdate: () => {
        updateNarrative(sequence.progress);
        const frameIndex = getPlaybackFrame(sequence.frame);
        renderFrame(frameIndex);
        preloadNearbyFrames(frameIndex);
      },
    });

    if (shouldPin) gsap.to("[data-parallax]", {
      yPercent: -4,
      ease: "none",
      scrollTrigger: {
        trigger: hero,
        start: "top bottom",
        end: "bottom top",
        scrub: 0.8,
      },
    });
  });

  window.addEventListener("scroll", () => {
    if (window.scrollY <= 10 && currentFrame === 0) {
      renderFrame(0, true);
    }
  }, { passive: true });

  if ("ResizeObserver" in window) {
    resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(canvas);
  } else {
    window.addEventListener("resize", resizeCanvas, { passive: true });
  }

  const refreshScrollTrigger = () => ScrollTrigger.refresh();
  const handleOrientationChange = () => {
    window.setTimeout(() => {
      resizeCanvas();
      refreshScrollTrigger();
    }, 180);
  };

  document.fonts?.ready.then(refreshScrollTrigger);
  if (isMobile) window.addEventListener("orientationchange", handleOrientationChange, { passive: true });

  window.addEventListener("pagehide", (event) => {
    if (event.persisted) return;
    resizeObserver?.disconnect();
    if (paintRequest) window.cancelAnimationFrame(paintRequest);
    window.removeEventListener("inovva:assets-ready", refreshScrollTrigger);
    window.removeEventListener("orientationchange", handleOrientationChange);
    playbackMedia.revert();
  });
})();

