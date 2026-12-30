import type { DurianVariety, HarvestSummary } from '../types/durian';

function jakartaDateKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function renderHarvestBanner(
  container: HTMLElement,
  summary: HarvestSummary,
  varieties: DurianVariety[]
): void {
  const updated = new Date(summary.lastUpdated);
  const isValidDate = !Number.isNaN(updated.getTime());
  const isToday = isValidDate && jakartaDateKey(updated) === jakartaDateKey(new Date());

  const timeStr = isValidDate
    ? new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(updated)
    : summary.lastUpdated;

  const updatedText = isToday
    ? `Diperbarui hari ini, ${timeStr} WIB`
    : `Terakhir diperbarui ${timeStr} WIB. Stok mungkin belum terbaru, silakan hubungi kami.`;

  const itemsHtml = varieties
    .map((item) => {
      const available = item.isAvailable && item.stockCount > 0;
      const countText = available ? `Tersedia ${item.stockCount} Butir` : 'Stok Habis';
      return `
        <div class="harvest-item">
          <strong>${escapeHtml(item.name)}</strong>
          <span class="harvest-count${available ? '' : ' is-empty'}">${countText}</span>
        </div>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="harvest-box reveal">
      <div class="harvest-top">
        <div class="harvest-status">
          <span class="live-dot" aria-hidden="true"></span>
          <span>Status Kebun: ${escapeHtml(summary.status)}</span>
        </div>
        <div class="harvest-updated${isToday ? '' : ' stale'}">${escapeHtml(updatedText)}</div>
      </div>
      ${summary.notes ? `<p class="harvest-notes">${escapeHtml(summary.notes)}</p>` : ''}
      <div class="harvest-items">${itemsHtml}</div>
    </div>
  `;
}
