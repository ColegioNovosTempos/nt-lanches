import { useState, useRef } from 'react';
import { Upload, FileSpreadsheet, ClipboardPaste, Download, AlertCircle, CheckCircle2, AlertTriangle, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import {
  parseExcelFile,
  parsePastedText,
  validateImportedRows,
  convertToEmployees,
  downloadTemplate,
  ImportResult,
  ImportedRow,
} from '@/lib/importUtils';
import { Employee } from '@/types';

interface ImportEmployeesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingEmployees: Employee[];
  onImport: (employees: Employee[]) => void;
}

export function ImportEmployeesDialog({
  open,
  onOpenChange,
  existingEmployees,
  onImport,
}: ImportEmployeesDialogProps) {
  const [step, setStep] = useState<'input' | 'preview'>('input');
  const [pastedText, setPastedText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetState = () => {
    setStep('input');
    setPastedText('');
    setFileName(null);
    setImportResult(null);
    setError(null);
    setIsProcessing(false);
  };

  const handleClose = () => {
    resetState();
    onOpenChange(false);
  };

  const processRows = (rows: ImportedRow[]) => {
    if (rows.length === 0) {
      setError('Nenhum dado encontrado para importar.');
      return;
    }

    const result = validateImportedRows(rows, existingEmployees);
    setImportResult(result);
    setStep('preview');
    setError(null);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setError(null);
    setFileName(file.name);

    try {
      const rows = await parseExcelFile(file);
      processRows(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar arquivo.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePasteSubmit = () => {
    if (!pastedText.trim()) {
      setError('Cole os dados da planilha antes de continuar.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const rows = parsePastedText(pastedText);
      processRows(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar dados.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmImport = () => {
    if (!importResult) return;

    const newEmployees = convertToEmployees(importResult.validRows);
    onImport(newEmployees);
    handleClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="font-display flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5" />
            Importar Funcionários
          </DialogTitle>
          <DialogDescription>
            {step === 'input' 
              ? 'Importe funcionários de uma planilha Excel/CSV ou cole os dados diretamente.'
              : 'Revise os dados antes de confirmar a importação.'}
          </DialogDescription>
        </DialogHeader>

        {step === 'input' ? (
          <>
            <Tabs defaultValue="file" className="flex-1">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="file" className="gap-2">
                  <Upload className="h-4 w-4" />
                  Arquivo
                </TabsTrigger>
                <TabsTrigger value="paste" className="gap-2">
                  <ClipboardPaste className="h-4 w-4" />
                  Colar Dados
                </TabsTrigger>
              </TabsList>

              <TabsContent value="file" className="space-y-4 mt-4">
                <div 
                  className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:bg-muted/50 transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                  <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
                  <p className="text-sm font-medium">
                    {fileName || 'Clique para selecionar arquivo'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Formatos aceitos: Excel (.xlsx, .xls) ou CSV (.csv)
                  </p>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={downloadTemplate}
                  className="gap-2"
                >
                  <Download className="h-4 w-4" />
                  Baixar Modelo de Planilha
                </Button>
              </TabsContent>

              <TabsContent value="paste" className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label>Cole os dados da planilha aqui</Label>
                  <Textarea
                    placeholder={`Nome\tMatrícula\tDepartamento
João Silva\t12345\tProdução
Maria Santos\t12346\tRH`}
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    className="min-h-[200px] font-mono text-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                    Copie diretamente do Excel ou Google Sheets. A primeira linha pode ser o cabeçalho.
                  </p>
                </div>

                <Button onClick={handlePasteSubmit} disabled={isProcessing}>
                  Processar Dados
                </Button>
              </TabsContent>
            </Tabs>

            {error && (
              <div className="flex items-center gap-2 text-destructive text-sm bg-destructive/10 p-3 rounded-lg">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                {error}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex-1 space-y-4 overflow-hidden">
              {/* Summary */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3 text-center">
                  <div className="flex items-center justify-center gap-1 text-green-600 mb-1">
                    <CheckCircle2 className="h-4 w-4" />
                    <span className="text-lg font-bold">{importResult?.validRows.length || 0}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Válidos</p>
                </div>

                <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3 text-center">
                  <div className="flex items-center justify-center gap-1 text-yellow-600 mb-1">
                    <AlertTriangle className="h-4 w-4" />
                    <span className="text-lg font-bold">{importResult?.duplicateRows.length || 0}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Duplicados</p>
                </div>

                <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-center">
                  <div className="flex items-center justify-center gap-1 text-red-600 mb-1">
                    <X className="h-4 w-4" />
                    <span className="text-lg font-bold">{importResult?.invalidRows.length || 0}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Inválidos</p>
                </div>
              </div>

              {/* Details */}
              <ScrollArea className="h-[300px] border rounded-lg">
                <div className="p-4 space-y-4">
                  {/* Valid rows */}
                  {importResult && importResult.validRows.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-green-600 mb-2 flex items-center gap-1">
                        <CheckCircle2 className="h-4 w-4" />
                        Funcionários válidos ({importResult.validRows.length})
                      </h4>
                      <div className="space-y-1">
                        {importResult.validRows.slice(0, 10).map((row, i) => (
                          <div key={i} className="text-sm bg-muted/50 rounded px-2 py-1 flex items-center gap-2">
                            <span className="font-medium">{row.name}</span>
                            <Badge variant="outline" className="text-xs">{row.registration}</Badge>
                            <span className="text-muted-foreground">{row.department}</span>
                          </div>
                        ))}
                        {importResult.validRows.length > 10 && (
                          <p className="text-xs text-muted-foreground">
                            ...e mais {importResult.validRows.length - 10} funcionários
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Duplicate rows */}
                  {importResult && importResult.duplicateRows.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-yellow-600 mb-2 flex items-center gap-1">
                        <AlertTriangle className="h-4 w-4" />
                        Matrículas já existentes (serão ignorados)
                      </h4>
                      <div className="space-y-1">
                        {importResult.duplicateRows.map((row, i) => (
                          <div key={i} className="text-sm bg-yellow-500/10 rounded px-2 py-1">
                            {row.name} - {row.registration}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Invalid rows */}
                  {importResult && importResult.invalidRows.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-red-600 mb-2 flex items-center gap-1">
                        <X className="h-4 w-4" />
                        Linhas inválidas (serão ignorados)
                      </h4>
                      <div className="space-y-1">
                        {importResult.invalidRows.map((row, i) => (
                          <div key={i} className="text-sm bg-red-500/10 rounded px-2 py-1">
                            <span className="text-muted-foreground">Linha {row.row}:</span>{' '}
                            {row.reason}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </ScrollArea>
            </div>

            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setStep('input')}>
                Voltar
              </Button>
              <Button
                onClick={handleConfirmImport}
                disabled={!importResult || importResult.validRows.length === 0}
                className="gradient-primary text-primary-foreground"
              >
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Importar {importResult?.validRows.length || 0} Funcionários
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
