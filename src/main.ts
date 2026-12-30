import './style.css';
import VanillaTilt from 'vanilla-tilt';
import { renderAdminPanel } from './components/AdminPanel';
import { renderDurianCatalog } from './components/DurianCard';
import { renderHarvestBanner } from './components/HarvestBanner';
import { initOrderModal } from './components/OrderModal';
import { AGROWISATA_IMAGE, durianVarieties as mockVarieties, FARM_CONFIG, harvestSummary as mockSummary } from './data/mockDurian';
import { fetchHarvestData } from './services/durianService';
import type { OrderMethod } from './types/durian';

let revealObserver: IntersectionObserver | null = null;

function isAdminRoute(): boolean {
  const hash = window.location.hash.trim().toLowerCase();
  return hash === '#admin' || hash.startsWith('#admin/');
}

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

function observeRevealElements(forceVisibleForDynamic = false): void {
  const revealElements = document.querySelectorAll<HTMLElement>('.reveal');
  if (revealElements.length === 0) return;

  if (forceVisibleForDynamic) {
    document
      .querySelectorAll<HTMLElement>('#panen .reveal, #productGrid .reveal')
      .forEach((el) => el.classList.add('visible'));
  }

  if (!('IntersectionObserver' in window)) {
    revealElements.forEach((el) => el.classList.add('visible'));
    return;
  }

  if (!revealObserver) {
    revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
  }

  revealElements.forEach((el) => {
    if (!el.classList.contains('visible')) {
      revealObserver!.observe(el);
    }
  });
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
  const productGrid = document.querySelector<HTMLElement>('#productGrid');
  const modalEl = document.querySelector<HTMLElement>('#orderModal');
  const adminRoot = document.querySelector<HTMLElement>('#adminRoot');

  if (!modalEl || !adminRoot) {
    throw new Error('Elemen #orderModal atau #adminRoot tidak ditemukan.');
  }

  const orderModal = initOrderModal(modalEl, mockVarieties);

  const renderPublicSections = (
    summary = mockSummary,
    varieties = mockVarieties,
    forceVisible = false
  ): void => {
    if (harvestContainer) {
      renderHarvestBanner(harvestContainer, summary, varieties);
    }

    if (productGrid) {
      renderDurianCatalog(productGrid, varieties, (durianId) => {
        closeMobileMenu();
        orderModal.open({ durianId });
      });
    }

    orderModal.updateVarieties(varieties);
    observeRevealElements(forceVisible);
  };

  let activeFetchId = 0;

  const loadPublicData = async (forceVisible = false): Promise<void> => {
    const fetchId = ++activeFetchId;
    const { summary, varieties } = await fetchHarvestData();
    if (fetchId !== activeFetchId || isAdminRoute()) return;

    renderPublicSections(summary, varieties, forceVisible);
  };

  const navigateBackToSite = (): void => {
    if (window.location.hash) {
      history.pushState(null, '', window.location.pathname + window.location.search);
    }
    handleRoute(true);
  };

  const handleRoute = (refreshPublic = false): void => {
    if (isAdminRoute()) {
      closeMobileMenu();
      orderModal.close();
      document.body.classList.add('is-admin');
      adminRoot.hidden = false;
      window.scrollTo({ top: 0, behavior: 'auto' });

      void renderAdminPanel(adminRoot, {
        onBackToSite: navigateBackToSite,
      });
      return;
    }

    document.body.classList.remove('is-admin');
    adminRoot.hidden = true;
    adminRoot.innerHTML = '';

    observeRevealElements();
    if (refreshPublic) {
      void loadPublicData(true);
    }
  };

  document.addEventListener('click', (event) => {
    if (isAdminRoute()) return;
    const target = event.target;
    if (!(target instanceof Element)) return;

    const trigger = target.closest<HTMLElement>('[data-open-modal]');
    if (!trigger) return;

    event.preventDefault();
    closeMobileMenu();

    const method = trigger.dataset.method as OrderMethod | undefined;
    orderModal.open({ method: method ?? null });
  });

  window.addEventListener('hashchange', () => {
    handleRoute(true);
  });

  // Render awal langsung menampilkan UI sambil mengambil data terbaru dari Supabase
  renderPublicSections(mockSummary, mockVarieties, false);
  handleRoute(false);

  if (!isAdminRoute()) {
    void loadPublicData(false);
  }
}

bootstrap();
