/** 十六进制地址工具：统一大写 0x 前缀，供内存舞台与测试共用。 */

export function parseHexAddress(address: string): number {
  const cleaned = address.trim().replace(/^0x/i, '');
  const value = Number.parseInt(cleaned, 16);
  return Number.isFinite(value) ? value : 0;
}

export function formatHexAddress(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
  return `0x${safe.toString(16).toUpperCase()}`;
}

/** 地址公式：base + index * size。 */
export function hexAddress(base: string | number, index = 0, size = 4): string {
  const baseValue = typeof base === 'number' ? base : parseHexAddress(base);
  return formatHexAddress(baseValue + index * size);
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US');
}
