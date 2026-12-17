export function formatPrice(n: number): string {
  return `${(Number(n) || 0).toLocaleString('vi-VN')} đ`;
}

export function formatPhone(tel: string): string {
  return tel.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');
}

export function normalizeSearch(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
