import { Employee } from '@/types';

/**
 * Remove accents/diacritics from a string.
 */
function removeAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Normalize a scanned QR value for matching:
 * trim, remove invisible chars, remove accents, uppercase.
 */
export function normalizeQRValue(raw: string): string {
  return removeAccents(
    raw
      .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '') // invisible chars
      .replace(/["'""''`]/g, '') // remove quotes
      .replace(/[_\-–—]/g, ' ') // normalize underscores, hyphens, dashes to space
      .replace(/\s+/g, ' ') // collapse multiple spaces
      .trim()
  ).toUpperCase();
}

/**
 * Extract only digits from a string (fallback matching).
 */
function digitsOnly(s: string): string {
  return s.replace(/\D/g, '');
}

/**
 * Extract all numeric substrings from a value.
 */
function extractAllNumbers(s: string): string[] {
  return s.match(/\d+/g) || [];
}

/**
 * Try to extract a path/query number from a URL-like string.
 * E.g. "https://site.com/aluno/232" → "232"
 */
function extractNumberFromURL(s: string): string | null {
  // Check if it looks like a URL
  if (s.includes('://') || s.includes('www.') || s.includes('.com')) {
    const numbers = extractAllNumbers(s);
    // Return the last meaningful number (likely the ID)
    if (numbers.length > 0) {
      return numbers[numbers.length - 1];
    }
  }
  return null;
}

/**
 * Split a value into text part and numeric part.
 * E.g. "LUCAS ISRAEL 328" → { text: "LUCAS ISRAEL", numbers: "328" }
 */
function splitTextAndNumbers(s: string): { text: string; numbers: string } {
  // Find the last group of digits
  const match = s.match(/^(.*?)\s*(\d+)\s*$/);
  if (match) {
    return { text: match[1].trim(), numbers: match[2] };
  }
  // Try first group of digits
  const match2 = s.match(/^(\d+)\s+(.*)$/);
  if (match2) {
    return { text: match2[2].trim(), numbers: match2[1] };
  }
  return { text: s, numbers: '' };
}

export interface MatchResult {
  employee: Employee | undefined;
  method: 'qrCode' | 'registration' | 'digits' | 'partial' | 'nameReg' | 'url' | 'none';
  normalizedValue: string;
  strategies?: string[];
}

/**
 * Multi-strategy employee lookup from a scanned QR value.
 */
export function findEmployeeByQR(raw: string, employees: Employee[]): MatchResult {
  const normalized = normalizeQRValue(raw);
  const strategies: string[] = [];

  // 1. Exact match on qrCode (normalized)
  let emp = employees.find(e => normalizeQRValue(e.qrCode) === normalized);
  strategies.push(`1-qrCode: ${emp ? '✓' : '✗'}`);
  if (emp) return { employee: emp, method: 'qrCode', normalizedValue: normalized, strategies };

  // 2. Match "NAME REGISTRATION" combination (normalized)
  emp = employees.find(e => {
    const combo = normalizeQRValue(`${e.name} ${e.registration}`);
    return combo === normalized;
  });
  strategies.push(`2-combo: ${emp ? '✓' : '✗'}`);
  if (emp) return { employee: emp, method: 'qrCode', normalizedValue: normalized, strategies };

  // 3. Exact match on registration (normalized)
  emp = employees.find(e => normalizeQRValue(e.registration) === normalized);
  strategies.push(`3-reg: ${emp ? '✓' : '✗'}`);
  if (emp) return { employee: emp, method: 'registration', normalizedValue: normalized, strategies };

  // 4. Name+Registration split: extract text and number parts, match separately
  const { text: scannedText, numbers: scannedNumbers } = splitTextAndNumbers(normalized);
  if (scannedNumbers && scannedText) {
    emp = employees.find(e => {
      const empReg = normalizeQRValue(e.registration);
      const empName = normalizeQRValue(e.name);
      const regMatch = empReg === scannedNumbers || digitsOnly(empReg) === scannedNumbers;
      const nameMatch = scannedText.includes(empName) || empName.includes(scannedText);
      return regMatch && nameMatch;
    });
    strategies.push(`4-nameReg(text="${scannedText}",num="${scannedNumbers}"): ${emp ? '✓' : '✗'}`);
    if (emp) return { employee: emp, method: 'nameReg', normalizedValue: normalized, strategies };

    // 4b. Registration only match when split succeeds
    emp = employees.find(e => {
      const empReg = digitsOnly(e.registration);
      return empReg === scannedNumbers;
    });
    strategies.push(`4b-regOnly(num="${scannedNumbers}"): ${emp ? '✓' : '✗'}`);
    if (emp) return { employee: emp, method: 'registration', normalizedValue: normalized, strategies };
  }

  // 4c. Partial name match (first word of scanned text matches first word of employee name + reg matches)
  if (scannedNumbers) {
    emp = employees.find(e => {
      const empReg = digitsOnly(e.registration);
      if (empReg !== scannedNumbers) return false;
      // If registration matches, that's enough
      return true;
    });
    strategies.push(`4c-anyRegMatch(num="${scannedNumbers}"): ${emp ? '✓' : '✗'}`);
    if (emp) return { employee: emp, method: 'registration', normalizedValue: normalized, strategies };
  }

  // 5. Digits-only fallback (threshold reduced to 1 digit)
  const digits = digitsOnly(normalized);
  if (digits.length >= 1) {
    emp = employees.find(e => digitsOnly(e.registration) === digits);
    strategies.push(`5-digits("${digits}"): ${emp ? '✓' : '✗'}`);
    if (emp) return { employee: emp, method: 'digits', normalizedValue: normalized, strategies };
  }

  // 6. URL extraction strategy
  const urlNumber = extractNumberFromURL(raw);
  if (urlNumber) {
    emp = employees.find(e => digitsOnly(e.registration) === urlNumber);
    strategies.push(`6-url(num="${urlNumber}"): ${emp ? '✓' : '✗'}`);
    if (emp) return { employee: emp, method: 'url', normalizedValue: normalized, strategies };
  }

  // 7. Any numeric substring match
  const allNumbers = extractAllNumbers(normalized);
  if (allNumbers.length > 0) {
    for (const num of allNumbers) {
      emp = employees.find(e => digitsOnly(e.registration) === num);
      if (emp) {
        strategies.push(`7-anyNum("${num}"): ✓`);
        return { employee: emp, method: 'digits', normalizedValue: normalized, strategies };
      }
    }
    strategies.push(`7-anyNum(${allNumbers.join(',')}): ✗`);
  }

  // 8. Partial / contains
  emp = employees.find(e => 
    normalized.includes(normalizeQRValue(e.registration)) || 
    normalizeQRValue(e.registration).includes(normalized)
  );
  strategies.push(`8-partial: ${emp ? '✓' : '✗'}`);
  if (emp) return { employee: emp, method: 'partial', normalizedValue: normalized, strategies };

  return { employee: undefined, method: 'none', normalizedValue: normalized, strategies };
}
