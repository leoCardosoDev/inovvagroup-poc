(() => {
  "use strict";

  const FRAME_COUNT = 604;
  const FRAME_PATH = (index) => `assets/video/frames/frame-${String(index + 1).padStart(6, "0")}.webp`;
  const hero = document.querySelector(".hero");
  const canvas = document.querySelector("#scroll-sequence-canvas");
  const narrative = document.querySelector(".hero__narrative");
  const narrativeCards = narrative?.querySelectorAll(".hero__narrative-card");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobileStaticFallback = window.matchMedia("(max-width: 600px)").matches;

  if (!hero || !canvas || !narrative || !narrativeCards || !window.gsap || !window.ScrollTrigger) return;

  const { gsap, ScrollTrigger } = window;
  const context = canvas.getContext("2d", { alpha: false });
  const frames = new Array(FRAME_COUNT);
  const queuedFrames = new Set();
  const frameQueue = [];
  const MAX_CONCURRENT_LOADS = 6;
  const NEARBY_FRAME_COUNT = 18;
  const NARRATIVE_CARD_COUNT = narrativeCards.length;
  let activeLoads = 0;
  let currentFrame = 0;
  let lastRenderedFrame = -1;
  let lastNarrativeState = -1;
  let scrollPlayback;
  let parallaxPlayback;
  let resizeObserver;

  gsap.registerPlugin(ScrollTrigger);

  const revealElements = hero.querySelectorAll("[data-reveal]");
  gsap.set(revealElements, { autoAlpha: 0, y: 22 });

  const intro = gsap.timeline({ defaults: { ease: "power2.out" } });
  intro
    .to(".hero__eyebrow", { autoAlpha: 1, y: 0, duration: 0.7 })
    .to(".hero__title-line", { autoAlpha: 1, y: 0, duration: 0.85, stagger: 0.1 }, "-=0.28")
    .to([".hero__description", ".hero__actions", ".hero__signals"], { autoAlpha: 1, y: 0, duration: 0.65, stagger: 0.1 }, "-=0.35")
    .from(".hero__sequence-shell", { autoAlpha: 0, x: 38, scale: 0.97, duration: 1.05 }, 0.12)
    .from([".hero__narrative", ".hero__caption"], { autoAlpha: 0, y: 16, duration: 0.65, stagger: 0.12 }, "-=0.5");

  const clampFrame = (index) => Math.min(FRAME_COUNT - 1, Math.max(0, Math.round(index)));

  const drawCover = (image) => {
    const { width, height } = canvas.getBoundingClientRect();
    const imageWidth = image.naturalWidth || image.width;
    const imageHeight = image.naturalHeight || image.height;
    const scale = Math.max(width / imageWidth, height / imageHeight);
    const drawWidth = imageWidth * scale;
    const drawHeight = imageHeight * scale;
    const offsetX = (width - drawWidth) / 2;
    const offsetY = (height - drawHeight) / 2;

    context.clearRect(0, 0, width, height);
    context.drawImage(image, offsetX, offsetY, drawWidth, drawHeight);
  };

  const renderFrame = (index, force = false) => {
    const frameIndex = clampFrame(index);
    const image = frames[frameIndex];

    currentFrame = frameIndex;
    if (!image) {
      queueFrame(frameIndex, true);
      return;
    }
    if (!force && frameIndex === lastRenderedFrame) return;

    drawCover(image);
    lastRenderedFrame = frameIndex;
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
      if (frames[frameIndex]) continue;

      activeLoads += 1;
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        frames[frameIndex] = image;
        activeLoads -= 1;
        if (frameIndex === currentFrame) renderFrame(frameIndex, true);
        pumpFrameQueue();
      };
      image.onerror = () => {
        activeLoads -= 1;
        queuedFrames.delete(frameIndex);
        pumpFrameQueue();
      };
      image.src = FRAME_PATH(frameIndex);
    }
  };

  const queueFrame = (index, priority = false) => {
    const frameIndex = clampFrame(index);
    if (frames[frameIndex] || queuedFrames.has(frameIndex)) return;

    queuedFrames.add(frameIndex);
    priority ? frameQueue.unshift(frameIndex) : frameQueue.push(frameIndex);
    pumpFrameQueue();
  };

  const preloadNearbyFrames = (index) => {
    for (let offset = NEARBY_FRAME_COUNT; offset >= 1; offset -= 1) {
      queueFrame(index - offset, true);
      queueFrame(index + offset, true);
    }
    queueFrame(index, true);
  };

  const resizeCanvas = () => {
    const { width, height } = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.max(1, Math.round(width * dpr));
    const pixelHeight = Math.max(1, Math.round(height * dpr));

    if (canvas.width === pixelWidth && canvas.height === pixelHeight) return;

    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    lastRenderedFrame = -1;
    renderFrame(currentFrame, true);
  };

  resizeCanvas();
  queueFrame(0, true);
  if (!mobileStaticFallback) preloadNearbyFrames(0);
  updateNarrative(0);

  if (!reducedMotion) {
    const sequence = { frame: 0, progress: 0 };
    scrollPlayback = gsap.to(sequence, {
      frame: mobileStaticFallback ? 0 : FRAME_COUNT - 1,
      progress: 1,
      ease: "none",
      scrollTrigger: {
        trigger: hero,
        start: "top top",
        end: "+=165%",
        pin: true,
        pinSpacing: true,
        scrub: 0.6,
        anticipatePin: 1,
      },
      onUpdate: () => {
        updateNarrative(sequence.progress);
        if (!mobileStaticFallback) {
          const frameIndex = clampFrame(sequence.frame);
          renderFrame(frameIndex);
          preloadNearbyFrames(frameIndex);
        }
      },
    });

    parallaxPlayback = gsap.to("[data-parallax]", {
      yPercent: -4,
      ease: "none",
      scrollTrigger: {
        trigger: hero,
        start: "top bottom",
        end: "bottom top",
        scrub: 0.8,
      },
    });
  }

  if ("ResizeObserver" in window) {
    resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(canvas);
  } else {
    window.addEventListener("resize", resizeCanvas, { passive: true });
  }

  window.addEventListener("pagehide", () => {
    resizeObserver?.disconnect();
    scrollPlayback?.scrollTrigger?.kill();
    scrollPlayback?.kill();
    parallaxPlayback?.scrollTrigger?.kill();
    parallaxPlayback?.kill();
  }, { once: true });
})();

