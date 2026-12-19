const bahtFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 0,
});

const bahtPreciseFormatter = new Intl.NumberFormat("th-TH", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatNumber(value: number): string {
  return bahtFormatter.format(Math.round(value));
}

export function formatBaht(value: number): string {
  return `${formatNumber(value)} บาท`;
}

export function formatBahtPerMonth(value: number): string {
  return `${formatNumber(value)} บาท/เดือน`;
}

export function formatBahtRange(min: number, max: number): string {
  if (Math.round(min) === Math.round(max)) return formatBaht(min);
  return `${formatNumber(min)} – ${formatNumber(max)} บาท`;
}

export function formatPercent(ratio: number): string {
  return `${bahtPreciseFormatter.format(ratio * 100)}%`;
}

export function parseMoneyInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return 0;
  return Number.parseInt(digits, 10);
}

export function formatMoneyInput(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "";
  return formatNumber(value);
}
