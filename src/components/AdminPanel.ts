import {
  fetchHarvestData,
  updateDurianVariety,
  updateHarvestSummary,
  uploadDurianImage,
} from '../services/durianService';
import { isSupabaseConfigured, supabase } from '../services/supabase';
import { formatRupiah } from '../services/whatsapp';
import type { DurianVariety, HarvestStatus, HarvestSummary } from '../types/durian';

const HARVEST_STATUS_OPTIONS: HarvestStatus[] = [
  'PANEN RAYA',
  'STOK TERBATAS',
  'PRE-ORDER',
  'SEDANG HABIS',
];

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatIndonesianDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  return `${new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)} WIB`;
}

export interface AdminPanelOptions {
  onBackToSite: () => void;
}

export async function renderAdminPanel(
  container: HTMLElement,
  options: AdminPanelOptions
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    container.innerHTML = `
      <section class="admin-shell">
        <div class="admin-login-wrap">
          <div class="admin-card admin-login-card">
            <div class="logo">Cermo<span>farm</span></div>
            <h1>Admin Panel Cermofarm</h1>
            <div class="admin-alert is-error">
              Supabase belum dikonfigurasi. Pastikan <code>VITE_SUPABASE_URL</code> dan
              <code>VITE_SUPABASE_ANON_KEY</code> sudah diisi di file <code>.env</code>.
            </div>
            <button type="button" class="btn btn-outline admin-full-btn" id="adminBackBtn">
              ← Lihat Website
            </button>
          </div>
        </div>
      </section>
    `;

    container.querySelector('#adminBackBtn')?.addEventListener('click', options.onBackToSite);
    return;
  }

  const client = supabase;

  container.innerHTML = `
    <section class="admin-shell">
      <div class="admin-loading">Memeriksa sesi login...</div>
    </section>
  `;

  let toastTimer: number | null = null;

  function showToast(message: string, type: 'success' | 'error'): void {
    const toast = container.querySelector<HTMLElement>('#adminToast');
    if (!toast) return;

    toast.textContent = message;
    toast.className = `admin-toast show is-${type}`;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

    if (toastTimer !== null) {
      window.clearTimeout(toastTimer);
    }

    toastTimer = window.setTimeout(() => {
      toast.classList.remove('show');
    }, 4500);
  }

  function renderLoginView(initialError = ''): void {
    container.innerHTML = `
      <section class="admin-shell">
        <div class="admin-login-wrap">
          <div class="admin-card admin-login-card">
            <div class="admin-login-head">
              <div class="logo">Cermo<span>farm</span></div>
              <span class="admin-badge">Khusus Pengelola</span>
            </div>
            <h1>Admin Panel</h1>
            <p class="admin-sub">Masuk menggunakan akun admin untuk memperbarui status panen, stok, dan harga harian.</p>

            <form id="adminLoginForm" class="admin-form" novalidate>
              <div class="form-group">
                <label for="adminEmail">Email</label>
                <input
                  type="email"
                  id="adminEmail"
                  name="email"
                  placeholder="admin@cermofarm.com"
                  autocomplete="email"
                  required
                />
              </div>

              <div class="form-group">
                <label for="adminPassword">Password</label>
                <input
                  type="password"
                  id="adminPassword"
                  name="password"
                  placeholder="Masukkan password"
                  autocomplete="current-password"
                  required
                />
              </div>

              <div class="admin-alert is-error" id="adminLoginError"${initialError ? '' : ' hidden'}>
                ${escapeHtml(initialError)}
              </div>

              <button type="submit" class="btn btn-gold admin-full-btn" id="adminLoginSubmit">
                Masuk ke Admin Panel
              </button>
            </form>

            <button type="button" class="btn btn-outline admin-full-btn admin-back-link" id="adminBackBtn">
              ← Lihat Website
            </button>
          </div>
        </div>
      </section>
    `;

    container.querySelector('#adminBackBtn')?.addEventListener('click', options.onBackToSite);

    const form = container.querySelector<HTMLFormElement>('#adminLoginForm');
    const emailInput = container.querySelector<HTMLInputElement>('#adminEmail');
    const passwordInput = container.querySelector<HTMLInputElement>('#adminPassword');
    const errorEl = container.querySelector<HTMLElement>('#adminLoginError');
    const submitBtn = container.querySelector<HTMLButtonElement>('#adminLoginSubmit');

    if (!form || !emailInput || !passwordInput || !errorEl || !submitBtn) return;

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      errorEl.hidden = true;
      errorEl.textContent = '';

      const email = emailInput.value.trim();
      const password = passwordInput.value;

      if (!email || !password) {
        errorEl.textContent = 'Email dan password wajib diisi.';
        errorEl.hidden = false;
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Memproses...';

      const { data, error } = await client.auth.signInWithPassword({ email, password });

      if (error || !data.session) {
        errorEl.textContent =
          error?.message === 'Invalid login credentials'
            ? 'Email atau password salah. Silakan coba lagi.'
            : error?.message || 'Gagal masuk. Periksa koneksi Anda.';
        errorEl.hidden = false;
        submitBtn.disabled = false;
        submitBtn.textContent = 'Masuk ke Admin Panel';
        return;
      }

      await renderDashboardView(data.session.user.email ?? email);
    });
  }

  const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const DEFAULT_IMAGE_HINT = 'JPG, PNG, atau WebP • Maks. 5 MB';

