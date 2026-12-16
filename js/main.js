'use strict';

/* ==========================================================================
   01 / CONFIGURACIÓN DEL NEGOCIO
   Única fuente de contacto, textos y enlaces. Los trabajos viven en
   js/works-data.js (generado desde assets/works).
   ========================================================================== */
const CONFIG = {
  name: 'Ovilla',
  location: 'Tuxtla Gutiérrez, Chiapas',
  phoneDisplay: '+52 1 961 179 3382',
  phoneHref: 'tel:+529611793382',
  whatsappDisplay: '+52 1 961 179 3382',
  whatsappUrl: 'https://wa.me/529611793382?text=Hola%20Ovilla%2C%20quiero%20cotizar%20un%20servicio',
  mapsUrl: 'https://maps.app.goo.gl/CRxaFGBoTJnfXowr8',

  services: [
    { icon: 'wrench', title: 'Afinación', desc: 'Ajustes, filtros y puesta a punto para que responda como el primer día.' },
    { icon: 'disc', title: 'Frenos', desc: 'Pastillas, discos y líquido revisados con criterio, nunca a ojo.' },
    { icon: 'spring', title: 'Suspensión', desc: 'Amortiguadores, bujes y geometría para un andar firme y predecible.' },
    { icon: 'chip', title: 'Diagnóstico computarizado', desc: 'Lectura de códigos y pruebas para encontrar la causa, no el síntoma.' },
    { icon: 'oil', title: 'Cambio de aceite', desc: 'Lubricación y filtros con el intervalo que realmente necesita tu motor.' },
    { icon: 'wheel', title: 'Alineación y balanceo', desc: 'Menos vibración, menos desgaste y más control en cada curva.' },
    { icon: 'engine', title: 'Motor y transmisión', desc: 'Reparación y mantenimiento de las piezas que más importan.' },
    { icon: 'wind', title: 'Aire acondicionado', desc: 'Revisión, carga y limpieza para viajar con temperatura bajo control.' }
  ],

  process: [
    { title: 'Diagnóstico', desc: 'Escuchamos, revisamos y comprobamos. Antes de tocar nada, sabemos qué ocurre.' },
    { title: 'Cotización', desc: 'Te decimos qué haríamos, con qué piezas y cuánto cuesta. Sin letra pequeña.' },
    { title: 'Reparación', desc: 'Trabajamos con herramientas calibradas y te avisamos si aparece algo nuevo.' },
    { title: 'Entrega', desc: 'Probamos el vehículo, te explicamos el resultado y te lo devolvemos listo.' }
  ],

  commitments: [
    { title: 'Presupuesto claro', desc: 'Sabes cuánto cuesta antes de que empecemos. Sin cargos ocultos al final.' },
    { title: 'Explicación honesta', desc: 'Te mostramos qué falló y por qué, con fotos del trabajo cuando aplica.' },
    { title: 'Trabajo documentado', desc: 'Cada reparación queda registrada con imágenes en esta galería.' }
  ]
};

/* ==========================================================================
   02 / UTILIDADES
   ========================================================================== */
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));
const formatNumber = (value) => new Intl.NumberFormat('es-ES').format(value);
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let lenis = null;

const icon = (id, classes) => `<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="${classes}"><use href="#i-${id}"></use></svg>`;

/* ==========================================================================
   03 / RENDERIZADO DE SECCIONES
   ========================================================================== */
function renderServices() {
  const container = $('[data-render="services"]');
  if (!container) return;

  container.innerHTML = CONFIG.services.map((service, index) => `
    <article class="service-card group relative flex min-h-[17rem] flex-col justify-between bg-ink p-6 transition-colors duration-500 hover:bg-steel sm:p-7" data-reveal>
      <div class="flex items-start justify-between gap-4">
        <span class="font-mono text-[10px] tracking-[0.2em] text-muted">/0${index + 1}</span>
        ${icon(service.icon, 'h-9 w-9 text-bone/60 transition-all duration-500 group-hover:-translate-y-1 group-hover:text-signal')}
      </div>
      <div>
        <h3 class="font-display text-3xl font-bold uppercase leading-none transition-colors duration-500 group-hover:text-signal sm:text-4xl">${escapeHtml(service.title)}</h3>
        <p class="mt-3 max-w-[28ch] text-sm leading-relaxed text-muted">${escapeHtml(service.desc)}</p>
      </div>
      <span class="absolute bottom-6 right-6 font-mono text-sm text-signal opacity-0 transition-opacity duration-500 group-hover:opacity-100" aria-hidden="true">↗</span>
    </article>
  `).join('');
}