// Section Maicon: entrada discreta sem depender de animação para a leitura.
(() => {
  "use strict";

  const section = document.querySelector(".maicon");
  if (!section) return;

  document.body.classList.remove("no-js");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const reveal = () => section.classList.add("maicon--visible");

  if (reducedMotion || !("IntersectionObserver" in window)) {
    reveal();
    return;
  }

  const observer = new IntersectionObserver((entries, currentObserver) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    reveal();
    currentObserver.disconnect();
  }, { threshold: 0.14 });

  observer.observe(section);
})();

// Section Inovva Group: reveal de entrada independente para a leitura sem JavaScript.
(() => {
  "use strict";

  const section = document.querySelector(".grupo");
  if (!section) return;

  document.body.classList.remove("no-js");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const reveal = () => section.classList.add("grupo--visible");

  if (reducedMotion || !("IntersectionObserver" in window)) {
    reveal();
    return;
  }

  const observer = new IntersectionObserver((entries, currentObserver) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    reveal();
    currentObserver.disconnect();
  }, { threshold: 0.14 });

  observer.observe(section);
})();

// Section Ecossistema: renderiza apenas relações institucionais explicitamente validadas.
(() => {
  "use strict";

  const section = document.querySelector("#ecossistema");
  const entityList = section?.querySelector("[data-ecosystem-entities]");
  const relation = section?.querySelector("[data-ecosystem-relation]");
  if (!section || !entityList || !relation) return;

  const ecosystemData = window.INOVVA_ECOSYSTEM_DATA || {
    institution: {
      name: "Inovva Group",
      classification: "Marca institucional",
    },
    relationshipText: "Relação documentada: Inovva Group é a marca institucional. Inovva Consulting é a unidade/aplicação comercial.",
    entities: [
      {
        id: "inovva-consulting",
        name: "Inovva Consulting",
        classification: "Unidade/aplicação comercial",
        description: "Consultoria executiva para empresas que buscam capital, reposicionamento e valorização.",
        status: "validated",
      },
    ],
  };

  // A estrutura pode ser atualizada antes do carregamento do script sem reescrever o layout.
  window.INOVVA_ECOSYSTEM_DATA = ecosystemData;

  const hasText = (value) => typeof value === "string" && value.trim().length > 0;
  const isValidEntity = (entity) => (
    entity?.status === "validated"
    && hasText(entity.id)
    && hasText(entity.name)
    && hasText(entity.classification)
    && hasText(entity.description)
  );
  const hasValidInstitution = hasText(ecosystemData?.institution?.name)
    && hasText(ecosystemData?.institution?.classification)
    && hasText(ecosystemData?.relationshipText);
  const sourceEntities = Array.isArray(ecosystemData?.entities) ? ecosystemData.entities : [];
  const validatedEntities = sourceEntities.filter(isValidEntity);
  const hasIncompleteEntity = sourceEntities.some((entity) => !isValidEntity(entity));
  const hasUniqueEntityIds = new Set(validatedEntities.map((entity) => entity.id)).size === validatedEntities.length;

  // Um conjunto parcial também não é publicado: a seção e seus links somem por inteiro.
  if (!hasValidInstitution || validatedEntities.length === 0 || hasIncompleteEntity || !hasUniqueEntityIds) {
    section.hidden = true;
    document.querySelectorAll('a[href="#ecossistema"]').forEach((link) => { link.hidden = true; });
    return;
  }

  const fragment = document.createDocumentFragment();
  validatedEntities.forEach((entity) => {
    const item = document.createElement("li");
    item.className = "ecossistema__entity";
    item.dataset.entityId = entity.id;

    const classification = document.createElement("span");
    classification.className = "ecossistema__entity-kind font-geist-mono";
    classification.textContent = entity.classification;

    const name = document.createElement("strong");
    name.className = "font-manrope";
    name.textContent = entity.name;

    const description = document.createElement("p");
    description.textContent = entity.description;

    item.append(classification, name, description);
    fragment.append(item);
  });

  entityList.replaceChildren(fragment);
  relation.textContent = ecosystemData.relationshipText;
  section.dataset.entityCount = String(validatedEntities.length);
  document.body.classList.remove("no-js");

  const reveal = () => section.classList.add("ecossistema--visible");
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
    reveal();
    return;
  }

  const observer = new IntersectionObserver((entries, currentObserver) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    reveal();
    currentObserver.disconnect();
  }, { threshold: 0.14 });

  observer.observe(section);
})();