function renderThumbMarkup(imageUrl: string, name: string): string {
  if (imageUrl) {
    return `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(name)}" class="admin-variety-thumb" />`;
  }
  return `<div class="admin-thumb-placeholder" aria-hidden="true">Tanpa<br />Foto</div>`;
}

function renderVarietyEditorCard(variety: DurianVariety): string {
    const id = escapeHtml(variety.id);
    const thumbHtml = renderThumbMarkup(variety.imageUrl, variety.name);

    return `
      <form
        class="admin-variety-item"
        data-variety-form="${id}"
        data-variety-name="${escapeHtml(variety.name)}"
        data-current-image="${escapeHtml(variety.imageUrl)}"
        novalidate
      >
        <div class="admin-variety-head">
          <div class="admin-variety-identity">
            <div>
              <h3>${escapeHtml(variety.name)}</h3>
              <span class="admin-variety-id">ID: ${id}</span>
            </div>
          </div>

          <label class="availability-toggle">
            <input
              type="checkbox"
              name="is_available"
              ${variety.isAvailable ? 'checked' : ''}
            />
            <span class="toggle-track" aria-hidden="true"></span>
            <span class="toggle-label">${variety.isAvailable ? 'Tersedia' : 'Habis'}</span>
          </label>
        </div>

        <div class="admin-image-editor">
          <div class="admin-thumb-wrap" data-thumb-wrap="${id}">
            ${thumbHtml}
          </div>
          <div class="admin-image-actions">
            <div class="admin-image-btn-row">
              <label class="btn btn-outline btn-sm admin-upload-btn" for="photo-${id}">
                Ganti Foto
              </label>
              <input
                type="file"
                id="photo-${id}"
                name="image_file"
                class="admin-file-input"
                accept="image/jpeg,image/png,image/webp,image/*"
              />
              <button
                type="button"
                class="btn-link-muted"
                data-reset-photo="${id}"
                hidden
              >
                Batalkan
              </button>
            </div>
            <p class="admin-image-hint" data-image-hint="${id}">${DEFAULT_IMAGE_HINT}</p>
          </div>
        </div>

        <div class="admin-variety-controls">
          <div class="form-group">
            <label for="stock-${id}">Stok (Butir)</label>
            <div class="qty-stepper">
              <button
                type="button"
                class="stepper-btn"
                data-step="-1"
                data-target="stock-${id}"
                aria-label="Kurangi stok ${escapeHtml(variety.name)}"
              >
                −
              </button>
              <input
                type="number"
                id="stock-${id}"
                name="stock_count"
                min="0"
                step="1"
                inputmode="numeric"
                value="${variety.stockCount}"
                required
              />
              <button
                type="button"
                class="stepper-btn"
                data-step="1"
                data-target="stock-${id}"
                aria-label="Tambah stok ${escapeHtml(variety.name)}"
              >
                +
              </button>
            </div>
          </div>

          <div class="form-group">
            <label for="price-${id}">Harga per Kg (Rp)</label>
            <input
              type="number"
              id="price-${id}"
              name="price_per_kg"
              min="0"
              step="1000"
              inputmode="numeric"
              value="${variety.pricePerKg}"
              required
            />
            <span class="admin-price-preview" data-price-preview="price-${id}">
              ${formatRupiah(variety.pricePerKg)} / kg
            </span>
          </div>
        </div>

        <div class="admin-variety-actions">
          <span class="admin-row-feedback" data-row-feedback="${id}" hidden></span>
          <button type="submit" class="btn btn-gold btn-sm">Simpan Perubahan</button>
        </div>
      </form>
    `;
  }

  async function renderDashboardView(userEmail: string): Promise<void> {
    container.innerHTML = `
      <section class="admin-shell">
        <div class="admin-loading">Memuat data kebun dari Supabase...</div>
      </section>
    `;

    const { summary, varieties, isFallback } = await fetchHarvestData();

    const statusOptionsHtml = HARVEST_STATUS_OPTIONS.map((status) => {
      const selected = summary.status === status ? ' selected' : '';
      return `<option value="${escapeHtml(status)}"${selected}>${escapeHtml(status)}</option>`;
    }).join('');

    const fallbackNotice = isFallback
      ? `
        <div class="admin-alert is-warning">
          Saat ini menampilkan data fallback lokal karena data Supabase belum tersedia atau gagal dimuat.
          Pastikan tabel <code>harvest_summary</code> dan <code>durian_varieties</code> sudah ada.
        </div>
      `
      : '';

    const varietiesHtml = varieties.map(renderVarietyEditorCard).join('');

    container.innerHTML = `
      <section class="admin-shell">
        <div class="container admin-container">
          <header class="admin-topbar">
            <div class="admin-brand">
              <div class="logo">Cermo<span>farm</span></div>
              <div class="admin-brand-meta">
                <h1>Admin Panel Cermofarm</h1>
                <p>Masuk sebagai <strong>${escapeHtml(userEmail)}</strong></p>
              </div>
            </div>
            <div class="admin-topbar-actions">
              <button type="button" class="btn btn-outline btn-sm" id="adminBackBtn">
                ← Lihat Website
              </button>
              <button type="button" class="btn btn-danger-outline btn-sm" id="adminLogoutBtn">
                Logout
              </button>
            </div>
          </header>

          <div id="adminToast" class="admin-toast" aria-live="polite"></div>

          ${fallbackNotice}

          <div class="admin-grid">
            <!-- Card A: Update Status Kebun -->
            <div class="admin-card">
              <div class="admin-card-head">
                <span class="section-label">Pengumuman Real-Time</span>
                <h2>Update Status Kebun</h2>
                <p class="admin-last-updated" id="adminLastUpdated">
                  Terakhir diperbarui: ${escapeHtml(formatIndonesianDateTime(summary.lastUpdated))}
                </p>
              </div>

              <form id="adminHarvestForm" class="admin-form" novalidate>
                <div class="form-group">
                  <label for="adminHarvestStatus">Status Panen</label>
                  <select id="adminHarvestStatus" name="status" required>
                    ${statusOptionsHtml}
                  </select>
                </div>

                <div class="form-group">
                  <label for="adminHarvestNotes">Catatan Pengumuman Panen</label>
                  <textarea
                    id="adminHarvestNotes"
                    name="notes"
                    rows="4"
                    placeholder="Contoh: Semua buah jatuh pohon pagi ini. Disarankan reservasi sebelum siang."
                  >${escapeHtml(summary.notes)}</textarea>
                </div>

                <div class="admin-card-actions">
                  <span class="admin-row-feedback" id="adminHarvestFeedback" hidden></span>
                  <button type="submit" class="btn btn-gold" id="adminSaveHarvestBtn">
                    Simpan Status Kebun
                  </button>
                </div>
              </form>
            </div>

            <!-- Card B: Update Stok & Harga Harian -->
            <div class="admin-card">
              <div class="admin-card-head">
                <span class="section-label">Katalog &amp; Inventaris</span>
                <h2>Update Stok &amp; Harga Harian</h2>
                <p class="admin-sub">
                  Perubahan akan langsung tampil di Live Harvest Banner dan katalog utama setelah disimpan.
                </p>
              </div>

              <div class="admin-variety-list">
                ${varietiesHtml}
              </div>
            </div>
          </div>
        </div>
      </section>
    `;

    // Navigasi & Logout
    const activePreviewUrls = new Set<string>();
    const cleanupPreviews = (): void => {
      activePreviewUrls.forEach((url) => URL.revokeObjectURL(url));
      activePreviewUrls.clear();
    };

    container.querySelector('#adminBackBtn')?.addEventListener('click', () => {
      cleanupPreviews();
      options.onBackToSite();
    });

    container.querySelector('#adminLogoutBtn')?.addEventListener('click', async () => {
      cleanupPreviews();
      await client.auth.signOut();
      renderLoginView();
    });

    // Submit Card A: Update Status Kebun
    const harvestForm = container.querySelector<HTMLFormElement>('#adminHarvestForm');
    const statusSelect = container.querySelector<HTMLSelectElement>('#adminHarvestStatus');
    const notesInput = container.querySelector<HTMLTextAreaElement>('#adminHarvestNotes');
    const saveHarvestBtn = container.querySelector<HTMLButtonElement>('#adminSaveHarvestBtn');
    const lastUpdatedEl = container.querySelector<HTMLElement>('#adminLastUpdated');
    const harvestFeedbackEl = container.querySelector<HTMLElement>('#adminHarvestFeedback');

    harvestForm?.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!statusSelect || !notesInput || !saveHarvestBtn || !harvestFeedbackEl) return;

      const status = statusSelect.value as HarvestStatus;
      const notes = notesInput.value;

      saveHarvestBtn.disabled = true;
      saveHarvestBtn.textContent = 'Menyimpan...';
      harvestFeedbackEl.hidden = true;

      try {
        const updated: HarvestSummary = await updateHarvestSummary(status, notes);
        if (lastUpdatedEl) {
          lastUpdatedEl.textContent = `Terakhir diperbarui: ${formatIndonesianDateTime(updated.lastUpdated)}`;
        }
        harvestFeedbackEl.textContent = 'Tersimpan ✓';
        harvestFeedbackEl.className = 'admin-row-feedback is-success';
        harvestFeedbackEl.hidden = false;
        showToast(`Status kebun diperbarui ke "${updated.status}".`, 'success');
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal menyimpan status kebun.';
        harvestFeedbackEl.textContent = message;
        harvestFeedbackEl.className = 'admin-row-feedback is-error';
        harvestFeedbackEl.hidden = false;
        showToast(message, 'error');
      } finally {
        saveHarvestBtn.disabled = false;
        saveHarvestBtn.textContent = 'Simpan Status Kebun';
      }
    });

    // Interaksi stepper stok (- / +)
    container.querySelectorAll<HTMLButtonElement>('.stepper-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.target;
        const step = Number.parseInt(btn.dataset.step ?? '0', 10);
        if (!targetId || Number.isNaN(step)) return;

        const input = container.querySelector<HTMLInputElement>(`#${CSS.escape(targetId)}`);
        if (!input) return;

        const currentValue = Number.parseInt(input.value, 10) || 0;
        input.value = String(Math.max(0, currentValue + step));
      });
    });

    // Live preview foto, preview harga, toggle Tersedia/Habis & submit simpan
    container.querySelectorAll<HTMLFormElement>('[data-variety-form]').forEach((form) => {
      const varietyId = form.dataset.varietyForm;
      if (!varietyId) return;

      const varietyName = form.dataset.varietyName ?? varietyId;
      let savedImageUrl = form.dataset.currentImage ?? '';
      let pendingFile: File | null = null;
      let previewObjectUrl: string | null = null;

      const stockInput = form.querySelector<HTMLInputElement>('input[name="stock_count"]');
      const priceInput = form.querySelector<HTMLInputElement>('input[name="price_per_kg"]');
      const availableInput = form.querySelector<HTMLInputElement>('input[name="is_available"]');
      const photoInput = form.querySelector<HTMLInputElement>('input[name="image_file"]');
      const resetPhotoBtn = form.querySelector<HTMLButtonElement>('[data-reset-photo]');
      const thumbWrap = form.querySelector<HTMLElement>('[data-thumb-wrap]');
      const imageHint = form.querySelector<HTMLElement>('[data-image-hint]');
      const toggleLabel = form.querySelector<HTMLElement>('.toggle-label');
      const pricePreview = form.querySelector<HTMLElement>('[data-price-preview]');
      const feedbackEl = form.querySelector<HTMLElement>('[data-row-feedback]');
      const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]');

      const clearPendingPhoto = (restoreSavedThumb: boolean): void => {
        if (previewObjectUrl) {
          URL.revokeObjectURL(previewObjectUrl);
          activePreviewUrls.delete(previewObjectUrl);
          previewObjectUrl = null;
        }
        pendingFile = null;
        if (photoInput) photoInput.value = '';
        if (resetPhotoBtn) resetPhotoBtn.hidden = true;
        if (thumbWrap) {
          thumbWrap.classList.remove('has-preview');
          if (restoreSavedThumb) {
            thumbWrap.innerHTML = renderThumbMarkup(savedImageUrl, varietyName);
          }
        }
        if (imageHint) {
          imageHint.textContent = DEFAULT_IMAGE_HINT;
          imageHint.classList.remove('is-error');
        }
      };

      photoInput?.addEventListener('change', () => {
        const file = photoInput.files?.[0];
        if (!file) return;

        if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
          clearPendingPhoto(true);
          if (imageHint) {
            imageHint.textContent = 'Format harus JPG, PNG, atau WebP.';
            imageHint.classList.add('is-error');
          }
          showToast('Format foto harus JPG, PNG, atau WebP.', 'error');
          return;
        }

        if (file.size <= 0 || file.size > MAX_IMAGE_SIZE_BYTES) {
          clearPendingPhoto(true);
          if (imageHint) {
            imageHint.textContent = 'Ukuran foto maksimal 5 MB.';
            imageHint.classList.add('is-error');
          }
          showToast('Ukuran foto maksimal 5 MB.', 'error');
          return;
        }

        if (previewObjectUrl) {
          URL.revokeObjectURL(previewObjectUrl);
          activePreviewUrls.delete(previewObjectUrl);
        }

        pendingFile = file;
        previewObjectUrl = URL.createObjectURL(file);
        activePreviewUrls.add(previewObjectUrl);

        if (thumbWrap) {
          thumbWrap.innerHTML = renderThumbMarkup(previewObjectUrl, varietyName);
          thumbWrap.classList.add('has-preview');
        }
        if (resetPhotoBtn) resetPhotoBtn.hidden = false;
        if (imageHint) {
          const sizeLabel = (file.size / (1024 * 1024)).toFixed(2);
          imageHint.textContent = `Preview baru: ${file.name} (${sizeLabel} MB) — klik Simpan Perubahan.`;
          imageHint.classList.remove('is-error');
        }
        if (feedbackEl) feedbackEl.hidden = true;
      });

      resetPhotoBtn?.addEventListener('click', () => {
        clearPendingPhoto(true);
      });

      priceInput?.addEventListener('input', () => {
        if (!pricePreview) return;
        const numeric = Math.max(0, Number.parseInt(priceInput.value, 10) || 0);
        pricePreview.textContent = `${formatRupiah(numeric)} / kg`;
      });

      availableInput?.addEventListener('change', () => {
        if (!toggleLabel) return;
        toggleLabel.textContent = availableInput.checked ? 'Tersedia' : 'Habis';
      });

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!stockInput || !priceInput || !availableInput || !submitBtn || !feedbackEl) return;

        const stock_count = Number.parseInt(stockInput.value, 10);
        const price_per_kg = Number.parseInt(priceInput.value, 10);
        const is_available = availableInput.checked;

        if (!Number.isFinite(stock_count) || stock_count < 0) {
          feedbackEl.textContent = 'Stok harus 0 atau lebih.';
          feedbackEl.className = 'admin-row-feedback is-error';
          feedbackEl.hidden = false;
          return;
        }

        if (!Number.isFinite(price_per_kg) || price_per_kg < 0) {
          feedbackEl.textContent = 'Harga harus 0 atau lebih.';
          feedbackEl.className = 'admin-row-feedback is-error';
          feedbackEl.hidden = false;
          return;
        }

        const hadNewPhoto = Boolean(pendingFile);
        submitBtn.disabled = true;
        if (photoInput) photoInput.disabled = true;
        if (resetPhotoBtn) resetPhotoBtn.disabled = true;
        feedbackEl.hidden = true;

        try {
          let uploadedImageUrl: string | undefined;

          if (pendingFile) {
            submitBtn.textContent = 'Mengunggah foto...';
            uploadedImageUrl = await uploadDurianImage(varietyId, pendingFile);
          }

          submitBtn.textContent = 'Menyimpan...';
          const updated = await updateDurianVariety(varietyId, {
            stock_count,
            price_per_kg,
            is_available,
            ...(uploadedImageUrl ? { image_url: uploadedImageUrl } : {}),
          });

          stockInput.value = String(updated.stockCount);
          priceInput.value = String(updated.pricePerKg);
          availableInput.checked = updated.isAvailable;
          if (toggleLabel) {
            toggleLabel.textContent = updated.isAvailable ? 'Tersedia' : 'Habis';
          }
          if (pricePreview) {
            pricePreview.textContent = `${formatRupiah(updated.pricePerKg)} / kg`;
          }

          if (hadNewPhoto) {
            savedImageUrl = updated.imageUrl;
            form.dataset.currentImage = updated.imageUrl;
            clearPendingPhoto(true);
          }

          feedbackEl.textContent = hadNewPhoto
            ? 'Foto & data tersimpan ✓'
            : 'Perubahan tersimpan ✓';
          feedbackEl.className = 'admin-row-feedback is-success';
          feedbackEl.hidden = false;
          showToast(
            hadNewPhoto
              ? `Foto dan data ${updated.name} berhasil diperbarui.`
              : `${updated.name} berhasil diperbarui.`,
            'success'
          );
        } catch (err) {
          const message =
            err instanceof Error ? err.message : `Gagal memperbarui ${varietyId}.`;
          feedbackEl.textContent = message;
          feedbackEl.className = 'admin-row-feedback is-error';
          feedbackEl.hidden = false;
          showToast(message, 'error');
        } finally {
          submitBtn.disabled = false;
          if (photoInput) photoInput.disabled = false;
          if (resetPhotoBtn) resetPhotoBtn.disabled = false;
          submitBtn.textContent = 'Simpan Perubahan';
        }
      });
    });
  }

  const { data, error } = await client.auth.getSession();

  if (error || !data.session) {
    renderLoginView(error?.message ?? '');
    return;
  }

  await renderDashboardView(data.session.user.email ?? 'Admin');
}
