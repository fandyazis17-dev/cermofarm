import { createWhatsAppOrderUrl } from '../services/whatsapp';
import type { BookingPayload, DurianVariety, OrderMethod, OrderUnit } from '../types/durian';

export interface OpenOrderModalOptions {
  durianId?: string | null;
  method?: OrderMethod | null;
}

export interface OrderModalController {
  open: (options?: OpenOrderModalOptions) => void;
  close: () => void;
  updateVarieties: (nextVarieties: DurianVariety[]) => void;
}

function getJakartaTodayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function initOrderModal(
  modal: HTMLElement,
  varieties: DurianVariety[]
): OrderModalController {
  const form = modal.querySelector<HTMLFormElement>('#orderForm');
  const closeButton = modal.querySelector<HTMLButtonElement>('#modalClose');
  const inputNama = modal.querySelector<HTMLInputElement>('#inputNama');
  const inputProduk = modal.querySelector<HTMLSelectElement>('#inputProduk');
  const inputJumlah = modal.querySelector<HTMLInputElement>('#inputJumlah');
  const inputSatuan = modal.querySelector<HTMLSelectElement>('#inputSatuan');
  const inputMetode = modal.querySelector<HTMLSelectElement>('#inputMetode');
  const inputTanggal = modal.querySelector<HTMLInputElement>('#inputTanggal');

  const errNama = modal.querySelector<HTMLElement>('#errNama');
  const errProduk = modal.querySelector<HTMLElement>('#errProduk');
  const errJumlah = modal.querySelector<HTMLElement>('#errJumlah');
  const errTanggal = modal.querySelector<HTMLElement>('#errTanggal');

  if (
    !form ||
    !closeButton ||
    !inputNama ||
    !inputProduk ||
    !inputJumlah ||
    !inputSatuan ||
    !inputMetode ||
    !inputTanggal ||
    !errNama ||
    !errProduk ||
    !errJumlah ||
    !errTanggal
  ) {
    throw new Error('Struktur elemen OrderModal di index.html tidak lengkap.');
  }

  const todayIso = getJakartaTodayIso();
  inputTanggal.min = todayIso;
  inputTanggal.value = todayIso;

  let currentVarieties = [...varieties];
  let firstAvailable: DurianVariety | undefined;

  function populateSelect(preferredId?: string): void {
    const previousValue = preferredId ?? inputProduk!.value;
    inputProduk!.innerHTML = '';

    currentVarieties.forEach((variety) => {
      const option = document.createElement('option');
      const available = variety.isAvailable && variety.stockCount > 0;
      option.value = variety.id;
      option.textContent = available ? variety.name : `${variety.name} (Habis)`;
      option.disabled = !available;
      inputProduk!.appendChild(option);
    });

    firstAvailable = currentVarieties.find((v) => v.isAvailable && v.stockCount > 0);
    const matchingAvailable = currentVarieties.find(
      (v) => v.id === previousValue && v.isAvailable && v.stockCount > 0
    );

    if (matchingAvailable) {
      inputProduk!.value = matchingAvailable.id;
    } else if (firstAvailable) {
      inputProduk!.value = firstAvailable.id;
    }
  }

  function updateVarieties(nextVarieties: DurianVariety[]): void {
    currentVarieties = [...nextVarieties];
    populateSelect();
  }

  populateSelect();

  let lastFocused: HTMLElement | null = null;

  function clearErrors(): void {
    errNama!.textContent = '';
    errProduk!.textContent = '';
    errJumlah!.textContent = '';
    errTanggal!.textContent = '';
  }

  function validateForm(): BookingPayload | null {
    clearErrors();
    let valid = true;

    const customerName = inputNama!.value.trim();
    const durianId = inputProduk!.value;
    const quantity = Number.parseInt(inputJumlah!.value, 10);
    const unit = inputSatuan!.value as OrderUnit;
    const method = inputMetode!.value as OrderMethod;
    const visitDate = inputTanggal!.value;

    const selectedVariety = currentVarieties.find((v) => v.id === durianId);

    if (customerName.length < 2) {
      errNama!.textContent = 'Nama wajib diisi (minimal 2 karakter).';
      valid = false;
    }

    if (!selectedVariety || !selectedVariety.isAvailable || selectedVariety.stockCount <= 0) {
      errProduk!.textContent = 'Pilih jenis durian yang sedang tersedia.';
      valid = false;
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      errJumlah!.textContent = 'Jumlah minimal 1.';
      valid = false;
    }

    if (!visitDate) {
      errTanggal!.textContent = 'Pilih rencana tanggal pesanan atau kunjungan.';
      valid = false;
    }

    if (!valid) return null;

    return {
      customerName,
      durianId,
      quantity,
      unit,
      method,
      visitDate,
    };
  }

  function open(options: OpenOrderModalOptions = {}): void {
    lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (options.durianId) {
      const targetVariety = currentVarieties.find((v) => v.id === options.durianId);
      if (targetVariety && targetVariety.isAvailable && targetVariety.stockCount > 0) {
        inputProduk!.value = targetVariety.id;
      }
    }

    if (options.method) {
      inputMetode!.value = options.method;
    }

    if (!inputTanggal!.value) {
      inputTanggal!.value = getJakartaTodayIso();
    }

    modal.classList.add('show');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    window.setTimeout(() => {
      inputNama!.focus();
    }, 50);
  }

  function close(): void {
    modal.classList.remove('show');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    clearErrors();
    if (lastFocused) {
      lastFocused.focus();
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const payload = validateForm();
    if (!payload) return;

    const variety = currentVarieties.find((v) => v.id === payload.durianId);
    if (!variety) return;

    const url = createWhatsAppOrderUrl(payload, variety);
    window.open(url, '_blank', 'noopener');

    close();
    form.reset();
    inputJumlah.value = '1';
    inputTanggal.value = getJakartaTodayIso();
    if (firstAvailable) {
      inputProduk.value = firstAvailable.id;
    }
  });

  closeButton.addEventListener('click', close);

  modal.addEventListener('click', (event) => {
    if (event.target === modal) {
      close();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modal.classList.contains('show')) {
      close();
    }
  });

  return { open, close, updateVarieties };
}