// Section Método: destaca uma etapa por vez com base no scroll, sem alterar a ordem semântica.
(() => {
  "use strict";

  const section = document.querySelector("#metodo");
  const steps = section?.querySelectorAll("[data-method-step]");
  const progressSensors = section?.querySelectorAll(".metodo__progress-sensor");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!section || !steps?.length || !progressSensors?.length || reducedMotion || !("IntersectionObserver" in window)) return;

  const setActiveStep = (activeStep) => {
    steps.forEach((step, index) => {
      const isActive = step === activeStep;
      step.dataset.active = String(isActive);
      if (isActive) step.setAttribute("aria-current", "step");
      else step.removeAttribute("aria-current");
      if (isActive) section.dataset.activeStep = String(index + 1);
    });
  };

  const observer = new IntersectionObserver(() => {
    const viewportCenter = window.innerHeight / 2;
    const completedTransitions = [...progressSensors]
      .filter((sensor) => sensor.getBoundingClientRect().top <= viewportCenter)
      .length;
    setActiveStep(steps[Math.min(completedTransitions, steps.length - 1)]);
  }, { rootMargin: "-38% 0px -38% 0px", threshold: 0 });

  section.classList.add("metodo--ready");
  setActiveStep(steps[0]);
  progressSensors.forEach((sensor) => observer.observe(sensor));

  window.addEventListener("pagehide", () => observer.disconnect(), { once: true });
})();

