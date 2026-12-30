import { FARM_CONFIG } from '../data/mockDurian';
import type { BookingPayload, DurianVariety } from '../types/durian';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatVisitDate(dateStr: string): string {
  if (!dateStr) return 'Menyesuaikan konfirmasi';

  const parsed = new Date(`${dateStr}T00:00:00+07:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;

  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parsed);
}

export function buildWhatsAppMessage(
  payload: BookingPayload,
  variety: DurianVariety,
  farmName: string = FARM_CONFIG.name
): string {
  const estimateLine =
    payload.unit === 'Kg'
      ? `*Estimasi Harga:* ${formatRupiah(variety.pricePerKg * payload.quantity)}`
      : `*Harga Acuan:* ${formatRupiah(variety.pricePerKg)} / kg`;

  return [
    `Halo, saya ingin memesan durian dari ${farmName}.`,
    '',
    `*Nama:* ${payload.customerName}`,
    `*Jenis Durian:* ${variety.name}`,
    `*Jumlah:* ${payload.quantity} ${payload.unit}`,
    `*Metode:* ${payload.method}`,
    `*Rencana Tanggal:* ${formatVisitDate(payload.visitDate)}`,
    estimateLine,
    '',
    'Mohon konfirmasi ketersediaan stok dan total harganya. Terima kasih.',
  ].join('\n');
}

export function createWhatsAppOrderUrl(
  payload: BookingPayload,
  variety: DurianVariety,
  waNumber: string = FARM_CONFIG.waNumber,
  farmName: string = FARM_CONFIG.name
): string {
  const message = buildWhatsAppMessage(payload, variety, farmName);
  return `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
}
