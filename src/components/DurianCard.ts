import { formatRupiah } from '../services/whatsapp';
import type { DurianVariety } from '../types/durian';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function renderDurianCatalog(
  container: HTMLElement,
  varieties: DurianVariety[],
  onBook: (durianId: string) => void
): void {
  container.innerHTML = varieties
    .map((variety) => {
      const available = variety.isAvailable && variety.stockCount > 0;
      const badgeClass = available ? 'stock-badge' : 'stock-badge is-empty';
      const badgeLabel = available ? `Stok: ${variety.stockCount} Butir` : 'Habis';
      const mediaHtml = variety.imageUrl
        ? `<img src="${escapeHtml(variety.imageUrl)}" alt="${escapeHtml(variety.name)}" loading="lazy" />`
        : `<span>Foto ${escapeHtml(variety.name)} (placeholder)</span>`;

      return `
        <article class="card product-card reveal">
          <div class="product-img${variety.imageUrl ? ' has-image' : ''}">
            ${mediaHtml}
            <span class="${badgeClass}">${badgeLabel}</span>
          </div>
          <h3>${escapeHtml(variety.name)}</h3>
          <p class="product-rasa">${escapeHtml(variety.tasteProfile)}</p>
          <p class="product-desc">${escapeHtml(variety.description)}</p>
          <p class="product-price">
            <strong>${formatRupiah(variety.pricePerKg)}</strong> / kg
            <br />
            <span>Harga indikatif, dapat berubah sesuai musim</span>
          </p>
          <button
            type="button"
            class="btn btn-gold"
            data-book-durian-id="${escapeHtml(variety.id)}"
            ${available ? '' : 'disabled'}
          >
            ${available ? 'Booking via WhatsApp' : 'Stok Habis'}
          </button>
        </article>
      `;
    })
    .join('');

  container.querySelectorAll<HTMLButtonElement>('[data-book-durian-id]').forEach((button) => {
    button.addEventListener('click', () => {
      const durianId = button.dataset.bookDurianId;
      if (!durianId || button.disabled) return;
      onBook(durianId);
    });
  });
}
