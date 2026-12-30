import { formatRupiah } from '../services/whatsapp';
import type { DurianVariety } from '../types/durian';

const HIGHLIGHT_BADGES: Record<string, string> = {
  'musang-king': 'BEST SELLER',
  bawor: 'UKURAN JUMBO',
  'lokal-malang': 'HARGA BERSAHABAT',
};

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderTasteTags(tasteProfile: string): string {
  const tags = tasteProfile
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);

  if (tags.length === 0) return '';

  return `
    <ul class="taste-tags" aria-label="Profil rasa">
      ${tags.map((tag) => `<li class="taste-tag">${escapeHtml(tag)}</li>`).join('')}
    </ul>
  `;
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
      const highlightLabel = HIGHLIGHT_BADGES[variety.id];
      const highlightHtml = highlightLabel
        ? `<span class="highlight-badge">${escapeHtml(highlightLabel)}</span>`
        : '';
      const mediaHtml = variety.imageUrl
        ? `<img src="${escapeHtml(variety.imageUrl)}" alt="${escapeHtml(variety.name)}" loading="lazy" decoding="async" />`
        : `<span>Foto ${escapeHtml(variety.name)} (placeholder)</span>`;

      return `
        <article class="card product-card reveal">
          <div class="product-img${variety.imageUrl ? ' has-image' : ''}">
            ${highlightHtml}
            ${mediaHtml}
            <span class="${badgeClass}">${badgeLabel}</span>
          </div>
          <div class="product-body">
            <h3>${escapeHtml(variety.name)}</h3>
            ${renderTasteTags(variety.tasteProfile)}
            <p class="product-desc">${escapeHtml(variety.description)}</p>
            <div class="product-footer">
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
            </div>
          </div>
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
