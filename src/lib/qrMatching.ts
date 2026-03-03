import { Employee } from '@/types';

/**
 * Normalize a scanned QR value for matching:
 * trim, remove invisible chars, uppercase.
 */
export function normalizeQRValue(raw: string): string {
  return raw
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '') // invisible chars
    .replace(/\s*-\s*/g, ' ') // normalize " - " separators to space
    .replace(/\s+/g, ' ') // collapse multiple spaces
    .trim()
    .toUpperCase();
}

/**
 * Extract only digits from a string (fallback matching).
 */
function digitsOnly(s: string): string {
  return s.replace(/\D/g, '');
}

export interface MatchResult {
  employee: Employee | undefined;
  method: 'qrCode' | 'registration' | 'digits' | 'partial' | 'none';
  normalizedValue: string;
}

/**
 * Multi-strategy employee lookup from a scanned QR value.
 */
export function findEmployeeByQR(raw: string, employees: Employee[]): MatchResult {
  const normalized = normalizeQRValue(raw);
  
  // 1. Exact match on qrCode (normalized)
  let emp = employees.find(e => normalizeQRValue(e.qrCode) === normalized);
  if (emp) return { employee: emp, method: 'qrCode', normalizedValue: normalized };

  // 2. Match "NAME REGISTRATION" combination (normalized)
  emp = employees.find(e => {
    const combo = normalizeQRValue(`${e.name} ${e.registration}`);
    return combo === normalized;
  });
  if (emp) return { employee: emp, method: 'qrCode', normalizedValue: normalized };

  // 3. Exact match on registration (normalized)
  emp = employees.find(e => normalizeQRValue(e.registration) === normalized);
  if (emp) return { employee: emp, method: 'registration', normalizedValue: normalized };

  // 3. Digits-only fallback
  const digits = digitsOnly(normalized);
  if (digits.length >= 3) {
    emp = employees.find(e => digitsOnly(e.registration) === digits);
    if (emp) return { employee: emp, method: 'digits', normalizedValue: normalized };
  }

  // 4. Partial / contains
  emp = employees.find(e => 
    normalized.includes(normalizeQRValue(e.registration)) || 
    normalizeQRValue(e.registration).includes(normalized)
  );
  if (emp) return { employee: emp, method: 'partial', normalizedValue: normalized };

  return { employee: undefined, method: 'none', normalizedValue: normalized };
}
