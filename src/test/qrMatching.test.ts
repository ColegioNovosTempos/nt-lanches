import { describe, it, expect } from 'vitest';
import { findEmployeeByQR, normalizeQRValue } from '@/lib/qrMatching';
import { Employee } from '@/types';

const mockEmployees: Employee[] = [
  {
    id: '1',
    name: 'Heloisa de Almeida Reda',
    registration: '232',
    department: 'Geral',
    qrCode: 'Heloisa de Almeida Reda 232',
    canWithdraw: true,
    allowedPeriods: ['morning', 'afternoon'],
    unit: 'Betim',
    createdAt: new Date(),
  },
  {
    id: '2',
    name: 'Júlio Cezar Silva Vargas',
    registration: '118',
    department: 'Geral',
    qrCode: 'Júlio Cezar Silva Vargas 118',
    canWithdraw: true,
    allowedPeriods: ['morning', 'afternoon'],
    unit: 'Betim',
    createdAt: new Date(),
  },
];

describe('normalizeQRValue', () => {
  it('normalizes underscores to spaces', () => {
    expect(normalizeQRValue('Heloisa_de_Almeida_Reda_232')).toBe('HELOISA DE ALMEIDA REDA 232');
  });
  it('normalizes dash separator', () => {
    expect(normalizeQRValue('Heloisa de Almeida Reda - 232')).toBe('HELOISA DE ALMEIDA REDA 232');
  });
  it('removes accents', () => {
    expect(normalizeQRValue('Júlio Cezar')).toBe('JULIO CEZAR');
  });
});

describe('findEmployeeByQR', () => {
  // Format: Name_Registration (underscores)
  it('matches underscore format: Heloisa_de_Almeida_Reda_232', () => {
    const result = findEmployeeByQR('Heloisa_de_Almeida_Reda_232', mockEmployees);
    expect(result.employee).toBeDefined();
    expect(result.employee?.registration).toBe('232');
  });

  it('matches underscore format: Júlio_Cezar_Silva_Vargas_118', () => {
    const result = findEmployeeByQR('Júlio_Cezar_Silva_Vargas_118', mockEmployees);
    expect(result.employee).toBeDefined();
    expect(result.employee?.registration).toBe('118');
  });

  // Format: Name - Registration (dash)
  it('matches dash format: Heloisa de Almeida Reda - 232', () => {
    const result = findEmployeeByQR('Heloisa de Almeida Reda - 232', mockEmployees);
    expect(result.employee).toBeDefined();
    expect(result.employee?.registration).toBe('232');
  });

  // Format: just registration number
  it('matches registration only: 232', () => {
    const result = findEmployeeByQR('232', mockEmployees);
    expect(result.employee).toBeDefined();
    expect(result.employee?.registration).toBe('232');
  });

  it('matches registration only: 118', () => {
    const result = findEmployeeByQR('118', mockEmployees);
    expect(result.employee).toBeDefined();
    expect(result.employee?.registration).toBe('118');
  });

  // Format: Name Registration (space)
  it('matches space format: Heloisa de Almeida Reda 232', () => {
    const result = findEmployeeByQR('Heloisa de Almeida Reda 232', mockEmployees);
    expect(result.employee).toBeDefined();
    expect(result.employee?.registration).toBe('232');
  });

  // With accents
  it('matches with accents: Júlio_Cezar_Silva_Vargas_118', () => {
    const result = findEmployeeByQR('Julio_Cezar_Silva_Vargas_118', mockEmployees);
    expect(result.employee).toBeDefined();
    expect(result.employee?.registration).toBe('118');
  });

  // URL format
  it('matches URL format', () => {
    const result = findEmployeeByQR('https://example.com/employee/232', mockEmployees);
    expect(result.employee).toBeDefined();
    expect(result.employee?.registration).toBe('232');
  });

  it('does not match an empty QR value', () => {
    expect(findEmployeeByQR('   ', mockEmployees).employee).toBeUndefined();
  });

  it('does not partially match a registration', () => {
    expect(findEmployeeByQR('23', mockEmployees).employee).toBeUndefined();
  });

  it('does not match unrelated text', () => {
    expect(findEmployeeByQR('QR SEM CADASTRO', mockEmployees).employee).toBeUndefined();
  });
});
