import type { AccountType, GoalStatus, TransactionType } from '../types/api';

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: number, currency = 'IDR'): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = rupiahFormatter.format(abs);
  const prefix = currency === 'IDR' ? 'Rp ' : `${currency} `;
  return amount < 0 ? `-${prefix}${formatted}` : `${prefix}${formatted}`;
}

export function formatCompactRupiah(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${Math.round(abs / 1_000)} rb`;
  }
  return formatRupiah(amount);
}

const MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatDateId(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '-';
  const day = String(d.getDate()).padStart(2, '0');
  const month = MONTHS_ID[d.getMonth()];
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatDateTimeInput(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function maskAccountId(id: string): string {
  const clean = id.replace(/-/g, '').toUpperCase();
  return `•••• ${clean.slice(-4)}`;
}

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  BANK: 'Bank',
  E_WALLET: 'Dompet Digital',
  CASH: 'Tunai',
  INVESTMENT: 'Investasi',
  SAVINGS: 'Tabungan',
};

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  INCOME: 'Pemasukan',
  EXPENSE: 'Pengeluaran',
  TRANSFER: 'Transfer',
  SAVING: 'Tabungan',
};

export const GOAL_STATUS_LABELS: Record<GoalStatus, string> = {
  IN_PROGRESS: 'Berjalan',
  COMPLETED: 'Tercapai',
  CANCELLED: 'Dibatalkan',
};

export const DEFAULT_CATEGORIES: Record<TransactionType, string[]> = {
  INCOME: ['Gaji', 'Bonus', 'Freelance', 'Investasi', 'Hadiah', 'Lainnya'],
  EXPENSE: ['Makan & Minum', 'Belanja Harian', 'Transportasi', 'Tagihan & Utilitas', 'Kesehatan', 'Hiburan', 'Pendidikan', 'Lainnya'],
  TRANSFER: ['Pindah Dana', 'Top Up Dompet', 'Lainnya'],
  SAVING: ['Dana Darurat', 'Tabungan & Goal', 'Investasi Rutin'],
};