// Relacionamento: só promove destinos externos explicitamente validados.
(() => {
  "use strict";

  const section = document.querySelector("#contato");
  const action = section?.querySelector("[data-contact-action]");
  const status = section?.querySelector("[data-contact-status]");
  const channelsList = section?.querySelector("[data-contact-channels]");
  if (!section || !action || !status || !channelsList) return;

  const contactData = window.INOVVA_CONTACT_DATA || { status: "unconfigured", channels: [] };
  const hasText = (value) => typeof value === "string" && value.trim().length > 0;
  const isSafeInstagramUrl = (value) => {
    if (!hasText(value)) return false;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && (url.hostname === "instagram.com" || url.hostname === "www.instagram.com");
    } catch {
      return false;
    }
  };
  const isValidChannel = (channel) => (
    channel?.status === "validated"
    && hasText(channel?.id)
    && hasText(channel?.label)
    && hasText(channel?.description)
    && isSafeInstagramUrl(channel?.url)
  );
  const channels = Array.isArray(contactData?.channels) ? contactData.channels.filter(isValidChannel) : [];
  const hasUniqueChannels = new Set(channels.map((channel) => channel.id)).size === channels.length;
  const hasPrimaryDestination = (
    contactData?.status === "validated"
    && isSafeInstagramUrl(contactData?.destination)
    && hasText(contactData?.destinationLabel)
  );

  if (!hasPrimaryDestination || !channels.length || !hasUniqueChannels) return;

  action.href = contactData.destination;
  action.target = contactData.newContext ? "_blank" : "_self";
  action.rel = contactData.newContext ? "noopener noreferrer" : "";
  action.setAttribute("aria-describedby", "contato-status");
  status.textContent = contactData.destinationLabel;
  status.dataset.configured = "true";

  const fragment = document.createDocumentFragment();
  channels.forEach((channel) => {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = channel.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.append(document.createTextNode(channel.label));

    const icon = document.createElement("span");
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "↗";
    const srLabel = document.createElement("span");
    srLabel.className = "sr-only";
    srLabel.textContent = ` — ${channel.description}; abre no Instagram em uma nova guia`;
    link.append(icon, srLabel);
    item.append(link);
    fragment.append(item);
  });
  channelsList.replaceChildren(fragment);
  window.INOVVA_CONTACT_DATA = contactData;

  document.body.classList.remove("no-js");
  const reveal = () => section.classList.add("contato--visible");
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
    reveal();
    return;
  }

  const observer = new IntersectionObserver((entries, currentObserver) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    reveal();
    currentObserver.disconnect();
  }, { threshold: 0.14 });
  observer.observe(section);
  window.addEventListener("pagehide", () => observer.disconnect(), { once: true });
})();

