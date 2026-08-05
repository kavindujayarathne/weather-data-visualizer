import { format, parseISO } from 'date-fns';

export function fmtNum(value: number | null | undefined, dp = 1): string {
  if (value == null || !isFinite(value)) return '--';
  return value.toFixed(dp);
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '--';
  try {
    return format(parseISO(iso), 'd MMM yyyy');
  } catch {
    return '--';
  }
}

export function fmtDateShort(iso: string | null | undefined): string {
  if (!iso) return '--';
  try {
    return format(parseISO(iso), 'd MMM');
  } catch {
    return '--';
  }
}

export function fmtMonth(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    return format(parseISO(iso), 'MMM yyyy');
  } catch {
    return '';
  }
}
