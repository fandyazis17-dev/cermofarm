import { durianVarieties as mockVarieties, harvestSummary as mockSummary } from '../data/mockDurian';
import { supabase } from './supabase';
import type { DurianVariety, HarvestStatus, HarvestSummary } from '../types/durian';

interface HarvestSummaryRow {
  id: string | number;
  status: string;
  notes: string | null;
  last_updated: string;
}

interface DurianVarietyRow {
  id: string;
  name: string;
  taste_profile: string;
  price_per_kg: number;
  stock_count: number;
  is_available: boolean;
  image_url: string | null;
  description: string | null;
  sort_order?: number | null;
}

export interface HarvestDataResult {
  summary: HarvestSummary;
  varieties: DurianVariety[];
  isFallback: boolean;
}

export interface UpdateDurianVarietyPayload {
  stock_count: number;
  price_per_kg: number;
  is_available: boolean;
  image_url?: string;
}

const STORAGE_BUCKET = 'durian_images';
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

let cachedSummaryId: string | number | null = null;

function mapSummaryRow(row: HarvestSummaryRow): HarvestSummary {
  cachedSummaryId = row.id;
  return {
    id: row.id,
    status: row.status as HarvestStatus,
    lastUpdated: row.last_updated,
    notes: row.notes ?? '',
  };
}

function mapVarietyRow(row: DurianVarietyRow): DurianVariety {
  return {
    id: row.id,
    name: row.name,
    tasteProfile: row.taste_profile ?? '',
    pricePerKg: Number(row.price_per_kg) || 0,
    stockCount: Number(row.stock_count) || 0,
    isAvailable: Boolean(row.is_available),
    imageUrl: row.image_url ?? '',
    description: row.description ?? '',
    sortOrder: row.sort_order ?? undefined,
  };
}

function getFallbackData(): HarvestDataResult {
  return {
    summary: { ...mockSummary },
    varieties: mockVarieties.map((item) => ({ ...item })),
    isFallback: true,
  };
}

export async function fetchHarvestData(): Promise<HarvestDataResult> {
  if (!supabase) {
    console.warn('Supabase belum dikonfigurasi. Menggunakan data fallback lokal.');
    return getFallbackData();
  }

  try {
    const [summaryRes, varietiesRes] = await Promise.all([
      supabase
        .from('harvest_summary')
        .select('id, status, notes, last_updated')
        .order('last_updated', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('durian_varieties')
        .select('id, name, taste_profile, price_per_kg, stock_count, is_available, image_url, description, sort_order')
        .order('sort_order', { ascending: true }),
    ]);

    if (summaryRes.error || varietiesRes.error) {
      console.warn(
        'Gagal mengambil data dari Supabase, menggunakan data fallback lokal:',
        summaryRes.error ?? varietiesRes.error
      );
      return getFallbackData();
    }

    const summary = summaryRes.data
      ? mapSummaryRow(summaryRes.data as HarvestSummaryRow)
      : { ...mockSummary };

    const varieties =
      Array.isArray(varietiesRes.data) && varietiesRes.data.length > 0
        ? (varietiesRes.data as DurianVarietyRow[]).map(mapVarietyRow)
        : mockVarieties.map((item) => ({ ...item }));

    return {
      summary,
      varieties,
      isFallback: !summaryRes.data && (!varietiesRes.data || varietiesRes.data.length === 0),
    };
  } catch (error) {
    console.warn('Koneksi ke Supabase gagal, menggunakan data fallback lokal:', error);
    return getFallbackData();
  }
}

export async function updateHarvestSummary(
  status: HarvestStatus,
  notes: string
): Promise<HarvestSummary> {
  if (!supabase) {
    throw new Error('Supabase belum dikonfigurasi. Periksa file .env Anda.');
  }

  const lastUpdated = new Date().toISOString();
  let targetId = cachedSummaryId;

  if (targetId === null) {
    const existingRes = await supabase
      .from('harvest_summary')
      .select('id')
      .order('last_updated', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingRes.error) {
      throw new Error(`Gagal memeriksa data status kebun: ${existingRes.error.message}`);
    }

    targetId = existingRes.data?.id ?? null;
  }

  const query =
    targetId !== null
      ? supabase
          .from('harvest_summary')
          .update({
            status,
            notes: notes.trim(),
            last_updated: lastUpdated,
          })
          .eq('id', targetId)
          .select('id, status, notes, last_updated')
          .single()
      : supabase
          .from('harvest_summary')
          .insert({
            status,
            notes: notes.trim(),
            last_updated: lastUpdated,
          })
          .select('id, status, notes, last_updated')
          .single();

  const { data, error } = await query;

  if (error || !data) {
    throw new Error(error?.message || 'Gagal memperbarui status kebun di database.');
  }

  return mapSummaryRow(data as HarvestSummaryRow);
}

export async function uploadDurianImage(durianId: string, file: File): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase belum dikonfigurasi. Periksa file .env Anda.');
  }

  const ext = ALLOWED_IMAGE_EXTENSIONS[file.type];
  if (!ext) {
    throw new Error('Format foto tidak didukung. Gunakan file JPG, PNG, atau WebP.');
  }

  if (file.size <= 0 || file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error('Ukuran foto maksimal 5 MB.');
  }

  const safeId = durianId.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'durian';
  const fileName = `${safeId}-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(fileName, file, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Gagal mengunggah foto ke Storage: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(fileName);
  if (!data?.publicUrl) {
    throw new Error('Foto berhasil diunggah, tetapi gagal mengambil URL publiknya.');
  }

  return data.publicUrl;
}

export async function updateDurianVariety(
  id: string,
  payload: UpdateDurianVarietyPayload
): Promise<DurianVariety> {
  if (!supabase) {
    throw new Error('Supabase belum dikonfigurasi. Periksa file .env Anda.');
  }

  const sanitizedPayload: {
    stock_count: number;
    price_per_kg: number;
    is_available: boolean;
    image_url?: string;
  } = {
    stock_count: Math.max(0, Math.round(Number(payload.stock_count) || 0)),
    price_per_kg: Math.max(0, Math.round(Number(payload.price_per_kg) || 0)),
    is_available: Boolean(payload.is_available),
  };

  if (typeof payload.image_url === 'string' && payload.image_url.trim() !== '') {
    sanitizedPayload.image_url = payload.image_url.trim();
  }

  const { data, error } = await supabase
    .from('durian_varieties')
    .update(sanitizedPayload)
    .eq('id', id)
    .select('id, name, taste_profile, price_per_kg, stock_count, is_available, image_url, description, sort_order')
    .single();

  if (error || !data) {
    throw new Error(error?.message || `Gagal memperbarui varietas "${id}" di database.`);
  }

  return mapVarietyRow(data as DurianVarietyRow);
}
