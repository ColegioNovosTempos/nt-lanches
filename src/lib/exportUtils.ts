import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import ExcelJS from 'exceljs';
import { Withdrawal, MealType } from '@/types';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const mealTypeLabels: Record<MealType, string> = {
  bebida: 'Bebida',
  comestivel: 'Comestível',
  completo: 'Completo',
};

export function exportToPDF(withdrawals: Withdrawal[], title: string = 'Relatório de Retiradas') {
  const doc = new jsPDF();
  
  doc.setFontSize(18);
  doc.setTextColor(34, 139, 34);
  doc.text(title, 14, 20);
  
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Gerado em: ${format(new Date(), "dd 'de' MMMM 'de' yyyy 'às' HH:mm", { locale: ptBR })}`, 14, 28);
  
  const tableData = withdrawals.map((w) => [
    w.employeeName,
    w.employeeRegistration,
    mealTypeLabels[w.mealType],
    format(new Date(w.date), 'dd/MM/yyyy'),
    format(new Date(w.date), 'HH:mm'),
  ]);

  autoTable(doc, {
    head: [['Nome', 'Matrícula', 'Tipo', 'Data', 'Hora']],
    body: tableData,
    startY: 35,
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [34, 139, 34], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [240, 248, 240] },
  });

  const finalY = (doc as any).lastAutoTable.finalY || 35;
  const stats = {
    total: withdrawals.length,
    bebida: withdrawals.filter(w => w.mealType === 'bebida').length,
    comestivel: withdrawals.filter(w => w.mealType === 'comestivel').length,
    completo: withdrawals.filter(w => w.mealType === 'completo').length,
  };

  doc.setFontSize(11);
  doc.setTextColor(0);
  doc.text('Resumo:', 14, finalY + 15);
  doc.setFontSize(9);
  doc.text(`Total de retiradas: ${stats.total}`, 14, finalY + 22);
  doc.text(`Bebidas: ${stats.bebida}`, 14, finalY + 28);
  doc.text(`Comestíveis: ${stats.comestivel}`, 14, finalY + 34);
  doc.text(`Completos: ${stats.completo}`, 14, finalY + 40);

  doc.save(`retiradas_${format(new Date(), 'yyyy-MM-dd_HH-mm')}.pdf`);
}

export async function exportToExcel(withdrawals: Withdrawal[], fileName: string = 'retiradas') {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Retiradas');

  worksheet.columns = [
    { header: 'Nome', key: 'nome', width: 30 },
    { header: 'Matrícula', key: 'matricula', width: 15 },
    { header: 'Tipo de Refeição', key: 'tipo', width: 15 },
    { header: 'Data', key: 'data', width: 12 },
    { header: 'Hora', key: 'hora', width: 10 },
  ];

  withdrawals.forEach((w) => {
    worksheet.addRow({
      nome: w.employeeName,
      matricula: w.employeeRegistration,
      tipo: mealTypeLabels[w.mealType],
      data: format(new Date(w.date), 'dd/MM/yyyy'),
      hora: format(new Date(w.date), 'HH:mm'),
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