function renderProcess() {
  const container = $('[data-render="process"]');
  if (!container) return;

  container.innerHTML = CONFIG.process.map((step, index) => `
    <li class="process-step relative border border-bone/15 bg-ink p-7 sm:p-8" data-reveal>
      <span class="absolute -left-[3.3rem] top-9 hidden h-3 w-3 rounded-full border-2 border-signal bg-ink lg:block" aria-hidden="true"></span>
      <div class="flex items-start justify-between gap-4">
        <span class="font-display text-6xl font-black leading-none text-outline" aria-hidden="true">0${index + 1}</span>
        <span class="font-mono text-[10px] uppercase tracking-[0.2em] text-signal">Paso 0${index + 1}</span>
      </div>
      <h3 class="mt-6 font-display text-4xl font-bold uppercase leading-none">${escapeHtml(step.title)}</h3>
      <p class="mt-3 text-sm leading-relaxed text-muted">${escapeHtml(step.desc)}</p>
    </li>
  `).join('');
}

function renderWorks() {
  const container = $('[data-render="works"]');
  const works = (window.WORKS && window.WORKS.works) || [];
  if (!container) return;

  container.innerHTML = works.map((work, index) => {
    const cover = work.cover || {};
    const media = cover.type === 'video' && cover.src
      ? `<video src="${cover.src}" ${cover.poster ? `poster="${cover.poster}"` : ''} muted loop playsinline preload="metadata" data-auto-video width="${cover.w || 900}" height="${cover.h || 1200}" class="h-full w-full object-cover"></video>`
      : `<img src="${cover.src}" width="${cover.w || 900}" height="${cover.h || 1200}" loading="lazy" decoding="async" alt="${escapeHtml(work.title)} — portada del trabajo" class="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]">`;
    return `
      <button type="button" class="work-card group block w-full border border-bone/15 bg-steel text-left" data-work-index="${index}" data-reveal aria-label="Ver trabajo: ${escapeHtml(work.title)}">
        <span class="relative block aspect-[4/5] overflow-hidden">${media}<span class="absolute left-3 top-3 bg-ink/85 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.2em] text-signal">0${index + 1} / ${work.photos.length + work.videos.length}</span></span>
        <span class="flex items-start justify-between gap-3 border-t border-bone/10 px-3 py-3">
          <span class="font-display text-xl font-bold uppercase leading-tight sm:text-2xl">${escapeHtml(work.title)}</span>
          <span class="font-mono text-sm text-signal" aria-hidden="true">↗</span>
        </span>
      </button>
    `;
  }).join('');
}

function renderCommitments() {
  const container = $('[data-render="commitments"]');
  if (!container) return;

  container.innerHTML = CONFIG.commitments.map((item, index) => `
    <figure class="flex min-h-[17rem] flex-col border border-bone/15 bg-ink p-7" data-reveal>
      <span class="font-mono text-[10px] tracking-[0.2em] text-signal">/0${index + 1}</span>
      <h3 class="mt-8 font-display text-4xl font-bold uppercase leading-none">${escapeHtml(item.title)}</h3>
      <p class="mt-4 flex-1 text-base leading-relaxed text-bone/80">${escapeHtml(item.desc)}</p>
    </figure>
  `).join('');
}

function renderHours() {
  const container = $('[data-render="hours"]');
  if (!container) return;

  container.innerHTML = `<a href="${CONFIG.whatsappUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 text-sm text-bone transition-colors hover:text-signal">Consulta el horario por WhatsApp <span aria-hidden="true">↗</span></a>`;
}