// Prova institucional: a seção não existe sem evidências com origem e aprovação identificáveis.
// Para publicar, defina window.INOVVA_PROOF_DATA antes deste arquivo. Nenhum dado é inferido aqui.
(() => {
  "use strict";

  const proofData = window.INOVVA_PROOF_DATA || { evidence: [] };
  const hasText = (value) => typeof value === "string" && value.trim().length > 0;
  const isApprovedSource = (source) => (
    source?.status === "approved"
    && hasText(source?.label)
    && hasText(source?.reference)
    && hasText(source?.context)
  );
  const isSafeWebp = (image) => (
    !image
    || (
      hasText(image?.src)
      && /^assets\/.+\.webp(?:[?#].*)?$/i.test(image.src)
      && hasText(image?.alt)
      && Number.isFinite(image?.width)
      && Number.isFinite(image?.height)
    )
  );
  const isValidFact = (fact) => hasText(fact?.label) && hasText(fact?.value) && hasText(fact?.description);
  const isValidEvidence = (item) => (
    item?.status === "approved"
    && hasText(item?.id)
    && hasText(item?.title)
    && hasText(item?.context)
    && isApprovedSource(item?.source)
    && isSafeWebp(item?.image)
    && ["case", "testimonial", "result"].includes(item?.type)
    && (item.type !== "testimonial" || (hasText(item?.quote) && hasText(item?.attribution)))
    && (item.type !== "result" || (Array.isArray(item?.facts) && item.facts.length > 0 && item.facts.every(isValidFact)))
  );

  const entries = Array.isArray(proofData?.evidence) ? proofData.evidence.filter(isValidEvidence) : [];
  const idsAreUnique = new Set(entries.map((entry) => entry.id)).size === entries.length;
  if (!entries.length || !idsAreUnique) return;

  const main = document.querySelector("main");
  if (!main) return;

  const createText = (tagName, className, value) => {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    element.textContent = value;
    return element;
  };

  const createSource = (source) => {
    const footer = document.createElement("footer");
    footer.className = "prova__source font-geist-mono";
    footer.append(createText("span", "prova__source-label", "Fonte"));

    const citation = document.createElement("cite");
    citation.textContent = source.label;
    footer.append(citation);

    if (hasText(source.date)) {
      const time = document.createElement("time");
      time.dateTime = source.date;
      time.textContent = source.date;
      footer.append(time);
    }

    footer.append(createText("span", "prova__source-reference", source.reference));
    footer.append(createText("span", "prova__source-context", source.context));
    return footer;
  };

  const createEvidence = (entry, index) => {
    const article = document.createElement("article");
    article.className = `prova__evidence ${index === 0 ? "prova__evidence--feature" : ""} ${entry.image ? "prova__evidence--with-image" : ""}`;
    article.dataset.proofType = entry.type;

    const marker = createText("p", "prova__marker font-geist-mono", `Evidência ${String(index + 1).padStart(2, "0")}`);
    const content = document.createElement("div");
    content.className = "prova__content";
    content.dataset.proofReveal = "";
    content.append(marker, createText("h3", "prova__evidence-title font-manrope", entry.title));
    content.append(createText("p", "prova__context", entry.context));

    if (entry.type === "testimonial") {
      const quote = document.createElement("blockquote");
      quote.className = "prova__quote";
      quote.append(createText("p", "", entry.quote));
      quote.append(createText("footer", "prova__attribution", entry.attribution));
      content.append(quote);
    }

    if (entry.type === "result") {
      const facts = document.createElement("dl");
      facts.className = "prova__facts";
      entry.facts.forEach((fact) => {
        const item = document.createElement("div");
        item.append(
          createText("dt", "prova__fact-label font-geist-mono", fact.label),
          createText("dd", "prova__fact-value", fact.value),
          createText("p", "prova__fact-description", fact.description),
        );
        facts.append(item);
      });
      content.append(facts);
    }

    content.append(createSource(entry.source));
    article.append(content);

    if (entry.image) {
      const figure = document.createElement("figure");
      figure.className = "prova__figure";
      figure.dataset.proofReveal = "";
      const image = document.createElement("img");
      image.src = entry.image.src;
      image.alt = entry.image.alt;
      image.width = entry.image.width;
      image.height = entry.image.height;
      image.loading = "lazy";
      image.decoding = "async";
      figure.append(image);
      if (hasText(entry.image.caption)) figure.append(createText("figcaption", "prova__caption", entry.image.caption));
      article.prepend(figure);
    }

    return article;
  };

  const section = document.createElement("section");
  section.className = "prova";
  section.id = "prova";
  section.dataset.navTheme = "light";
  section.setAttribute("aria-labelledby", "prova-title");

  const layout = document.createElement("div");
  layout.className = "prova__layout";
  const intro = document.createElement("header");
  intro.className = "prova__intro";
  const eyebrow = createText("p", "prova__eyebrow font-geist-mono", "05 / Evidência documentada");
  const title = createText("h2", "prova__title font-manrope", "Contexto antes de conclusão.");
  title.id = "prova-title";
  intro.append(
    eyebrow,
    title,
    createText("p", "prova__summary", "Cada registro publicado identifica sua origem, autorização e contexto."),
  );

  const evidenceList = document.createElement("div");
  evidenceList.className = "prova__evidence-list";
  entries.forEach((entry, index) => evidenceList.append(createEvidence(entry, index)));
  layout.append(intro, evidenceList);
  section.append(layout);
  main.insertBefore(section, document.querySelector("#contato"));
  window.INOVVA_PROOF_DATA = proofData;

  const reveal = () => section.classList.add("prova--visible");
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
    reveal();
    return;
  }

  const observer = new IntersectionObserver((entries, currentObserver) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    reveal();
    currentObserver.disconnect();
  }, { threshold: 0.14 });
  observer.observe(section);
  window.addEventListener("pagehide", () => observer.disconnect(), { once: true });
})();

