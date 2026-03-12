import { useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, QrCode, Bug, ImageIcon, AlertTriangle, UserSearch } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { QRScanner } from '@/components/QRScanner';
import { MealTypeSelector } from '@/components/MealTypeSelector';
import { EmployeeCard } from '@/components/scanner/EmployeeCard';
import { SuccessScreen } from '@/components/scanner/SuccessScreen';
import { BlockedScreen } from '@/components/scanner/BlockedScreen';
import { PeriodIndicator } from '@/components/scanner/PeriodIndicator';
import { ManualEntryScreen } from '@/components/scanner/ManualEntryScreen';
import { Button } from '@/components/ui/button';
import { useEmployees } from '@/hooks/useEmployees';
import { useWithdrawals } from '@/hooks/useWithdrawals';
import { useToast } from '@/hooks/use-toast';
import { useAdmin } from '@/contexts/AdminContext';
import { useUnit } from '@/contexts/UnitContext';
import { findEmployeeByQR } from '@/lib/qrMatching';
import { Employee, MealType, Period, Withdrawal } from '@/types';
import { isToday } from 'date-fns';

// Universal QR codes - when scanned, open manual entry
const UNIVERSAL_QR_PATTERNS = ['UNIVERSAL', 'NOVOS TEMPOS', 'MANUAL', 'NT LANCHES', 'NT LANCHONETE'];

type ScannerStep = 'scanning' | 'manual-entry' | 'select-meal' | 'success' | 'error' | 'blocked';

function getCurrentPeriod(settings: { morningStart: string; morningEnd: string; afternoonStart: string; afternoonEnd: string }): Period | null {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  
  const [mStartH, mStartM] = settings.morningStart.split(':').map(Number);
  const [mEndH, mEndM] = settings.morningEnd.split(':').map(Number);
  const [aStartH, aStartM] = settings.afternoonStart.split(':').map(Number);
  const [aEndH, aEndM] = settings.afternoonEnd.split(':').map(Number);
  
  const morningStart = mStartH * 60 + mStartM;
  const morningEnd = mEndH * 60 + mEndM;
  const afternoonStart = aStartH * 60 + aStartM;
  const afternoonEnd = aEndH * 60 + aEndM;
  
  if (currentMinutes >= morningStart && currentMinutes < morningEnd) return 'morning';
  if (currentMinutes >= afternoonStart && currentMinutes < afternoonEnd) return 'afternoon';
  return null;
}

function isWithinSpecialSchedule(employee: Employee): boolean {
  if (!employee.specialSchedule) return true;
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const [startH, startM] = employee.specialSchedule.startTime.split(':').map(Number);
  const [endH, endM] = employee.specialSchedule.endTime.split(':').map(Number);
  return currentMinutes >= (startH * 60 + startM) && currentMinutes < (endH * 60 + endM);
}

function isUniversalQR(value: string): boolean {
  const normalized = value.toUpperCase().trim();
  return UNIVERSAL_QR_PATTERNS.some(p => normalized.includes(p));
}

