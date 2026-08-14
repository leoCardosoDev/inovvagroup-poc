(() => {
  "use strict";

  const preloader = document.querySelector(".site-preloader");
  if (!preloader) return;

  const waitForImage = (source) => new Promise((resolve) => {
    if (!source) {
      resolve();
      return;
    }

    const image = new Image();
    const finish = () => {
      image.onload = null;
      image.onerror = null;
      resolve();
    };

    image.decoding = "async";
    image.onload = () => {
      if (typeof image.decode !== "function") {
        finish();
        return;
      }

      image.decode().catch(() => undefined).finally(finish);
    };
    image.onerror = finish;
    image.src = source;

    if (image.complete) {
      if (image.naturalWidth) image.onload();
      else image.onerror();
    }
  });

  const finishLoading = () => {
    preloader.setAttribute("aria-hidden", "true");
    document.body.classList.remove("is-loading");
    window.setTimeout(() => preloader.remove(), 650);
  };

  const pageImagesReady = new Promise((resolve) => {
    window.requestAnimationFrame(() => {
      const sources = new Set([
        "assets/video/frames/frame-000001.webp",
        ...Array.from(document.images, (image) => image.currentSrc || image.src),
      ]);

      Promise.all(Array.from(sources, waitForImage)).then(resolve);
    });
  });

  const criticalAssets = [pageImagesReady, document.fonts?.ready || Promise.resolve()];

  Promise.race([
    Promise.all(criticalAssets),
    new Promise((resolve) => window.setTimeout(resolve, 10000)),
  ]).then(() => {
    finishLoading();
    window.requestAnimationFrame(() => window.dispatchEvent(new Event("inovva:assets-ready")));
  });
})();

