import { useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, QrCode, Bug, ImageIcon } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { QRScanner } from '@/components/QRScanner';
import { MealTypeSelector } from '@/components/MealTypeSelector';
import { SuccessScreen } from '@/components/scanner/SuccessScreen';
import { BlockedScreen } from '@/components/scanner/BlockedScreen';
import { EmployeeCard } from '@/components/scanner/EmployeeCard';
import { PeriodIndicator } from '@/components/scanner/PeriodIndicator';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useToast } from '@/hooks/use-toast';
import { useAdmin } from '@/contexts/AdminContext';
import { Employee, Withdrawal, MealType, Period, DEFAULT_SETTINGS, SystemSettings } from '@/types';
import { findEmployeeByQR } from '@/lib/qrMatching';
import { format, isToday } from 'date-fns';

type ScannerStep = 'scanning' | 'select-meal' | 'success' | 'error' | 'blocked';

function getCurrentPeriod(settings: SystemSettings): Period | null {
  const now = new Date();
  const currentTime = format(now, 'HH:mm');
  
  const morningStart = settings.morningStart;
  const morningEnd = settings.morningEnd;
  const afternoonStart = settings.afternoonStart;
  const afternoonEnd = settings.afternoonEnd;
  
  if (currentTime >= morningStart && currentTime < morningEnd) {
    return 'morning';
  }
  if (currentTime >= afternoonStart && currentTime < afternoonEnd) {
    return 'afternoon';
  }
  return null;
}

function isWithinSpecialSchedule(employee: Employee): boolean {
  if (!employee.specialSchedule) return true;
  
  const now = new Date();
  const currentTime = format(now, 'HH:mm');
  
  return currentTime >= employee.specialSchedule.startTime && 
         currentTime <= employee.specialSchedule.endTime;
}

