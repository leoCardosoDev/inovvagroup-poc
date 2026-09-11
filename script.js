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
  }, { threshold: 0, rootMargin: "0px 0px -48px 0px" });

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
  }, { threshold: 0, rootMargin: "0px 0px -48px 0px" });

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
  }, { threshold: 0, rootMargin: "0px 0px -48px 0px" });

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
  window.addEventListener("pagehide", (event) => {
    if (event.persisted) return;
    if (frameRequest) window.cancelAnimationFrame(frameRequest);
    window.removeEventListener("scroll", requestProgressUpdate);
    window.removeEventListener("resize", requestProgressUpdate);
  });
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
  status.textContent = contactData.destinationLabel + (contactData.newContext ? " em uma nova guia." : ".");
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
  }, { threshold: 0, rootMargin: "0px 0px -48px 0px" });
  observer.observe(section);
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) observer.disconnect();
  });
})();

// Prova institucional: gerencia a revelação suave da seção e dados validados
(() => {
  "use strict";

  // Garante que não haja seções duplicadas no DOM
  const sections = document.querySelectorAll(".prova");
  if (sections.length > 1) {
    for (let i = 1; i < sections.length; i += 1) {
      sections[i].remove();
    }
  }

  const section = document.querySelector("#prova");
  if (!section) return;

  document.body.classList.remove("no-js");
  const reveal = () => section.classList.add("prova--visible");

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
    reveal();
    return;
  }

  const observer = new IntersectionObserver((entries, currentObserver) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    reveal();
    currentObserver.disconnect();
  }, { threshold: 0, rootMargin: "0px 0px -48px 0px" });

  observer.observe(section);
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) observer.disconnect();
  });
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
  let previouslyFocused;
  let themeObserver;
  let headerFrame;

  if (!header || !toggle || !menu || !panel || !closeControls || !menuLinks) return;

  document.body.classList.remove("no-js");

  const isOpen = () => menu.dataset.open === "true";
  const focusableElements = () => [
    ...panel.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
  ].filter((element) => !element.hasAttribute("hidden"));

  const background = document.querySelectorAll(".site-header, main, .site-footer, .skip-link");

  const closeMenu = ({ restoreFocus = true } = {}) => {
    if (!isOpen()) return;
    menu.dataset.open = "false";
    menu.inert = true;
    background.forEach((element) => { element.inert = false; });
    menu.setAttribute("aria-hidden", "true");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Abrir menu de navegação");
    document.body.classList.remove("is-menu-open");
    if (restoreFocus) previouslyFocused?.focus({ preventScroll: true });
  };

  const openMenu = () => {
    previouslyFocused = document.activeElement;
    menu.dataset.open = "true";
    menu.inert = false;
    background.forEach((element) => { element.inert = true; });
    menu.setAttribute("aria-hidden", "false");
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Fechar menu de navegação");
    document.body.classList.add("is-menu-open");
    window.requestAnimationFrame(() => focusableElements()[0]?.focus({ preventScroll: true }));
  };

  toggle.addEventListener("click", () => (isOpen() ? closeMenu() : openMenu()));
  closeControls.forEach((control) => control.addEventListener("click", () => closeMenu()));
  menuLinks.forEach((link) => link.addEventListener("click", () => {
    closeMenu({ restoreFocus: false });
    const target = document.querySelector(link.hash);
    if (target) {
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  }));
  window.matchMedia("(min-width: 981px)").addEventListener("change", (event) => {
    if (event.matches) closeMenu();
  });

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

  const updateHeader = () => {
    headerFrame = undefined;
    if (window.scrollY > 10) header.dataset.scrolled = "true";
    else delete header.dataset.scrolled;
  };
  const requestHeaderUpdate = () => {
    if (!headerFrame) headerFrame = window.requestAnimationFrame(updateHeader);
  };
  window.addEventListener("scroll", requestHeaderUpdate, { passive: true });
  updateHeader();

  window.addEventListener("pagehide", (event) => {
    if (event.persisted) return;
    themeObserver?.disconnect();
    window.removeEventListener("scroll", requestHeaderUpdate);
    if (headerFrame) window.cancelAnimationFrame(headerFrame);
  });
})();

// Load animation independently so navigation and content never wait for it.
(() => {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const connection = navigator.connection;
  if (motion.matches || connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType || "")) return;
  const loadScript = (src) => new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  const start = async () => {
    try {
      await loadScript("assets/vendor/gsap.min.js");
      await loadScript("assets/vendor/ScrollTrigger.min.js");
      await loadScript("hero-sequence.js?v=1");
    } catch { /* The static poster and native navigation remain available. */ }
  };
  // Initialize desktop pin geometry promptly, without delaying the page content.
  start();
})();