export default function Scanner() {
  const [step, setStep] = useState<ScannerStep>('scanning');
  const [scannedEmployee, setScannedEmployee] = useState<Employee | null>(null);
  const [selectedMealType, setSelectedMealType] = useState<MealType | null>(null);
  const [isManualEntry, setIsManualEntry] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [blockReason, setBlockReason] = useState('');
  const [debugLog, setDebugLog] = useState<Array<{ value: string; found: boolean; time: string; method?: string; normalized?: string; strategies?: string[] }>>([]);
  
  const { employees, loading, refetch } = useEmployees();
  const { withdrawals, addWithdrawal } = useWithdrawals();
  const { settings } = useAdmin();
  const { currentUnit } = useUnit();
  const { toast } = useToast();

  const currentPeriod = useMemo(() => getCurrentPeriod(settings), [settings]);

  const validateWithdrawal = useCallback((employee: Employee): { valid: boolean; reason: string } => {
    if (!employee.canWithdraw) {
      return { valid: false, reason: 'Este funcionário está bloqueado para retiradas.' };
    }
    if (employee.specialSchedule && !isWithinSpecialSchedule(employee)) {
      return { valid: false, reason: `Fora do horário permitido. Horário: ${employee.specialSchedule.startTime} - ${employee.specialSchedule.endTime}` };
    }
    if (!currentPeriod) {
      return { valid: false, reason: 'Fora do horário de retirada.' };
    }
    if (!employee.allowedPeriods.includes(currentPeriod)) {
      const periodName = currentPeriod === 'morning' ? 'manhã' : 'tarde';
      return { valid: false, reason: `Funcionário não autorizado para o período da ${periodName}.` };
    }
    if (settings.blockAfterWithdrawal) {
      const todayWithdrawals = withdrawals.filter(w => 
        w.employeeId === employee.id && 
        isToday(new Date(w.date)) &&
        w.period === currentPeriod
      );
      if (todayWithdrawals.length > 0) {
        const periodName = currentPeriod === 'morning' ? 'manhã' : 'tarde';
        return { valid: false, reason: `Já realizou retirada no período da ${periodName} hoje.` };
      }
    }
    const maxPerDay = employee.maxWithdrawalsPerDay ?? settings.maxWithdrawalsPerDay;
    const todayTotal = withdrawals.filter(w => 
      w.employeeId === employee.id && 
      isToday(new Date(w.date))
    ).length;
    if (todayTotal >= maxPerDay) {
      return { valid: false, reason: `Limite de ${maxPerDay} retirada${maxPerDay > 1 ? 's' : ''} por dia atingido.` };
    }
    return { valid: true, reason: '' };
  }, [currentPeriod, settings, withdrawals]);

  const handleSelectEmployee = useCallback((employee: Employee) => {
    const validation = validateWithdrawal(employee);
    if (!validation.valid) {
      setScannedEmployee(employee);
      setBlockReason(validation.reason);
      setStep('blocked');
      return;
    }
    setScannedEmployee(employee);
    setIsManualEntry(true);
    setStep('select-meal');
  }, [validateWithdrawal]);

  const handleRawScan = useCallback((value: string) => {
    const match = findEmployeeByQR(value, employees);
    console.log('[SCAN-DEBUG] Raw value:', JSON.stringify(value));
    console.log('[SCAN-DEBUG] Employees count:', employees.length);
    console.log('[SCAN-DEBUG] Match result:', match.method, match.employee?.name || 'NOT FOUND');
    console.log('[SCAN-DEBUG] Strategies:', match.strategies);
    setDebugLog(prev => [
      { value, found: !!match.employee, time: new Date().toLocaleTimeString(), method: match.method, normalized: match.normalizedValue, strategies: match.strategies },
      ...prev.slice(0, 9),
    ]);
  }, [employees]);

  const handleScan = useCallback((result: string) => {
    // Check for universal QR first
    if (isUniversalQR(result)) {
      console.log('[SCAN] Universal QR detected, opening manual entry');
      setIsManualEntry(true);
      setStep('manual-entry');
      return;
    }

    const match = findEmployeeByQR(result, employees);
    
    console.log('[SCAN-MATCH] Input:', JSON.stringify(result));
    console.log('[SCAN-MATCH] Normalized:', match.normalizedValue);
    console.log('[SCAN-MATCH] Method:', match.method);
    console.log('[SCAN-MATCH] Employee:', match.employee?.name || 'NOT FOUND');
    console.log('[SCAN-MATCH] Employees in DB:', employees.length);
    
    if (match.employee) {
      const validation = validateWithdrawal(match.employee);
      if (!validation.valid) {
        setScannedEmployee(match.employee);
        setBlockReason(validation.reason);
        setStep('blocked');
        return;
      }
      setScannedEmployee(match.employee);
      setIsManualEntry(false);
      setStep('select-meal');
    } else {
      const numbers = result.match(/\d+/g);
      const extractedReg = numbers ? numbers[numbers.length - 1] : 'nenhum';
      setErrorMessage(`Funcionário não encontrado.\n\nValor lido: "${result}"\nMatrícula extraída: ${extractedReg}\nTotal cadastrados: ${employees.length}\n\nVerifique se este funcionário está cadastrado no sistema.`);
      setStep('error');
    }
  }, [employees, validateWithdrawal]);

  const handleConfirmWithdrawal = async () => {
    if (!scannedEmployee || !selectedMealType || !currentPeriod) return;

    try {
      await addWithdrawal({
        employeeId: scannedEmployee.id,
        employeeName: scannedEmployee.name,
        employeeRegistration: scannedEmployee.registration,
        mealType: selectedMealType,
        period: currentPeriod,
        date: new Date(),
        isManual: isManualEntry,
        unit: currentUnit || 'Betim',
      });

      toast({
        title: 'Retirada registrada!',
        description: `${scannedEmployee.name} - ${selectedMealType === 'bebida' ? 'Bebida' : selectedMealType === 'comestivel' ? 'Comestível' : 'Completo'}${isManualEntry ? ' (Manual)' : ''}`,
      });

      setStep('success');
    } catch (error) {
      console.error('Error saving withdrawal:', error);
      toast({
        title: 'Erro ao registrar',
        description: 'Não foi possível salvar a retirada. Tente novamente.',
        variant: 'destructive',
      });
    }
  };

  const handleReset = () => {
    setStep('scanning');
    setScannedEmployee(null);
    setSelectedMealType(null);
    setIsManualEntry(false);
    setErrorMessage('');
    setBlockReason('');
  };

  const todayWithdrawalsCount = useMemo(() => 
    withdrawals.filter(w => isToday(new Date(w.date))).length,
    [withdrawals]
  );

  return (
    <Layout>
      <div className="max-w-md mx-auto space-y-6 pb-20 md:pb-8">
        <div className="text-center space-y-2">
          <h1 className="font-display text-2xl font-bold text-foreground flex items-center justify-center gap-2">
            <QrCode className="h-6 w-6 text-primary" />
            Scanner QR Code
          </h1>
          <p className="text-sm text-muted-foreground">
            Escaneie o QR Code do funcionário para registrar a retirada
          </p>
        </div>

        <PeriodIndicator period={currentPeriod} todayCount={todayWithdrawalsCount} />

        <AnimatePresence mode="wait">
          {step === 'scanning' && (
            <motion.div
              key="scanning"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              {loading && (
                <div className="rounded-xl border border-border bg-card p-6 flex flex-col items-center gap-3">
                  <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                  <p className="text-sm font-medium text-foreground">Carregando funcionários...</p>
                  <p className="text-xs text-muted-foreground">Aguarde antes de escanear</p>
                </div>
              )}

              {!loading && employees.length === 0 && (
                <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-4 flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-destructive">Nenhum funcionário cadastrado!</p>
                    <p className="text-xs text-muted-foreground">O scanner não encontrará ninguém. Cadastre funcionários primeiro.</p>
                    <div className="flex gap-2 mt-2">
                      <Link to="/admin/employees">
                        <Button variant="outline" size="sm" className="text-xs">Cadastrar Funcionários</Button>
                      </Link>
                      <Button variant="ghost" size="sm" className="text-xs" onClick={() => refetch()}>Tentar novamente</Button>
                    </div>
                  </div>
                </div>
              )}

              {!loading && employees.length > 0 && (
                <div className="flex items-center justify-center gap-2 py-1">
                  <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                    ✓ {employees.length} funcionário(s) carregados
                  </span>
                </div>
              )}

              <QRScanner onScan={handleScan} onRawScan={handleRawScan} isActive={step === 'scanning' && !loading && employees.length > 0} />

              {/* Manual Entry Button */}
              <Button
                variant="outline"
                onClick={() => { setIsManualEntry(true); setStep('manual-entry'); }}
                className="w-full h-12 gap-2 border-dashed border-2"
                disabled={loading || employees.length === 0}
              >
                <UserSearch className="h-5 w-5" />
                Entrada Manual (sem QR Code)
              </Button>

              {/* Debug Card */}
              <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bug className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium text-foreground">Debug</span>
                  </div>
                  <Link to="/admin/qr-diagnostics">
                    <Button variant="ghost" size="sm" className="gap-1 text-xs">
                      <ImageIcon className="h-3 w-3" />
                      Diagnosticar por imagem
                    </Button>
                  </Link>
                </div>
                {debugLog.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Nenhuma leitura ainda. {employees.length} funcionário(s) no banco.</p>
                ) : (
                  <div className="max-h-60 overflow-y-auto space-y-2">
                    {debugLog.map((entry, i) => (
                      <div key={i} className="text-xs font-mono p-2 rounded bg-secondary space-y-1">
                        <div className="flex items-center gap-2">
                          <span className={entry.found ? 'text-primary' : 'text-destructive'}>
                            {entry.found ? '✓' : '✗'}
                          </span>
                          <span className="truncate flex-1 text-foreground">"{entry.value}"</span>
                          <span className="text-muted-foreground">{entry.time}</span>
                        </div>
                        <div className="text-muted-foreground pl-4">
                          Normalizado: "{entry.normalized}"
                          {entry.method && <span> | Método: {entry.method}</span>}
                        </div>
                        {entry.strategies && (
                          <details className="text-muted-foreground pl-4">
                            <summary className="cursor-pointer">Estratégias ({entry.strategies.length})</summary>
                            {entry.strategies.map((s, j) => <div key={j}>{s}</div>)}
                          </details>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {step === 'manual-entry' && (
            <ManualEntryScreen
              employees={employees}
              onSelectEmployee={handleSelectEmployee}
              onCancel={handleReset}
            />
          )}

          {step === 'select-meal' && scannedEmployee && (
            <motion.div
              key="select-meal"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-3"
            >
              {isManualEntry && (
                <div className="flex items-center justify-center">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
                    <UserSearch className="h-3 w-3" />
                    Entrada Manual
                  </span>
                </div>
              )}
              <EmployeeCard employee={scannedEmployee} withdrawals={withdrawals} currentPeriod={currentPeriod} />
              <div className="space-y-2">
                <h2 className="font-display text-base font-semibold text-center text-foreground">Selecione o tipo de retirada</h2>
                <MealTypeSelector selected={selectedMealType} onSelect={setSelectedMealType} />
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={handleReset} className="flex-1 h-10">Cancelar</Button>
                <Button onClick={handleConfirmWithdrawal} disabled={!selectedMealType} className="flex-1 h-10 text-sm gradient-primary text-primary-foreground shadow-button">Confirmar</Button>
              </div>
            </motion.div>
          )}

          {step === 'success' && scannedEmployee && selectedMealType && (
            <SuccessScreen
              employeeName={scannedEmployee.name}
              employeeRegistration={scannedEmployee.registration}
              mealType={selectedMealType}
              onNewScan={handleReset}
              withdrawalNumber={todayWithdrawalsCount}
            />
          )}

          {step === 'blocked' && scannedEmployee && (
            <BlockedScreen
              employeeName={scannedEmployee.name}
              employeeRegistration={scannedEmployee.registration}
              reason={blockReason}
              onNewScan={handleReset}
            />
          )}

          {step === 'error' && (
            <motion.div
              key="error"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="flex flex-col items-center gap-6 py-12"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', delay: 0.1 }}
                className="rounded-full bg-destructive p-6"
              >
                <X className="h-12 w-12 text-destructive-foreground" />
              </motion.div>
              <div className="text-center max-w-sm">
                <h2 className="font-display text-2xl font-bold text-foreground">Funcionário Não Encontrado</h2>
                {debugLog.length > 0 && (
                  <div className="mt-4 rounded-lg border border-border bg-card p-3 text-left space-y-2">
                    <p className="text-xs font-semibold text-foreground">📋 Detalhes da leitura:</p>
                    <div className="text-xs font-mono space-y-1">
                      <p className="text-foreground"><span className="text-muted-foreground">Valor bruto:</span> "{debugLog[0].value}"</p>
                      <p className="text-foreground"><span className="text-muted-foreground">Normalizado:</span> "{debugLog[0].normalized}"</p>
                      <p className="text-foreground"><span className="text-muted-foreground">Método:</span> {debugLog[0].method}</p>
                    </div>
                    {debugLog[0].strategies && (
                      <details className="text-xs">
                        <summary className="text-muted-foreground cursor-pointer">Ver estratégias tentadas ({debugLog[0].strategies.length})</summary>
                        <div className="mt-1 pl-2 space-y-0.5 font-mono text-muted-foreground">
                          {debugLog[0].strategies.map((s, j) => <div key={j}>{s}</div>)}
                        </div>
                      </details>
                    )}
                    <div className="border-t border-border pt-2">
                      <p className="text-xs text-muted-foreground">
                        {employees.length === 0 
                          ? '⚠️ Nenhum funcionário cadastrado! Cadastre funcionários primeiro.'
                          : `${employees.length} funcionário(s) cadastrados no banco de dados.`
                        }
                      </p>
                    </div>
                  </div>
                )}
                {debugLog.length === 0 && (
                  <p className="mt-3 text-sm text-muted-foreground">{errorMessage}</p>
                )}
              </div>
              <div className="flex gap-3">
                <Button onClick={handleReset} size="lg" variant="outline">Tentar Novamente</Button>
                <Link to="/admin/qr-diagnostics">
                  <Button size="lg" variant="secondary">
                    <ImageIcon className="h-4 w-4 mr-2" />
                    Diagnosticar por imagem
                  </Button>
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
}
