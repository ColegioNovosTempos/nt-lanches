import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import ExcelJS from 'exceljs';
import { Withdrawal, MealType, Period, Employee } from '@/types';
import { getWithdrawalSource } from '@/types';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const mealTypeLabels: Record<MealType, string> = {
  bebida: 'Bebida',
  comestivel: 'Comestível',
  completo: 'Completo',
};

const periodLabels: Record<Period, string> = {
  morning: 'Manhã',
  afternoon: 'Tarde',
};

export function createWithdrawalPDF(withdrawals: Withdrawal[], title: string = 'Relatório de Retiradas', unitName?: string) {
  const doc = new jsPDF();

  // Header
  doc.setFontSize(20);
  doc.setTextColor(34, 139, 34);
  doc.text('NT Lanchonete', 14, 18);
  doc.setFontSize(12);
  doc.setTextColor(80);
  doc.text(unitName ? `${title} — Unidade ${unitName}` : title, 14, 26);
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text(`Gerado em: ${format(new Date(), "dd 'de' MMMM 'de' yyyy 'às' HH:mm", { locale: ptBR })}${unitName ? `  •  Unidade: ${unitName}` : ''}`, 14, 33);

  const tableData = withdrawals.map((w) => [
    w.employeeName,
    w.employeeRegistration,
    w.employeeDepartment || '-',
    mealTypeLabels[w.mealType],
    periodLabels[w.period] || w.period,
    getWithdrawalSource(w),
    format(new Date(w.date), 'dd/MM/yyyy'),
    format(new Date(w.date), 'HH:mm'),
  ]);

  autoTable(doc, {
    head: [['Nome', 'Matrícula', 'Departamento', 'Tipo', 'Período', 'Origem', 'Data', 'Hora']],
    body: tableData,
    startY: 38,
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [34, 139, 34], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [240, 248, 240] },
  });

  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 38;

  // Stats
  const stats = {
    total: withdrawals.length,
    bebida: withdrawals.filter(w => w.mealType === 'bebida').length,
    comestivel: withdrawals.filter(w => w.mealType === 'comestivel').length,
    completo: withdrawals.filter(w => w.mealType === 'completo').length,
    morning: withdrawals.filter(w => w.period === 'morning').length,
    afternoon: withdrawals.filter(w => w.period === 'afternoon').length,
  };

  // Department stats
  const deptCounts: Record<string, number> = {};
  withdrawals.forEach(w => {
    const dept = w.employeeDepartment || 'Sem departamento';
    deptCounts[dept] = (deptCounts[dept] || 0) + 1;
  });

  const manualCount = withdrawals.filter(w => w.isManual).length;
  const facialCount = withdrawals.filter(w => w.isFacial).length;
  const qrCount = withdrawals.length - manualCount - facialCount;
  // Keep the complete general summary together; AutoTable moves it to a new
  // page when the remaining space after the withdrawals is insufficient.
  autoTable(doc, {
    startY: finalY + 10,
    margin: { top: 14, bottom: 14, left: 14, right: 14 },
    theme: 'plain',
    pageBreak: 'avoid',
    rowPageBreak: 'avoid',
    head: [['Resumo Geral']],
    body: [[[
      `Total de retiradas: ${stats.total}`,
      `Bebidas: ${stats.bebida}  |  Comestíveis: ${stats.comestivel}  |  Completos: ${stats.completo}`,
      `Manhã: ${stats.morning}  |  Tarde: ${stats.afternoon}`,
      `Facial: ${facialCount}  |  QR Code: ${qrCount}  |  Entrada Manual: ${manualCount}`,
    ].join('\n')]],
    styles: { fontSize: 9, textColor: 60, cellPadding: { top: 2, bottom: 2, left: 0, right: 0 }, overflow: 'linebreak' },
    headStyles: { fontSize: 11, textColor: [34, 139, 34], fontStyle: 'normal' },
  });

  const summaryY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 14;
  autoTable(doc, {
    startY: summaryY + 6,
    margin: { top: 14, bottom: 14, left: 14, right: 14 },
    theme: 'plain',
    rowPageBreak: 'avoid',
    head: [['Por Departamento']],
    body: Object.entries(deptCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([dept, count]) => [`${dept}: ${count} retirada(s)`]),
    styles: { fontSize: 9, textColor: 60, cellPadding: { top: 1, bottom: 1, left: 0, right: 0 }, overflow: 'linebreak' },
    headStyles: { fontSize: 10, textColor: [34, 139, 34], fontStyle: 'normal' },
  });

  return doc;
}