(() => {
  "use strict";

  const FRAME_COUNT = 604;
  const FRAME_PATH = (index) => `assets/video/frames/frame-${String(index + 1).padStart(6, "0")}.webp`;
  const hero = document.querySelector(".hero");
  const canvas = document.querySelector("#scroll-sequence-canvas");
  const narrative = document.querySelector(".hero__narrative");
  const narrativeCards = narrative?.querySelectorAll(".hero__narrative-card");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMobile = window.matchMedia("(max-width: 600px)").matches;

  if (!hero || !canvas || !narrative || !narrativeCards || !window.gsap || !window.ScrollTrigger) return;

  const { gsap, ScrollTrigger } = window;
  const context = canvas.getContext("2d", { alpha: false });
  const frames = new Array(FRAME_COUNT);
  const queuedFrames = new Set();
  const frameQueue = [];
  const MAX_CONCURRENT_LOADS = 6;
  const FRAME_STEP = isMobile ? 4 : 1;
  const NEARBY_FRAME_COUNT = isMobile ? 5 : 18;
  const NARRATIVE_CARD_COUNT = narrativeCards.length;
  let activeLoads = 0;
  let currentFrame = 0;
  let lastRenderedFrame = -1;
  let lastNarrativeState = -1;
  let scrollPlayback;
  let parallaxPlayback;
  let resizeObserver;

  gsap.registerPlugin(ScrollTrigger);
  if (isMobile) ScrollTrigger.config({ ignoreMobileResize: true });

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
  const getPlaybackFrame = (index) => {
    const frameIndex = clampFrame(index);
    return isMobile ? clampFrame(Math.round(frameIndex / FRAME_STEP) * FRAME_STEP) : frameIndex;
  };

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
    const frameIndex = getPlaybackFrame(index);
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
    const frameIndex = getPlaybackFrame(index);
    if (frames[frameIndex] || queuedFrames.has(frameIndex)) return;

    queuedFrames.add(frameIndex);
    priority ? frameQueue.unshift(frameIndex) : frameQueue.push(frameIndex);
    pumpFrameQueue();
  };

  const preloadNearbyFrames = (index) => {
    for (let offset = NEARBY_FRAME_COUNT; offset >= 1; offset -= 1) {
      queueFrame(index - (offset * FRAME_STEP), true);
      queueFrame(index + (offset * FRAME_STEP), true);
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
  preloadNearbyFrames(0);
  updateNarrative(0);

  if (!reducedMotion) {
    const sequence = { frame: 0, progress: 0 };
    scrollPlayback = gsap.to(sequence, {
      frame: FRAME_COUNT - 1,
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
        const frameIndex = getPlaybackFrame(sequence.frame);
        renderFrame(frameIndex);
        preloadNearbyFrames(frameIndex);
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

  const refreshScrollTrigger = () => ScrollTrigger.refresh();
  const handleOrientationChange = () => {
    window.setTimeout(() => {
      resizeCanvas();
      refreshScrollTrigger();
    }, 180);
  };

  window.addEventListener("inovva:assets-ready", refreshScrollTrigger, { once: true });
  if (isMobile) window.addEventListener("orientationchange", handleOrientationChange, { passive: true });

  window.addEventListener("pagehide", () => {
    resizeObserver?.disconnect();
    window.removeEventListener("inovva:assets-ready", refreshScrollTrigger);
    window.removeEventListener("orientationchange", handleOrientationChange);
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

// Section Ecossistema: mantém os braços do grupo como extensões de uma mesma estratégia.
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
    relationshipText: "Não são serviços isolados. São frentes que removem os bloqueios do crescimento — da decisão estratégica à operação, da percepção de marca ao acesso a capital e novos caminhos.",
    entities: [
      {
        id: "inovva-consulting",
        name: "Inovva Consulting",
        classification: "Estratégia e capital",
        description: "Transforma empresas de alto potencial em negócios prontos para captar, expandir, se reposicionar ou realizar movimentos de M&A.",
        status: "validated",
      },
      {
        id: "inovva-marketing",
        name: "Inovva Marketing",
        classification: "Marca e demanda",
        description: "Transforma valor técnico em percepção de valor, para que marcas sejam compreendidas, desejadas e escolhidas.",
        status: "validated",
      },
      {
        id: "inovva-technology",
        name: "Inovva Technology",
        classification: "Operação e escala",
        description: "Leva a estratégia para a prática com experiências digitais, sistemas, automações e dados que sustentam a escala.",
        status: "validated",
      },
      {
        id: "inovva-car",
        name: "Inovva Car",
        classification: "Mobilidade e acesso",
        description: "Cria caminhos para acessar mobilidade no momento certo, com uma jornada mais simples, segura e assistida.",
        status: "validated",
      },
      {
        id: "inovva-medcare",
        name: "Inovva MedCare",
        classification: "Saúde e ativos hospitalares",
        description: "Une consultoria técnica, gestão estratégica e estruturação financeira para recuperar valor, credibilidade e capacidade de investimento em saúde.",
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

// Section Método: inicia a progressão somente quando a seção está completamente enquadrada.
(() => {
  "use strict";

  const section = document.querySelector("#metodo");
  const steps = section?.querySelectorAll("[data-method-step]");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!section || !steps?.length || reducedMotion) return;

  let activeIndex = -1;
  let frameRequest;

  const setActiveStep = (nextIndex) => {
    const normalizedIndex = Math.min(Math.max(nextIndex, 0), steps.length - 1);
    if (normalizedIndex === activeIndex && section.classList.contains("metodo--ready")) return;

    steps.forEach((step, index) => {
      const isActive = index === normalizedIndex;
      step.dataset.active = String(isActive);
      if (isActive) step.setAttribute("aria-current", "step");
      else step.removeAttribute("aria-current");
      if (isActive) section.dataset.activeStep = String(normalizedIndex + 1);
    });
    activeIndex = normalizedIndex;
  };

  const updateProgress = () => {
    frameRequest = undefined;

    const bounds = section.getBoundingClientRect();
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    // Em seções curtas, espera até que todo o bloco esteja visível. Em seções
    // maiores que a viewport, inicia quando o topo finalmente alcança a janela.
    const startPosition = Math.max(0, viewportHeight - bounds.height);
    const hasReachedSection = bounds.top <= startPosition;

    if (!hasReachedSection) {
      setActiveStep(0);
      return;
    }

    const progress = Math.min(1, Math.max(0, (startPosition - bounds.top) / bounds.height));
    setActiveStep(Math.min(steps.length - 1, Math.floor(progress * steps.length)));
  };

  const requestProgressUpdate = () => {
    if (!frameRequest) frameRequest = window.requestAnimationFrame(updateProgress);
  };

  section.classList.add("metodo--ready");
  setActiveStep(0);
  requestProgressUpdate();

  window.addEventListener("scroll", requestProgressUpdate, { passive: true });
  window.addEventListener("resize", requestProgressUpdate, { passive: true });
  window.addEventListener("pagehide", () => {
    if (frameRequest) window.cancelAnimationFrame(frameRequest);
    window.removeEventListener("scroll", requestProgressUpdate);
    window.removeEventListener("resize", requestProgressUpdate);
  }, { once: true });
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
    article.className = `prova__evidence ${entry.type === "result" ? "prova__evidence--metrics" : ""} ${entry.image ? "prova__evidence--with-image" : ""}`;
    article.dataset.proofType = entry.type;

    const marker = createText("p", "prova__marker font-geist-mono", `Evidência ${String(index + 1).padStart(2, "0")}`);

    if (entry.type === "result") {
      const record = document.createElement("header");
      record.className = "prova__record";
      record.dataset.proofReveal = "";

      const recordCode = createText("span", "prova__record-code font-geist-mono", `Registro / ${String(index + 1).padStart(2, "0")}`);
      const recordStatus = document.createElement("span");
      recordStatus.className = "prova__record-status font-geist-mono";
      recordStatus.append(document.createElement("i"), createText("span", "", "Validado"));
      record.append(recordCode, recordStatus);

      const content = document.createElement("div");
      content.className = "prova__content";
      content.dataset.proofReveal = "";
      content.append(marker, createText("h3", "prova__evidence-title font-manrope", entry.title));
      content.append(createText("p", "prova__context", entry.context));

      const facts = document.createElement("dl");
      facts.className = "prova__facts";
      entry.facts.forEach((fact, factIndex) => {
        const item = document.createElement("div");
        item.className = "prova__fact";
        item.dataset.proofReveal = "";

        const factMeta = document.createElement("div");
        factMeta.className = "prova__fact-meta";
        factMeta.append(
          createText("span", "prova__fact-index font-geist-mono", String(factIndex + 1).padStart(2, "0")),
          createText("dt", "prova__fact-label font-geist-mono", fact.label),
          createText("span", "prova__fact-pulse", ""),
        );
        item.append(
          factMeta,
          createText("dd", "prova__fact-value", fact.value),
          createText("p", "prova__fact-description", fact.description),
        );
        facts.append(item);
      });

      article.append(record, content, facts);
      return article;
    }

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
  const eyebrow = createText("p", "prova__eyebrow font-geist-mono", "05 / Prova institucional");
  const title = createText("h2", "prova__title font-manrope", entries[0].title);
  title.id = "prova-title";
  intro.append(
    eyebrow,
    title,
    createText("p", "prova__summary", "Dados de trajetória, capacidade e perfil de atendimento apresentados com rastreabilidade institucional."),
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
