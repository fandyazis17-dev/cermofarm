import './style.css';
import VanillaTilt from 'vanilla-tilt';
import { renderDurianCatalog } from './components/DurianCard';
import { renderHarvestBanner } from './components/HarvestBanner';
import { initOrderModal } from './components/OrderModal';
import { AGROWISATA_IMAGE, durianVarieties, FARM_CONFIG, harvestSummary } from './data/mockDurian';
import type { OrderMethod } from './types/durian';

function initNavbar(): () => void {
  const navbar = document.querySelector<HTMLElement>('#navbar');
  const menuToggle = document.querySelector<HTMLButtonElement>('#menuToggle');
  const navLinks = document.querySelector<HTMLElement>('#navLinks');

  const closeMobileMenu = (): void => {
    if (!navLinks || !menuToggle) return;
    navLinks.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
  };

  if (menuToggle && navLinks) {
    menuToggle.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('open');
      menuToggle.setAttribute('aria-expanded', String(isOpen));
    });

    navLinks.querySelectorAll('.nav-link').forEach((link) => {
      link.addEventListener('click', closeMobileMenu);
    });
  }

  if (navbar) {
    const onScroll = (): void => {
      navbar.classList.toggle('scrolled', window.scrollY > 20);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  return closeMobileMenu;
}

function hydrateFarmInfo(): void {
  const hoursEl = document.querySelector<HTMLElement>('#farmHours');
  const addressEl = document.querySelector<HTMLElement>('#farmAddress');
  const mapsLinkEl = document.querySelector<HTMLAnchorElement>('#farmMapsLink');
  const instagramLinkEl = document.querySelector<HTMLAnchorElement>('#farmInstagramLink');
  const tiktokLinkEl = document.querySelector<HTMLAnchorElement>('#farmTiktokLink');
  const yearEl = document.querySelector<HTMLElement>('#year');
  const agrowisataImgEl = document.querySelector<HTMLImageElement>('#agrowisata-img');

  if (hoursEl) hoursEl.textContent = FARM_CONFIG.hours;
  if (addressEl) addressEl.textContent = FARM_CONFIG.address;
  if (mapsLinkEl) mapsLinkEl.href = FARM_CONFIG.mapsUrl;
  if (instagramLinkEl) instagramLinkEl.href = FARM_CONFIG.instagramUrl;
  if (tiktokLinkEl) tiktokLinkEl.href = FARM_CONFIG.tiktokUrl;
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  if (agrowisataImgEl) agrowisataImgEl.src = AGROWISATA_IMAGE;
}

function initScrollReveal(): void {
  const revealElements = document.querySelectorAll<HTMLElement>('.reveal');
  if (revealElements.length === 0) return;

  if (!('IntersectionObserver' in window)) {
    revealElements.forEach((el) => el.classList.add('visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );

  revealElements.forEach((el) => observer.observe(el));
}

function initHeroTilt(): void {
  const heroTiltEl = document.querySelector<HTMLElement>('#hero-durian-card');
  if (!heroTiltEl) return;

  VanillaTilt.init(heroTiltEl, {
    max: 25,
    speed: 400,
    perspective: 800,
    scale: 1.08,
    glare: false,
  });
}

function bootstrap(): void {
  const closeMobileMenu = initNavbar();
  hydrateFarmInfo();
  initHeroTilt();

  const harvestContainer = document.querySelector<HTMLElement>('#panen');
  if (harvestContainer) {
    renderHarvestBanner(harvestContainer, harvestSummary, durianVarieties);
  }

  const modalEl = document.querySelector<HTMLElement>('#orderModal');
  if (!modalEl) {
    throw new Error('Elemen #orderModal tidak ditemukan.');
  }

  const orderModal = initOrderModal(modalEl, durianVarieties);

  const productGrid = document.querySelector<HTMLElement>('#productGrid');
  if (productGrid) {
    renderDurianCatalog(productGrid, durianVarieties, (durianId) => {
      closeMobileMenu();
      orderModal.open({ durianId });
    });
  }

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const trigger = target.closest<HTMLElement>('[data-open-modal]');
    if (!trigger) return;

    event.preventDefault();
    closeMobileMenu();

    const method = trigger.dataset.method as OrderMethod | undefined;
    orderModal.open({ method: method ?? null });
  });

  // Dipasang setelah semua komponen dinamis selesai dirender
  initScrollReveal();
}

bootstrap();