export function exportToPDF(withdrawals: Withdrawal[], title: string = 'Relatório de Retiradas', unitName?: string) {
  const doc = createWithdrawalPDF(withdrawals, title, unitName);
  doc.save(`retiradas_${format(new Date(), 'yyyy-MM-dd_HH-mm')}.pdf`);
}

export async function exportToExcel(withdrawals: Withdrawal[], fileName: string = 'retiradas', unitName?: string) {
  const workbook = new ExcelJS.Workbook();

  // ===== Aba Retiradas =====
  const ws = workbook.addWorksheet(unitName ? `Retiradas — ${unitName}` : 'Retiradas');
  ws.columns = [
    { header: 'Nome', key: 'nome', width: 30 },
    { header: 'Matrícula', key: 'matricula', width: 15 },
    { header: 'Departamento', key: 'departamento', width: 20 },
    { header: 'Tipo de Refeição', key: 'tipo', width: 15 },
    { header: 'Período', key: 'periodo', width: 12 },
    { header: 'Origem', key: 'origem', width: 12 },
    { header: 'Data', key: 'data', width: 12 },
    { header: 'Hora', key: 'hora', width: 10 },
  ];

  // Style header
  ws.getRow(1).eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF228B22' } };
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.border = {
      top: { style: 'thin' }, bottom: { style: 'thin' },
      left: { style: 'thin' }, right: { style: 'thin' },
    };
  });

  withdrawals.forEach((w) => {
    ws.addRow({
      nome: w.employeeName,
      matricula: w.employeeRegistration,
      departamento: w.employeeDepartment || '-',
      tipo: mealTypeLabels[w.mealType],
      periodo: periodLabels[w.period] || w.period,
      origem: getWithdrawalSource(w),
      data: format(new Date(w.date), 'dd/MM/yyyy'),
      hora: format(new Date(w.date), 'HH:mm'),
    });
  });

  // ===== Aba Resumo =====
  const wsResumo = workbook.addWorksheet('Resumo');
  const addSection = (title: string, data: [string, number][], startRow: number) => {
    const titleRow = wsResumo.getRow(startRow);
    titleRow.getCell(1).value = title;
    titleRow.getCell(1).font = { bold: true, size: 12, color: { argb: 'FF228B22' } };
    data.forEach(([label, value], i) => {
      const row = wsResumo.getRow(startRow + 1 + i);
      row.getCell(1).value = label;
      row.getCell(2).value = value;
      row.getCell(2).font = { bold: true };
    });
    return startRow + data.length + 2;
  };

  wsResumo.getColumn(1).width = 25;
  wsResumo.getColumn(2).width = 12;

  let row = 1;
  row = addSection('Por Tipo de Refeição', [
    ['Bebida', withdrawals.filter(w => w.mealType === 'bebida').length],
    ['Comestível', withdrawals.filter(w => w.mealType === 'comestivel').length],
    ['Completo', withdrawals.filter(w => w.mealType === 'completo').length],
    ['Total', withdrawals.length],
  ], row);

  row = addSection('Por Período', [
    ['Manhã', withdrawals.filter(w => w.period === 'morning').length],
    ['Tarde', withdrawals.filter(w => w.period === 'afternoon').length],
  ], row);

  row = addSection('Por Origem', [
    ['Facial', withdrawals.filter(w => w.isFacial).length],
    ['QR Code', withdrawals.filter(w => !w.isManual && !w.isFacial).length],
    ['Entrada Manual', withdrawals.filter(w => w.isManual).length],
  ], row);

  const deptCounts: Record<string, number> = {};
  withdrawals.forEach(w => {
    const dept = w.employeeDepartment || 'Sem departamento';
    deptCounts[dept] = (deptCounts[dept] || 0) + 1;
  });
  row = addSection('Por Departamento',
    Object.entries(deptCounts).sort((a, b) => b[1] - a[1]).map(([d, c]) => [d, c]),
    row
  );

  // ===== Aba Por Funcionário =====
  const wsFunc = workbook.addWorksheet('Por Funcionário');
  wsFunc.columns = [
    { header: 'Nome', key: 'nome', width: 30 },
    { header: 'Matrícula', key: 'matricula', width: 15 },
    { header: 'Departamento', key: 'departamento', width: 20 },
    { header: 'Bebidas', key: 'bebida', width: 10 },
    { header: 'Comestíveis', key: 'comestivel', width: 12 },
    { header: 'Completos', key: 'completo', width: 10 },
    { header: 'Total', key: 'total', width: 10 },
  ];
  wsFunc.getRow(1).eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF228B22' } };
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.border = {
      top: { style: 'thin' }, bottom: { style: 'thin' },
      left: { style: 'thin' }, right: { style: 'thin' },
    };
  });

  const empMap: Record<string, { name: string; reg: string; dept: string; bebida: number; comestivel: number; completo: number }> = {};
  withdrawals.forEach(w => {
    if (!empMap[w.employeeId]) {
      empMap[w.employeeId] = { name: w.employeeName, reg: w.employeeRegistration, dept: w.employeeDepartment || '-', bebida: 0, comestivel: 0, completo: 0 };
    }
    empMap[w.employeeId][w.mealType]++;
  });
  Object.values(empMap).sort((a, b) => a.name.localeCompare(b.name)).forEach(e => {
    wsFunc.addRow({
      nome: e.name, matricula: e.reg, departamento: e.dept,
      bebida: e.bebida, comestivel: e.comestivel, completo: e.completo,
      total: e.bebida + e.comestivel + e.completo,
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileName}_${format(new Date(), 'yyyy-MM-dd_HH-mm')}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

// ===== Employee Exports =====

export function exportEmployeesToPDF(employees: Employee[], unitName?: string) {
  const doc = new jsPDF();
  doc.setFontSize(20);
  doc.setTextColor(34, 139, 34);
  doc.text('NT Lanchonete', 14, 18);
  doc.setFontSize(12);
  doc.setTextColor(80);
  doc.text(unitName ? `Lista de Funcionários — Unidade ${unitName}` : 'Lista de Funcionários', 14, 26);
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text(`Gerado em: ${format(new Date(), "dd 'de' MMMM 'de' yyyy 'às' HH:mm", { locale: ptBR })}  •  ${employees.length} funcionário(s)`, 14, 33);

  autoTable(doc, {
    head: [['Nome', 'Matrícula', 'Departamento', 'Status', 'Períodos']],
    body: employees.map(e => [
      e.name,
      e.registration,
      e.department,
      e.canWithdraw ? 'Ativo' : 'Bloqueado',
      e.allowedPeriods.map(p => periodLabels[p]).join(', '),
    ]),
    startY: 38,
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [34, 139, 34], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [240, 248, 240] },
  });

  doc.save(`funcionarios_${format(new Date(), 'yyyy-MM-dd_HH-mm')}.pdf`);
}

export async function exportEmployeesToExcel(employees: Employee[], unitName?: string) {
  const workbook = new ExcelJS.Workbook();
  const ws = workbook.addWorksheet(unitName ? `Funcionários — ${unitName}` : 'Funcionários');
  ws.columns = [
    { header: 'Nome', key: 'nome', width: 30 },
    { header: 'Matrícula', key: 'matricula', width: 15 },
    { header: 'Departamento', key: 'departamento', width: 20 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Períodos', key: 'periodos', width: 20 },
  ];
  ws.getRow(1).eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF228B22' } };
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.border = {
      top: { style: 'thin' }, bottom: { style: 'thin' },
      left: { style: 'thin' }, right: { style: 'thin' },
    };
  });
  employees.forEach(e => {
    ws.addRow({
      nome: e.name,
      matricula: e.registration,
      departamento: e.department,
      status: e.canWithdraw ? 'Ativo' : 'Bloqueado',
      periodos: e.allowedPeriods.map(p => periodLabels[p]).join(', '),
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `funcionarios_${format(new Date(), 'yyyy-MM-dd_HH-mm')}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
