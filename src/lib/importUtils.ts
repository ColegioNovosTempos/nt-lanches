import * as XLSX from 'xlsx';
import { Employee } from '@/types';

export interface ImportedRow {
  name: string;
  registration: string;
  department: string;
}

export interface ImportResult {
  validRows: ImportedRow[];
  duplicateRows: ImportedRow[];
  invalidRows: { row: number; data: string; reason: string }[];
}

// Normalize column names to match expected fields
function normalizeColumnName(col: string): string {
  const normalized = col.toLowerCase().trim().replace(/[_\s]+/g, '');
  
  const nameAliases = ['nome', 'name', 'funcionario', 'funcionário', 'empregado'];
  const registrationAliases = ['matricula', 'matrícula', 'registration', 'registro', 'id', 'código', 'codigo', 'codchaveemail', 'cod_chave_email', 'codigo_chave', 'primaref'];
  const departmentAliases = ['departamento', 'department', 'setor', 'área', 'area', 'seção', 'secao', 'cidade', 'bairro'];
  
  if (nameAliases.includes(normalized)) return 'name';
  if (registrationAliases.includes(normalized)) return 'registration';
  if (departmentAliases.includes(normalized)) return 'department';
  
  return normalized;
}

// Parse Excel/CSV file
export async function parseExcelFile(file: File): Promise<ImportedRow[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);
        
        const rows = jsonData.map((row) => {
          const normalized: Record<string, string> = {};
          
          Object.entries(row).forEach(([key, value]) => {
            const normalizedKey = normalizeColumnName(key);
            normalized[normalizedKey] = String(value || '').trim();
          });
          
          // Use city or neighborhood as department if no explicit department
          const department = normalized.department || normalized.cidade || normalized.bairro || 'NT Lanches';
          
          return {
            name: normalized.name || '',
            registration: normalized.registration || '',
            department: department,
          };
        });
        
        resolve(rows);
      } catch (error) {
        reject(new Error('Erro ao processar arquivo. Verifique se é um arquivo Excel/CSV válido.'));
      }
    };
    
    reader.onerror = () => reject(new Error('Erro ao ler arquivo.'));
    reader.readAsArrayBuffer(file);
  });
}

// Parse pasted text (tab or comma separated)
export function parsePastedText(text: string): ImportedRow[] {
  const lines = text.trim().split('\n').filter(line => line.trim());
  
  if (lines.length === 0) return [];
  
  // Detect delimiter (tab or comma)
  const firstLine = lines[0];
  const delimiter = firstLine.includes('\t') ? '\t' : ',';
  
  // Try to detect if first row is header
  const firstRow = firstLine.split(delimiter).map(col => col.trim());
  const isHeader = firstRow.some(col => {
    const normalized = normalizeColumnName(col);
    return ['name', 'registration', 'department'].includes(normalized);
  });
  
  let headers: string[];
  let dataLines: string[];
  
  if (isHeader) {
    headers = firstRow.map(normalizeColumnName);
    dataLines = lines.slice(1);
  } else {
    // Assume order: name, registration, department
    headers = ['name', 'registration', 'department'];
    dataLines = lines;
  }
  
  return dataLines.map(line => {
    const values = line.split(delimiter).map(val => val.trim());
    const row: ImportedRow = { name: '', registration: '', department: '' };
    
    headers.forEach((header, index) => {
      if (header === 'name') row.name = values[index] || '';
      if (header === 'registration') row.registration = values[index] || '';
      if (header === 'department') row.department = values[index] || '';
    });
    
    return row;
  });
}

// Validate and process imported rows
export function validateImportedRows(
  rows: ImportedRow[],
  existingEmployees: Employee[]
): ImportResult {
  const existingRegistrations = new Set(existingEmployees.map(e => e.registration));
  const seenRegistrations = new Set<string>();
  
  const validRows: ImportedRow[] = [];
  const duplicateRows: ImportedRow[] = [];
  const invalidRows: { row: number; data: string; reason: string }[] = [];
  
  rows.forEach((row, index) => {
    const rowNum = index + 1;
    const rowData = `${row.name}, ${row.registration}, ${row.department}`;
    
    // Check for empty required fields
    if (!row.name || !row.registration || !row.department) {
      const missing = [];
      if (!row.name) missing.push('nome');
      if (!row.registration) missing.push('matrícula');
      if (!row.department) missing.push('departamento');
      
      invalidRows.push({
        row: rowNum,
        data: rowData,
        reason: `Campos obrigatórios faltando: ${missing.join(', ')}`,
      });
      return;
    }
    
    // Check for duplicates in existing employees
    if (existingRegistrations.has(row.registration)) {
      duplicateRows.push(row);
      return;
    }
    
    // Check for duplicates within the import
    if (seenRegistrations.has(row.registration)) {
      invalidRows.push({
        row: rowNum,
        data: rowData,
        reason: 'Matrícula duplicada dentro do arquivo de importação',
      });
      return;
    }
    
    seenRegistrations.add(row.registration);
    validRows.push(row);
  });
  
  return { validRows, duplicateRows, invalidRows };
}

// Convert imported rows to Employee objects
export function convertToEmployees(rows: ImportedRow[]): Employee[] {
  return rows.map(row => ({
    id: crypto.randomUUID(),
    name: row.name.trim(),
    registration: row.registration.trim(),
    department: row.department.trim(),
    qrCode: `EMP-${row.registration}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    canWithdraw: true,
    allowedPeriods: ['morning', 'afternoon'],
    createdAt: new Date(),
  }));
}

// Generate template for download
export function downloadTemplate(): void {
  const templateData = [
    { Nome: 'João Silva', Matrícula: '12345', Departamento: 'Produção' },
    { Nome: 'Maria Santos', Matrícula: '12346', Departamento: 'RH' },
    { Nome: 'Carlos Lima', Matrícula: '12347', Departamento: 'TI' },
  ];
  
  const worksheet = XLSX.utils.json_to_sheet(templateData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Funcionários');
  
  // Set column widths
  worksheet['!cols'] = [
    { wch: 25 },
    { wch: 15 },
    { wch: 20 },
  ];
  
  XLSX.writeFile(workbook, 'modelo_funcionarios.xlsx');
}