export default function Scanner() {
  const [step, setStep] = useState<ScannerStep>('scanning');
  const [scannedEmployee, setScannedEmployee] = useState<Employee | null>(null);
  const [selectedMealType, setSelectedMealType] = useState<MealType | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [blockReason, setBlockReason] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);
  const [debugLog, setDebugLog] = useState<Array<{ value: string; found: boolean; time: string; method?: string; normalized?: string; strategies?: string[] }>>([]);
  
  const [employees] = useLocalStorage<Employee[]>('employees', []);
  const [withdrawals, setWithdrawals] = useLocalStorage<Withdrawal[]>('withdrawals', []);
  const [settings] = useLocalStorage<SystemSettings>('system-settings', DEFAULT_SETTINGS);
  const { toast } = useToast();

  const currentPeriod = useMemo(() => getCurrentPeriod(settings), [settings]);

  const validateWithdrawal = useCallback((employee: Employee): { valid: boolean; reason: string } => {
    // Check if employee can withdraw
    if (!employee.canWithdraw) {
      return { valid: false, reason: 'Este funcionário está bloqueado para retiradas.' };
    }

    // Check if within special schedule
    if (employee.specialSchedule && !isWithinSpecialSchedule(employee)) {
      return { 
        valid: false, 
        reason: `Fora do horário permitido. Horário: ${employee.specialSchedule.startTime} - ${employee.specialSchedule.endTime}` 
      };
    }

    // Check current period
    if (!currentPeriod) {
      return { valid: false, reason: 'Fora do horário de retirada.' };
    }

    // Check if period is allowed for employee
    if (!employee.allowedPeriods.includes(currentPeriod)) {
      const periodName = currentPeriod === 'morning' ? 'manhã' : 'tarde';
      return { valid: false, reason: `Funcionário não autorizado para o período da ${periodName}.` };
    }

    // Check if already withdrew in this period today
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

    // Check max withdrawals per day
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


  const handleRawScan = useCallback((value: string) => {
    const match = findEmployeeByQR(value, employees);
    console.log('[SCAN-DEBUG] Raw value:', JSON.stringify(value));
    console.log('[SCAN-DEBUG] Employees count:', employees.length);
    console.log('[SCAN-DEBUG] Match result:', match.method, match.employee?.name || 'NOT FOUND');
    console.log('[SCAN-DEBUG] Strategies:', match.strategies);
    if (employees.length > 0) {
      console.log('[SCAN-DEBUG] First 3 employees:', employees.slice(0, 3).map(e => ({ reg: e.registration, name: e.name, qr: e.qrCode })));
    }
    setDebugLog(prev => [
      { value, found: !!match.employee, time: new Date().toLocaleTimeString(), method: match.method, normalized: match.normalizedValue, strategies: match.strategies },
      ...prev.slice(0, 9),
    ]);
  }, [employees]);

  const handleScan = useCallback((result: string) => {
    const match = findEmployeeByQR(result, employees);
    
    console.log('[SCAN-MATCH] Input:', JSON.stringify(result));
    console.log('[SCAN-MATCH] Normalized:', match.normalizedValue);
    console.log('[SCAN-MATCH] Method:', match.method);
    console.log('[SCAN-MATCH] Employee:', match.employee?.name || 'NOT FOUND');
    console.log('[SCAN-MATCH] Strategies:', match.strategies);
    console.log('[SCAN-MATCH] Employees in DB:', employees.length);
    if (employees.length > 0) {
      console.log('[SCAN-MATCH] Sample employees:', employees.slice(0, 5).map(e => `${e.name} (${e.registration}) qr="${e.qrCode}"`));
    }
    
    if (match.employee) {
      const validation = validateWithdrawal(match.employee);
      
      if (!validation.valid) {
        setScannedEmployee(match.employee);
        setBlockReason(validation.reason);
        setStep('blocked');
        return;
      }
      
      setScannedEmployee(match.employee);
      setStep('select-meal');
    } else {
      // Extract registration number for display
      const numbers = result.match(/\d+/g);
      const extractedReg = numbers ? numbers[numbers.length - 1] : 'nenhum';
      setErrorMessage(`Funcionário não encontrado.\n\nValor lido: "${result}"\nMatrícula extraída: ${extractedReg}\nTotal cadastrados: ${employees.length}\n\nVerifique se este funcionário está cadastrado no sistema.`);
      setStep('error');
    }
  }, [employees, validateWithdrawal]);

  const handleManualSubmit = () => {
    if (!manualCode.trim()) return;
    handleScan(manualCode.trim());
    setManualCode('');
    setShowManualInput(false);
  };

  const handleConfirmWithdrawal = () => {
    if (!scannedEmployee || !selectedMealType || !currentPeriod) return;

    const newWithdrawal: Withdrawal = {
      id: crypto.randomUUID(),
      employeeId: scannedEmployee.id,
      employeeName: scannedEmployee.name,
      employeeRegistration: scannedEmployee.registration,
      mealType: selectedMealType,
      period: currentPeriod,
      date: new Date(),
    };

    setWithdrawals([...withdrawals, newWithdrawal]);
    setStep('success');
    
    toast({
      title: 'Retirada registrada!',
      description: `${scannedEmployee.name} - ${selectedMealType === 'bebida' ? 'Bebida' : selectedMealType === 'comestivel' ? 'Comestível' : 'Completo'}`,
    });
  };

  const handleReset = () => {
    setStep('scanning');
    setScannedEmployee(null);
    setSelectedMealType(null);
    setErrorMessage('');
    setBlockReason('');
    setManualCode('');
    setShowManualInput(false);
  };

  const todayWithdrawalsCount = useMemo(() => 
    withdrawals.filter(w => isToday(new Date(w.date))).length
  , [withdrawals]);

  return (
    <Layout>
      <div className="max-w-2xl mx-auto space-y-6 pb-20 md:pb-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="inline-flex items-center justify-center rounded-full bg-primary/10 p-3 mb-4"
          >
            <QrCode className="h-8 w-8 text-primary" />
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="font-display text-3xl font-bold text-foreground"
          >
            Scanner QR Code
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="text-muted-foreground"
          >
            Escaneie o QR Code do funcionário para registrar a retirada
          </motion.p>
        </div>

        {/* Period Indicator - Always visible */}
        {step === 'scanning' && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <PeriodIndicator period={currentPeriod} todayCount={todayWithdrawalsCount} />
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {step === 'scanning' && (
            <motion.div
              key="scanning"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-4"
            >
              <QRScanner onScan={handleScan} onRawScan={handleRawScan} isActive={step === 'scanning'} />
              

              {/* Debug Card */}
              <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Bug className="h-4 w-4" />
                  <span>Debug — Leituras do Scanner</span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {employees.length} funcionário(s) cadastrados
                  </span>
                </div>
                
                {/* Show first 5 registered employees for comparison */}
                {employees.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-muted-foreground">Funcionários cadastrados (primeiros 5):</p>
                    <div className="max-h-28 overflow-y-auto space-y-0.5">
                      {employees.slice(0, 5).map((emp, i) => (
                        <div key={i} className="text-xs font-mono p-1 rounded bg-secondary text-foreground">
                          #{emp.registration} | {emp.name} | qr: "{emp.qrCode}"
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {debugLog.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Nenhuma leitura ainda. Aponte a câmera para um QR Code.</p>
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
                          <div className="text-muted-foreground pl-4 space-y-0.5">
                            {entry.strategies.map((s, j) => (
                              <div key={j}>{s}</div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              
            </motion.div>
          )}

          {step === 'select-meal' && scannedEmployee && (
            <motion.div
              key="select-meal"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              {/* Employee Card */}
              <EmployeeCard 
                employee={scannedEmployee} 
                withdrawals={withdrawals}
                currentPeriod={currentPeriod}
              />

              {/* Meal Type Selection */}
              <div className="space-y-4">
                <h2 className="font-display text-xl font-semibold text-center text-foreground">
                  Selecione o tipo de retirada
                </h2>
                <MealTypeSelector
                  selected={selectedMealType}
                  onSelect={setSelectedMealType}
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={handleReset}
                  className="flex-1 h-12"
                >
                  Cancelar
                </Button>
                <Button
                  onClick={handleConfirmWithdrawal}
                  disabled={!selectedMealType}
                  className="flex-1 h-12 text-lg gradient-primary text-primary-foreground shadow-button"
                >
                  Confirmar Retirada
                </Button>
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
                <h2 className="font-display text-2xl font-bold text-foreground">
                  Funcionário Não Encontrado
                </h2>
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
                          {debugLog[0].strategies.map((s, j) => (
                            <div key={j}>{s}</div>
                          ))}
                        </div>
                      </details>
                    )}
                    <div className="border-t border-border pt-2">
                      <p className="text-xs text-muted-foreground">
                        {employees.length === 0 
                          ? '⚠️ Nenhum funcionário cadastrado! Cadastre funcionários primeiro.'
                          : `${employees.length} funcionário(s) cadastrados. Verifique se a matrícula do QR corresponde a um cadastro.`
                        }
                      </p>
                    </div>
                  </div>
                )}
                {debugLog.length === 0 && (
                  <p className="mt-3 text-sm text-muted-foreground">
                    {errorMessage}
                  </p>
                )}
              </div>
              <div className="flex gap-3">
                <Button onClick={handleReset} size="lg" variant="outline">
                  Tentar Novamente
                </Button>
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