// Navbar independente: não participa do Canvas, do preload ou do scrub da Hero.
(() => {
  "use strict";

  const header = document.querySelector(".site-header");
  const toggle = document.querySelector(".site-menu-toggle");
  const menu = document.querySelector(".site-menu");
  const panel = menu?.querySelector(".site-menu__panel");
  const closeControls = menu?.querySelectorAll("[data-menu-close]");
  const menuLinks = menu?.querySelectorAll("a[href^='#']");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let previouslyFocused;
  let themeObserver;
  let navScrollTrigger;

  if (!header || !toggle || !menu || !panel || !closeControls || !menuLinks) return;

  document.body.classList.remove("no-js");

  const isOpen = () => menu.dataset.open === "true";
  const focusableElements = () => [
    ...panel.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
  ].filter((element) => !element.hasAttribute("hidden"));

  const closeMenu = ({ restoreFocus = true } = {}) => {
    if (!isOpen()) return;
    menu.dataset.open = "false";
    menu.setAttribute("aria-hidden", "true");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Abrir menu de navegação");
    document.body.classList.remove("is-menu-open");
    if (restoreFocus) previouslyFocused?.focus();
  };

  const openMenu = () => {
    previouslyFocused = document.activeElement;
    menu.dataset.open = "true";
    menu.setAttribute("aria-hidden", "false");
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Fechar menu de navegação");
    document.body.classList.add("is-menu-open");
    window.requestAnimationFrame(() => focusableElements()[0]?.focus());
  };

  toggle.addEventListener("click", () => (isOpen() ? closeMenu() : openMenu()));
  closeControls.forEach((control) => control.addEventListener("click", () => closeMenu()));
  menuLinks.forEach((link) => link.addEventListener("click", () => closeMenu({ restoreFocus: false })));

  document.addEventListener("keydown", (event) => {
    if (!isOpen()) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu();
      return;
    }
    if (event.key !== "Tab") return;

    const elements = focusableElements();
    const first = elements[0];
    const last = elements[elements.length - 1];
    if (!first || !last) return;

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  // A classe é preparada para as sections futuras; sem uma section clara ativa,
  // a navegação permanece no estado escuro compatível com a Hero atual.
  const themedSections = document.querySelectorAll("[data-nav-theme]");
  if ("IntersectionObserver" in window && themedSections.length) {
    themeObserver = new IntersectionObserver((entries) => {
      const activeEntry = entries.find((entry) => entry.isIntersecting);
      if (activeEntry) header.dataset.theme = activeEntry.target.dataset.navTheme || "dark";
    }, { rootMargin: "-15% 0px -70% 0px", threshold: 0 });
    themedSections.forEach((section) => themeObserver.observe(section));
  }

  if (window.ScrollTrigger && document.querySelector(".hero")) {
    navScrollTrigger = window.ScrollTrigger.create({
      trigger: ".hero",
      start: "top top-=10",
      end: "+=165%",
      onEnter: () => { header.dataset.scrolled = "true"; },
      onLeaveBack: () => { delete header.dataset.scrolled; },
    });
  }

  // Mantém o fallback nativo de âncora quando o usuário prefere menos movimento.
  if (!reducedMotion) document.documentElement.style.scrollBehavior = "smooth";

  window.addEventListener("pagehide", () => {
    themeObserver?.disconnect();
    navScrollTrigger?.kill();
  }, { once: true });
})();