/* ==========================================================================
   04 / DATOS DEL NEGOCIO EN EL HTML
   ========================================================================== */
function bindSiteData() {
  const bindings = {
    city: { text: CONFIG.location },
    'city-map': { text: CONFIG.location },
    phone: { text: CONFIG.phoneDisplay, href: CONFIG.phoneHref },
    'phone-header': { href: CONFIG.phoneHref },
    'phone-mobile': { text: `Llamar: ${CONFIG.phoneDisplay}`, href: CONFIG.phoneHref },
    'phone-footer': { text: CONFIG.phoneDisplay },
    'phone-mobile-bar': { text: 'Llamar', href: CONFIG.phoneHref },
    whatsapp: { text: CONFIG.whatsappDisplay, href: CONFIG.whatsappUrl },
    'whatsapp-header': { text: 'WhatsApp ↗', href: CONFIG.whatsappUrl },
    'whatsapp-mobile': { text: `WhatsApp: ${CONFIG.whatsappDisplay}`, href: CONFIG.whatsappUrl },
    'whatsapp-cta': { text: 'Escribir por WhatsApp', href: CONFIG.whatsappUrl },
    'whatsapp-float': { href: CONFIG.whatsappUrl },
    'whatsapp-hero': { href: CONFIG.whatsappUrl },
    'whatsapp-mobile-bar': { text: 'WhatsApp', href: CONFIG.whatsappUrl },
    'maps-link': { text: 'Cómo llegar ↗', href: CONFIG.mapsUrl },
    'maps-link-card': { href: CONFIG.mapsUrl },
    year: { text: String(new Date().getFullYear()) }
  };

  $$('[data-site]').forEach((element) => {
    const binding = bindings[element.dataset.site];
    if (!binding) return;
    if (binding.text !== undefined) element.textContent = binding.text;
    if (binding.href !== undefined) element.setAttribute('href', binding.href);
  });
}

/* ==========================================================================
   05 / MENÚ MÓVIL
   ========================================================================== */
function setupMobileMenu() {
  const toggle = $('#menu-toggle');
  const panel = $('#mobile-menu');
  if (!toggle || !panel) return;

  let open = false;
  const links = $$('.mobile-link', panel);
  const useMotion = window.Motion && !prefersReducedMotion;
  const background = $$('body > main, body > footer, [data-site="whatsapp-float"], #mobile-cta');

  const close = (restoreFocus = false) => {
    if (!open) return;
    open = false;
    background.forEach((element) => { element.inert = false; });
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Abrir menú');
    document.documentElement.classList.remove('menu-open');
    if (lenis) lenis.start();
    if (restoreFocus) toggle.focus();
    if (useMotion) {
      window.Motion.animate(panel, { opacity: 0 }, {
        duration: 0.2,
        onComplete: () => { if (!open) panel.classList.add('hidden'); }
      });
    } else {
      panel.classList.add('hidden');
    }
  };

  const show = () => {
    panel.classList.remove('hidden');
    background.forEach((element) => { element.inert = true; });
    if (useMotion) {
      window.Motion.animate(panel, { opacity: [0, 1] }, { duration: 0.3, ease: 'easeOut' });
      links.forEach((link, index) => {
        window.Motion.animate(link, { opacity: [0, 1], x: [-28, 0] }, {
          duration: 0.45,
          delay: 0.05 * index,
          ease: [0.16, 1, 0.3, 1]
        });
      });
    }
    if (links.length) links[0].focus();
  };

  toggle.addEventListener('click', () => {
    if (open) {
      close();
      return;
    }
    open = true;
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Cerrar menú');
    document.documentElement.classList.add('menu-open');
    if (lenis) lenis.stop();
    show();
  });

  links.forEach((link) => link.addEventListener('click', close));
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(true); });
  window.addEventListener('resize', () => { if (window.innerWidth >= 1024) close(); });
}

/* ==========================================================================
   06 / GALERÍA: LIGHTBOX Y REPRODUCCIÓN DE VIDEOS
   ========================================================================== */
const lightboxState = { open: false, work: 0, item: 0, lastFocus: null };
const observedVideos = new WeakSet();
let videoObserver = null;

