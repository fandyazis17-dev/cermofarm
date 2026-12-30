export type OrderUnit = 'Butir' | 'Kg';

export type OrderMethod = 'Ambil di Kebun' | 'Kirim Kurir' | 'Makan di Tempat';

export type HarvestStatus =
  | 'PANEN RAYA'
  | 'STOK TERBATAS'
  | 'PRE-ORDER'
  | 'SEDANG HABIS'
  | 'BELUM PANEN';

export interface DurianVariety {
  id: string;
  name: string;
  tasteProfile: string;
  pricePerKg: number;
  stockCount: number;
  isAvailable: boolean;
  imageUrl: string;
  description: string;
  sortOrder?: number;
}

export interface HarvestSummary {
  id?: string | number;
  status: HarvestStatus;
  lastUpdated: string;
  notes: string;
}

export interface BookingPayload {
  customerName: string;
  durianId: string;
  quantity: number;
  unit: OrderUnit;
  method: OrderMethod;
  visitDate: string;
}
