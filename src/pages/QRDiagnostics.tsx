import { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Upload, ImageIcon, CheckCircle2, XCircle, AlertTriangle, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { findEmployeeByQR } from '@/lib/qrMatching';
import { Employee } from '@/types';
import { Html5Qrcode } from 'html5-qrcode';

interface DiagResult {
  fileName: string;
  rawValue: string | null;
  employee: Employee | undefined;
  matchMethod: string;
  normalizedValue: string;
  error?: string;
}

export default function QRDiagnostics() {
  const [employees] = useLocalStorage<Employee[]>('employees', []);
  const [results, setResults] = useState<DiagResult[]>([]);
  const [processing, setProcessing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setProcessing(true);
    const newResults: DiagResult[] = [];

    const scanner = new Html5Qrcode('qr-diag-reader', /* verbose= */ false);

    for (const file of Array.from(files)) {
      try {
        const decoded = await scanner.scanFile(file, /* showImage= */ false);
        const match = findEmployeeByQR(decoded, employees);
        newResults.push({
          fileName: file.name,
          rawValue: decoded,
          employee: match.employee,
          matchMethod: match.method,
          normalizedValue: match.normalizedValue,
        });
      } catch {
        newResults.push({
          fileName: file.name,
          rawValue: null,
          employee: undefined,
          matchMethod: 'none',
          normalizedValue: '',
          error: 'Não foi possível decodificar QR nesta imagem.',
        });
      }
    }

    setResults(prev => [...newResults, ...prev]);
    setProcessing(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const methodLabel: Record<string, string> = {
    qrCode: 'Campo QR Code',
    registration: 'Matrícula exata',
    digits: 'Somente dígitos',
    partial: 'Parcial',
    none: 'Sem correspondência',
  };

  return (
    <Layout>
      <div className="max-w-2xl mx-auto space-y-6 pb-20 md:pb-8">
        <div className="flex items-center gap-2">
          <Link to="/scanner">
            <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
          </Link>
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">Diagnóstico de QR Codes</h1>
            <p className="text-sm text-muted-foreground">
              Envie fotos dos QR codes para ver exatamente o que cada um contém. {employees.length} funcionário(s) cadastrados.
            </p>
          </div>
        </div>

        {/* Hidden element for Html5Qrcode */}
        <div id="qr-diag-reader" className="hidden" />

        {/* Upload area */}
        <Card
          className="border-2 border-dashed border-border p-8 flex flex-col items-center gap-4 cursor-pointer hover:border-primary/50 transition-colors"
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="h-10 w-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground text-center">
            Clique ou arraste fotos dos QR Codes aqui
          </p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleFiles}
          />
          <Button variant="outline" disabled={processing}>
            {processing ? 'Processando...' : 'Selecionar imagens'}
          </Button>
        </Card>

        {/* Results */}
        {results.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-foreground">Resultados ({results.length})</h2>
              <Button variant="ghost" size="sm" onClick={() => setResults([])}>Limpar</Button>
            </div>
            {results.map((r, i) => (
              <motion.div
                key={`${r.fileName}-${i}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Card className="p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="text-sm font-medium text-foreground truncate">{r.fileName}</span>
                    {r.employee ? (
                      <Badge variant="default" className="ml-auto shrink-0">
                        <CheckCircle2 className="h-3 w-3 mr-1" /> Encontrado
                      </Badge>
                    ) : r.error ? (
                      <Badge variant="destructive" className="ml-auto shrink-0">
                        <AlertTriangle className="h-3 w-3 mr-1" /> Erro
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="ml-auto shrink-0">
                        <XCircle className="h-3 w-3 mr-1" /> Não encontrado
                      </Badge>
                    )}
                  </div>

                  {r.error ? (
                    <p className="text-xs text-destructive">{r.error}</p>
                  ) : (
                    <div className="space-y-1 text-xs font-mono bg-secondary rounded p-2">
                      <p className="text-foreground">
                        <span className="text-muted-foreground">Valor bruto:</span> "{r.rawValue}"
                      </p>
                      <p className="text-foreground">
                        <span className="text-muted-foreground">Normalizado:</span> "{r.normalizedValue}"
                      </p>
                      <p className="text-foreground">
                        <span className="text-muted-foreground">Método:</span> {methodLabel[r.matchMethod]}
                      </p>
                      {r.employee && (
                        <p className="text-primary">
                          → {r.employee.name} (Mat: {r.employee.registration})
                        </p>
                      )}
                    </div>
                  )}
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