function observeVideos() {
  const videos = $$('video[data-auto-video]');
  if (!('IntersectionObserver' in window)) return;

  if (!videoObserver) {
    videoObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const video = entry.target;
        if (prefersReducedMotion || !entry.isIntersecting || entry.intersectionRatio < 0.55) {
          video.pause();
          return;
        }
        const playback = video.play();
        if (playback && playback.catch) playback.catch(() => {});
      });
    }, { threshold: [0, 0.55, 1] });
  }

  videos.forEach((video) => {
    if (observedVideos.has(video)) return;
    observedVideos.add(video);
    videoObserver.observe(video);
  });
}

function lightboxItems(work) {
  const photos = work.photos.map((photo, index) => ({ ...photo, type: 'image', label: `Foto ${index + 1}` }));
  const videos = work.videos.map((video, index) => ({ ...video, type: 'video', label: `Video ${index + 1}` }));
  return [...photos, ...videos];
}

function renderLightboxItems(work) {
  const track = $('#lightbox-track');
  track.innerHTML = lightboxItems(work).map((item) => `
    <figure class="flex h-full w-full shrink-0 snap-center items-center justify-center px-3 py-6 sm:px-10">
      ${item.type === 'video'
        ? `<video src="${item.src}" ${item.poster ? `poster="${item.poster}"` : ''} width="${item.w || 480}" height="${item.h || 854}" muted loop playsinline preload="metadata" controls data-auto-video class="max-h-full max-w-full object-contain" aria-label="${escapeHtml(item.alt || item.label)}"></video>`
        : `<img src="${item.src}" width="${item.w || 900}" height="${item.h || 1200}" loading="lazy" decoding="async" alt="${escapeHtml(item.alt)}" class="max-h-full max-w-full object-contain">`}
    </figure>
  `).join('');
  track.scrollLeft = 0;
}

function updateLightboxCounter() {
  const items = lightboxItems((window.WORKS.works || [])[lightboxState.work] || { photos: [], videos: [] });
  const total = Math.max(items.length, 1);
  const pad = (value) => String(value).padStart(2, '0');
  $('#lightbox-counter').textContent = `${pad(lightboxState.item + 1)} / ${pad(total)}`;
  $('#lightbox-index').textContent = pad(lightboxState.work + 1);
}

function goToLightboxItem(index) {
  const track = $('#lightbox-track');
  const total = track.children.length;
  if (!total) return;
  lightboxState.item = Math.min(Math.max(index, 0), total - 1);
  track.scrollTo({
    left: lightboxState.item * track.clientWidth,
    behavior: prefersReducedMotion ? 'auto' : 'smooth'
  });
  updateLightboxCounter();
}

function openLightbox(workIndex) {
  const work = (window.WORKS.works || [])[workIndex];
  const dialog = $('#lightbox');
  if (!work || !dialog || lightboxState.open) return;

  lightboxState.open = true;
  lightboxState.work = workIndex;
  lightboxState.item = 0;
  lightboxState.lastFocus = document.activeElement;

  $('#lightbox-title').textContent = work.title;
  renderLightboxItems(work);
  updateLightboxCounter();
  $('#lightbox-sound').textContent = 'Activar sonido';

  dialog.classList.remove('hidden');
  dialog.style.opacity = '1';
  dialog.setAttribute('aria-hidden', 'false');
  document.documentElement.classList.add('lightbox-open');
  $$('body > header, body > main, body > footer, #mobile-cta, [data-site="whatsapp-float"]').forEach((element) => { element.inert = true; });
  if (lenis) lenis.stop();
  observeVideos();

  if (window.Motion && !prefersReducedMotion) {
    window.Motion.animate($('#lightbox-backdrop'), { opacity: [0, 1] }, { duration: 0.3 });
    window.Motion.animate($('#lightbox-panel'), { opacity: [0, 1], y: [24, 0] }, { duration: 0.45, ease: [0.16, 1, 0.3, 1] });
  }
  $('#lightbox-close').focus();
}

