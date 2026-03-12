import ExcelJS from 'exceljs';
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
  const fileName = file.name.toLowerCase();
  if (fileName.endsWith('.xls') && !fileName.endsWith('.xlsx')) {
    throw new Error('O formato .xls (Excel antigo) não é suportado. Por favor, abra o arquivo no Excel e salve como .xlsx (Excel mais recente) antes de importar.');
  }

  const buffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  
  try {
    if (fileName.endsWith('.csv')) {
      await workbook.csv.read(new Blob([buffer]).stream() as any);
    } else {
      await workbook.xlsx.load(buffer);
    }
  } catch (err) {
    throw new Error('Erro ao ler o arquivo. Verifique se é um arquivo Excel válido (.xlsx) ou CSV (.csv).');
  }
  
  const worksheet = workbook.worksheets[0];
  if (!worksheet || worksheet.rowCount === 0) {
    throw new Error('Arquivo vazio ou sem planilha válida.');
  }

  // Get headers from first row
  const headerRow = worksheet.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell((cell, colNumber) => {
    headers[colNumber] = normalizeColumnName(String(cell.value || ''));
  });

  const rows: ImportedRow[] = [];
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return; // skip header
    
    const normalized: Record<string, string> = {};
    row.eachCell((cell, colNumber) => {
      const key = headers[colNumber];
      if (key) {
        normalized[key] = String(cell.value || '').trim();
      }
    });

    const department = normalized.department || normalized.cidade || normalized.bairro || 'NT Lanches';

    rows.push({
      name: normalized.name || '',
      registration: normalized.registration || '',
      department,
    });
  });

  return rows;
}

// Parse pasted text (tab or comma separated)
export function parsePastedText(text: string): ImportedRow[] {
  const lines = text.trim().split('\n').filter(line => line.trim());
  
  if (lines.length === 0) return [];
  
  const firstLine = lines[0];
  const delimiter = firstLine.includes('\t') ? '\t' : ',';
  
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
    headers = ['registration', 'name'];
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
    
    if (!row.name || !row.registration) {
      const missing = [];
      if (!row.name) missing.push('nome');
      if (!row.registration) missing.push('matrícula');
      
      invalidRows.push({
        row: rowNum,
        data: rowData,
        reason: `Campos obrigatórios faltando: ${missing.join(', ')}`,
      });
      return;
    }
    
    // Default department if not provided
    if (!row.department) {
      row.department = 'Geral';
    }
    
    if (existingRegistrations.has(row.registration)) {
      duplicateRows.push(row);
      return;
    }
    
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
    qrCode: `${row.name.trim()} ${row.registration.trim()}`,
    canWithdraw: true,
    allowedPeriods: ['morning', 'afternoon'] as const,
    unit: 'Betim',
    createdAt: new Date(),
  }));
}

// Generate template for download
export async function downloadTemplate(): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Funcionários');

  worksheet.columns = [
    { header: 'Nome', key: 'nome', width: 25 },
    { header: 'Matrícula', key: 'matricula', width: 15 },
    { header: 'Departamento', key: 'departamento', width: 20 },
  ];

  worksheet.addRows([
    { nome: 'João Silva', matricula: '12345', departamento: 'Produção' },
    { nome: 'Maria Santos', matricula: '12346', departamento: 'RH' },
    { nome: 'Carlos Lima', matricula: '12347', departamento: 'TI' },
  ]);

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'modelo_funcionarios.xlsx';
  a.click();
  URL.revokeObjectURL(url);
}
