import type { DurianVariety, HarvestSummary } from '../types/durian';

const STORAGE_URL = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/durian_images`;

export const AGROWISATA_IMAGE = `${STORAGE_URL}/pohon_durian.jpeg`;

export const FARM_CONFIG = {
  name: 'Cermo Farm',
  waNumber: '6281357575053', // Ganti dengan nomor WhatsApp asli (format internasional tanpa +)
  address: 'Jl Sumberpang Dusun Kenongo RT 12 RW 03 Sumbersuko Wagir Malang',
  hours: 'Setiap hari, 08.00 - 17.00 WIB',
  mapsUrl: 'https://maps.app.goo.gl/twQ4PEDrVtnJLSjv8',
  instagramUrl: 'https://instagram.com/',
  tiktokUrl: 'https://tiktok.com/',
} as const;

export const harvestSummary: HarvestSummary = {
  status: 'PANEN RAYA',
  lastUpdated: '2026-12-29T07:00:00+07:00',
  notes:
    'Semua buah jatuh pohon pagi ini. Disarankan reservasi sebelum siang agar dapat memilih butir terbaik langsung dari kebun.',
};

export const durianVarieties: DurianVariety[] = [
  {
    id: 'musang-king',
    name: 'Musang King',
    tasteProfile: 'Manis legit, pahit tipis, creamy',
    pricePerKg: 280000,
    stockCount: 18,
    isAvailable: true,
    imageUrl: `${STORAGE_URL}/hero-musang-king.webp`,
    description:
      'Primadona kebun dengan daging kuning kunyit yang pulen, biji kempes, dan perpaduan manis legit dengan hint pahit elegan.',
  },
  {
    id: 'bawor',
    name: 'Durian Bawor',
    tasteProfile: 'Manis pekat, tekstur lembut, aroma kuat',
    pricePerKg: 145000,
    stockCount: 12,
    isAvailable: true,
    imageUrl: `${STORAGE_URL}/durian-bawor.webp`,
    description:
      'Ukuran buah besar berdaging tebal warna oranye keemasan. Rasa manis pekat memanjakan lidah dengan aroma khas yang menggoda.',
  },
  {
    id: 'lokal-malang',
    name: 'Durian Lokal Malang',
    tasteProfile: 'Manis segar, daging tebal, khas kebun',
    pricePerKg: 85000,
    stockCount: 25,
    isAvailable: true,
    imageUrl: `${STORAGE_URL}/durian-lokal-malang.webp`,
    description:
      'Warisan kebun kaki gunung Malang dengan karakter manis segar, sedikit berserat lembut, dan cita rasa klasik yang ramah di kantong.',
  },
];