function closeLightbox() {
  const dialog = $('#lightbox');
  if (!dialog || !lightboxState.open) return;

  $$('#lightbox-track video').forEach((video) => video.pause());
  lightboxState.open = false;
  dialog.setAttribute('aria-hidden', 'true');
  document.documentElement.classList.remove('lightbox-open');
  $$('body > header, body > main, body > footer, #mobile-cta, [data-site="whatsapp-float"]').forEach((element) => { element.inert = false; });
  if (lenis) lenis.start();

  const finish = () => {
    if (!lightboxState.open) dialog.classList.add('hidden');
  };
  if (window.Motion && !prefersReducedMotion) {
    window.Motion.animate(dialog, { opacity: 0 }, { duration: 0.2, onComplete: finish });
  } else {
    finish();
  }
  if (lightboxState.lastFocus && lightboxState.lastFocus.focus) lightboxState.lastFocus.focus();
}

function setupLightbox() {
  const dialog = $('#lightbox');
  const track = $('#lightbox-track');
  if (!dialog || !track) return;

  $$('[data-work-index]').forEach((button) => {
    button.addEventListener('click', () => openLightbox(Number(button.dataset.workIndex)));
  });

  $('#lightbox-close').addEventListener('click', closeLightbox);
  $('#lightbox-backdrop').addEventListener('click', closeLightbox);
  $('#lightbox-prev').addEventListener('click', () => goToLightboxItem(lightboxState.item - 1));
  $('#lightbox-next').addEventListener('click', () => goToLightboxItem(lightboxState.item + 1));

  $('#lightbox-sound').addEventListener('click', (event) => {
    const videos = $$('video', track);
    const unmute = videos.length > 0 && videos[0].muted;
    videos.forEach((video) => { video.muted = !unmute; video.volume = 1; });
    event.currentTarget.textContent = unmute ? 'Silenciar' : 'Activar sonido';
  });

  track.addEventListener('scroll', () => {
    const index = Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
    if (index !== lightboxState.item) {
      lightboxState.item = index;
      updateLightboxCounter();
    }
  }, { passive: true });

  document.addEventListener('keydown', (event) => {
    if (!lightboxState.open) return;
    if (event.key === 'Escape') { closeLightbox(); return; }
    if (event.key === 'ArrowRight') { event.preventDefault(); goToLightboxItem(lightboxState.item + 1); return; }
    if (event.key === 'ArrowLeft') { event.preventDefault(); goToLightboxItem(lightboxState.item - 1); return; }
    if (event.key !== 'Tab') return;

    const focusables = $$('button:not([disabled]), [tabindex="0"]', dialog).filter((element) => element.getClientRects().length);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
}

/* ==========================================================================
   07 / ANIMACIONES: LENIS + GSAP + MOTION
   ========================================================================== */
let preloaderHidden = false;

function hidePreloader() {
  const preloader = $('#preloader');
  if (!preloader || preloaderHidden) return;
  preloaderHidden = true;

  if (prefersReducedMotion || !window.gsap) {
    preloader.remove();
    return;
  }

  gsap.timeline({ defaults: { ease: 'power3.out' } })
    .to('#preloader-bar', { scaleX: 1, duration: 0.4, ease: 'power2.inOut' })
    .to(preloader, { opacity: 0, duration: 0.45, onComplete: () => preloader.remove() })
    .from('[data-hero-line]', { yPercent: 110, duration: 1.05, stagger: 0.11, ease: 'expo.out' }, '-=0.22')
    .from('.hero-fade', { opacity: 0, y: 24, duration: 0.8, stagger: 0.08 }, '-=0.78');
}

function initSmoothScroll() {
  if (prefersReducedMotion || !window.Lenis || !window.gsap || !window.ScrollTrigger) return;

  lenis = new Lenis({ duration: 1.05, smoothWheel: true, touchMultiplier: 1.4 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

function setupAnchorLinks() {
  $$('a[href^="#"]').forEach((link) => {
    const selector = link.getAttribute('href');
    if (!selector || selector === '#') return;
    const target = document.querySelector(selector);
    if (!target) return;

    link.addEventListener('click', (event) => {
      event.preventDefault();
      if (lenis) {
        const header = $('#site-header');
        lenis.scrollTo(target, { offset: -(header ? header.getBoundingClientRect().bottom + 8 : 0), duration: 1.1 });
      } else {
        target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
      }
      if (selector === '#main') {
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      }
    });
  });
}

function setStaticCounters() {
  if (!prefersReducedMotion) return;
  $$('.stat-number').forEach((node) => {
    const value = Number(node.dataset.count) || 0;
    node.textContent = node.dataset.format === 'true' ? formatNumber(value) : String(value);
  });
}

function initScrollAnimations() {
  if (prefersReducedMotion || !window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  $$('[data-reveal]').forEach((element) => {
    gsap.from(element, {
      opacity: 0,
      y: 28,
      duration: 0.85,
      ease: 'power3.out',
      scrollTrigger: { trigger: element, start: 'top 90%', once: true }
    });
  });

  const heading = $('#process-heading');
  const steps = $('[data-render="process"]');
  if (heading && steps) {
    gsap.matchMedia().add('(min-width: 1024px)', () => {
      ScrollTrigger.create({
        trigger: '#proceso',
        start: 'top top+=96',
        endTrigger: steps,
        end: 'bottom bottom-=120',
        pin: heading,
        pinSpacing: false
      });
    });
  }

  const progress = $('#process-progress');
  if (progress && steps) {
    gsap.to(progress, {
      scaleY: 1,
      ease: 'none',
      scrollTrigger: { trigger: steps, start: 'top 65%', end: 'bottom 75%', scrub: 0.4 }
    });
  }

  $$('.stat-number').forEach((node) => {
    const target = Number(node.dataset.count) || 0;
    const format = node.dataset.format === 'true';
    const counter = { value: 0 };
    gsap.to(counter, {
      value: target,
      duration: 1.6,
      ease: 'power2.out',
      scrollTrigger: { trigger: node, start: 'top 88%', once: true },
      onUpdate: () => {
        node.textContent = format ? formatNumber(Math.round(counter.value)) : String(Math.round(counter.value));
      }
    });
  });

  window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
}

function initMicroInteractions() {
  if (prefersReducedMotion || !window.Motion) return;
  const { animate } = window.Motion;
  const spring = { type: 'spring', stiffness: 300, damping: 20, mass: 0.5 };

  $$('.magnetic').forEach((element) => {
    element.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      const rect = element.getBoundingClientRect();
      const x = (event.clientX - rect.left - rect.width / 2) * 0.2;
      const y = (event.clientY - rect.top - rect.height / 2) * 0.3;
      animate(element, { x, y }, spring);
    });
    element.addEventListener('pointerleave', () => animate(element, { x: 0, y: 0 }, spring));
  });

  $$('.service-card').forEach((card) => {
    const arrow = card.querySelector('span[aria-hidden="true"]');
    const symbol = card.querySelector('svg');
    card.addEventListener('pointerenter', () => {
      if (arrow) animate(arrow, { opacity: 1, x: 6 }, spring);
      if (symbol) animate(symbol, { y: -6, rotate: 12 }, spring);
    });
    card.addEventListener('pointerleave', () => {
      if (arrow) animate(arrow, { opacity: 0, x: 0 }, spring);
      if (symbol) animate(symbol, { y: 0, rotate: 0 }, spring);
    });
  });

  $$('#testimonios figure').forEach((card) => {
    card.addEventListener('pointerenter', () => animate(card, { y: -6 }, spring));
    card.addEventListener('pointerleave', () => animate(card, { y: 0 }, spring));
  });
}

/* ==========================================================================
   08 / ARRANQUE
   ========================================================================== */
function init() {
  renderServices();
  renderProcess();
  renderWorks();
  renderCommitments();
  renderHours();
  bindSiteData();
  setupMobileMenu();
  setupLightbox();
  observeVideos();
  setStaticCounters();
  initSmoothScroll();
  setupAnchorLinks();
  initScrollAnimations();
  initMicroInteractions();

  setTimeout(hidePreloader, 150);
  window.addEventListener('load', hidePreloader, { once: true });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
