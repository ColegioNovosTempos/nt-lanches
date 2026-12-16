import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, AlertTriangle, UserSearch, ScanFace } from 'lucide-react';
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
import { useFaceReader } from '@/hooks/useFaceReader';
import { findFaceMatch, readFaceProfiles } from '@/lib/faceProfiles';
import { connectFaceTerminal, disconnectFaceTerminal, findRemoteFace, readFaceTerminal } from '@/lib/faceEnrollment';
import { Employee, MealType, Period } from '@/types';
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
  const [isFacialEntry, setIsFacialEntry] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [blockReason, setBlockReason] = useState('');
  
  const { employees, loading, refetch, getEmployeeById } = useEmployees();
  const { withdrawals, addWithdrawal } = useWithdrawals();
  const { settings, isAdmin } = useAdmin();
  const { currentUnit } = useUnit();
  const { toast } = useToast();

  const [currentPeriod, setCurrentPeriod] = useState<Period | null>(() => getCurrentPeriod(settings));

  useEffect(() => {
    setCurrentPeriod(getCurrentPeriod(settings));
    const interval = setInterval(() => {
      setCurrentPeriod(getCurrentPeriod(settings));
    }, 60000);
    return () => clearInterval(interval);
  }, [settings]);

  const validateWithdrawal = useCallback((employee: Employee, facial = false): { valid: boolean; reason: string } => {
    // Always recalculate period at validation time for accuracy
    const livePeriod = getCurrentPeriod(settings);
    if (!employee.canWithdraw) {
      return { valid: false, reason: 'Este funcionário está bloqueado para retiradas.' };
    }
    if (employee.specialSchedule && !isWithinSpecialSchedule(employee)) {
      return { valid: false, reason: `Fora do horário permitido. Horário: ${employee.specialSchedule.startTime} - ${employee.specialSchedule.endTime}` };
    }
    if (!livePeriod) {
      return { valid: false, reason: 'Fora do horário de retirada.' };
    }
    if (!employee.allowedPeriods.includes(livePeriod)) {
      const periodName = livePeriod === 'morning' ? 'manhã' : 'tarde';
      return { valid: false, reason: `Funcionário não autorizado para o período da ${periodName}.` };
    }
    // Facial recognition always blocks a second withdrawal in the same period.
    if (settings.blockAfterWithdrawal || facial) {
      const todayWithdrawals = withdrawals.filter(w => 
        w.employeeId === employee.id && 
        isToday(new Date(w.date)) &&
        w.period === livePeriod
      );
      if (todayWithdrawals.length > 0) {
        const periodName = livePeriod === 'morning' ? 'manhã' : 'tarde';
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
  }, [settings, withdrawals]);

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
    setIsFacialEntry(false);
    setStep('select-meal');
  }, [validateWithdrawal]);

  const isProcessingRef = useRef(false);

  const handleScan = useCallback((result: string) => {
    if (isProcessingRef.current) return;

    // Check for universal QR first
    if (isUniversalQR(result)) {
      isProcessingRef.current = true;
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
    
    isProcessingRef.current = true;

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
      setIsFacialEntry(false);
      setStep('select-meal');
    } else {
      setErrorMessage('Não foi possível identificar este QR Code. Tente novamente ou localize o funcionário pela entrada manual.');
      setStep('error');
    }
  }, [employees, validateWithdrawal]);

  // --- Facial recognition on the same camera as the QR reader ---
  const [cameraVideo, setCameraVideo] = useState<HTMLVideoElement | null>(null);
  const [terminal, setTerminal] = useState(readFaceTerminal);
  const [terminalBusy, setTerminalBusy] = useState(false);
  const [terminalMessage, setTerminalMessage] = useState('');
  const lastFace = useRef<string | null>(null);
  const sharedVideo = useRef<HTMLVideoElement | null>(null);
  const handleCameraVideo = useCallback((video: HTMLVideoElement | null) => {
    if (!video) {
      lastFace.current = null;
      // The library throws on an abort even during intentional shutdown.
      // Remove only that obsolete handler when our shared video is being released.
      if (sharedVideo.current) sharedVideo.current.onabort = null;
    }
    sharedVideo.current = video;
    setCameraVideo(video);
  }, []);

  const handleFace = async (descriptor: number[], signal: AbortSignal) => {
    if (signal.aborted || isProcessingRef.current) return '';
    let id: string | null;
    if (terminal) {
      if (Date.parse(terminal.expiresAt) <= Date.now()) return 'Ativação remota vencida. Peça a um administrador para reativar o terminal.';
      id = await findRemoteFace(terminal, descriptor, signal).catch((error: unknown) => {
        throw error instanceof Error ? error : new Error('Reconhecimento remoto indisponível.');
      });
    } else {
      const stored = readFaceProfiles();
      const profiles = Object.fromEntries(employees.filter(employee => stored[employee.id]).map(employee => [employee.id, stored[employee.id]]));
      if (Object.keys(profiles).length === 0) return '';
      id = findFaceMatch(descriptor, profiles);
    }
    if (signal.aborted || isProcessingRef.current || activeUnitRef.current !== currentUnit) return '';
    const employee = employees.find(candidate => candidate.id === id);
    if (!employee) {
      lastFace.current = null;
      return 'Rosto não reconhecido. Use o QR Code ou a entrada manual.';
    }
    // Two consecutive readings of the same person before releasing.
    if (employee.id !== lastFace.current) {
      lastFace.current = employee.id;
      return 'Mantenha o rosto parado…';
    }
    lastFace.current = null;
    isProcessingRef.current = true;
    const validation = validateWithdrawal(employee, true);
    setScannedEmployee(employee);
    if (!validation.valid) {
      setBlockReason(validation.reason);
      setStep('blocked');
      return '';
    }
    setIsManualEntry(false);
    setIsFacialEntry(true);
    setStep('select-meal');
    return '';
  };

  const faceStatus = useFaceReader({
    video: cameraVideo,
    active: step === 'scanning' && !loading && employees.length > 0,
    interval: terminal ? 900 : 400,
    onDescriptor: (descriptor, signal) => handleFace(descriptor, signal).catch((error: unknown) => {
      if (signal.aborted || activeUnitRef.current !== currentUnit) return '';
      lastFace.current = null;
      return terminal && error instanceof Error ? error.message : 'Não foi possível acessar os cadastros faciais. Use o QR Code.';
    }),
    onMiss: () => { lastFace.current = null; },
  });

  async function updateTerminal(disconnect: boolean) {
    if (terminalBusy) return;
    setTerminalBusy(true);
    setTerminalMessage('');
    try {
      if (disconnect && terminal) {
        await disconnectFaceTerminal(terminal);
        setTerminal(null);
        setTerminalMessage('Reconhecimento local ativado.');
      } else {
        setTerminal(await connectFaceTerminal());
        setTerminalMessage('Reconhecimento por cadastro via link ativado.');
      }
      lastFace.current = null;
    } catch (error) {
      setTerminalMessage(error instanceof Error ? error.message : 'Não foi possível atualizar o terminal.');
    } finally {
      setTerminalBusy(false);
    }
  }

  const isSubmittingRef = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const activeUnitRef = useRef(currentUnit);
  activeUnitRef.current = currentUnit;

  useEffect(() => {
    isProcessingRef.current = false;
    setStep('scanning');
    setScannedEmployee(null);
    setSelectedMealType(null);
    setIsManualEntry(false);
    setIsFacialEntry(false);
    setErrorMessage('');
    setBlockReason('');
    lastFace.current = null;
  }, [currentUnit]);

  const handleConfirmWithdrawal = async () => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);

    const livePeriod = getCurrentPeriod(settings);
    if (!scannedEmployee || !selectedMealType || !livePeriod || !currentUnit) {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      return;
    }

    try {
      const employee = await getEmployeeById(scannedEmployee.id);
      if (activeUnitRef.current !== currentUnit) return;
      setScannedEmployee(employee);
      const validation = validateWithdrawal(employee, isFacialEntry);
      if (!validation.valid) {
        setBlockReason(validation.reason);
        setStep('blocked');
        return;
      }
      const result = await addWithdrawal({
        employeeId: employee.id,
        employeeName: employee.name,
        employeeRegistration: employee.registration,
        mealType: selectedMealType,
        period: livePeriod,
        date: new Date(),
        isManual: isManualEntry,
        isFacial: isFacialEntry && !isManualEntry,
        unit: currentUnit,
      });

      if (activeUnitRef.current !== currentUnit) return;

      if (result === 'duplicate') {
        const periodName = livePeriod === 'morning' ? 'manhã' : 'tarde';
        setBlockReason(`Esta retirada já foi registrada no período da ${periodName} hoje.`);
        setStep('blocked');
        return;
      }

      toast({
        title: 'Retirada registrada!',
        description: `${scannedEmployee.name} - ${selectedMealType === 'bebida' ? 'Bebida' : selectedMealType === 'comestivel' ? 'Comestível' : 'Completo'}${isManualEntry ? ' (Manual)' : isFacialEntry ? ' (Facial)' : ''}`,
      });

      setStep('success');
    } catch (error) {
      if (activeUnitRef.current !== currentUnit) return;
      if (error && typeof error === 'object' && 'message' in error && error.message === 'Este funcionário está bloqueado para retiradas.') {
        setBlockReason(error.message);
        setStep('blocked');
        return;
      }
      console.error('Error saving withdrawal:', error);
      toast({
        title: 'Erro ao registrar',
        description: 'Não foi possível salvar a retirada. Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    isProcessingRef.current = false;
    isSubmittingRef.current = false;
    setStep('scanning');
    setScannedEmployee(null);
    setSelectedMealType(null);
    setIsManualEntry(false);
    setIsFacialEntry(false);
    setErrorMessage('');
    setBlockReason('');
    lastFace.current = null;
  };

  const todayWithdrawalsCount = useMemo(() => 
    withdrawals.filter(w => isToday(new Date(w.date))).length,
    [withdrawals]
  );

  return (
    <Layout>
      <div className="max-w-md mx-auto space-y-3 pb-20 md:pb-8">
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


              <QRScanner onScan={handleScan} onVideo={handleCameraVideo} isActive={step === 'scanning' && !loading && employees.length > 0} />

              <p role="status" className="flex min-h-5 items-center justify-center gap-2 text-center text-sm text-muted-foreground">
                <ScanFace aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
                {faceStatus || 'Mostre o QR Code ou olhe para a câmera.'}
              </p>

              {isAdmin && (
                <div className="space-y-2 rounded-xl border p-3">
                  <p className="text-sm">
                    {terminal ? 'Reconhecimento facial usando cadastros feitos por link.' : 'Ative este terminal para reconhecer rostos cadastrados por link.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" disabled={terminalBusy} onClick={() => void updateTerminal(false)}>
                      {terminal ? 'Renovar ativação remota' : 'Ativar cadastros por link'}
                    </Button>
                    {terminal && (
                      <Button variant="ghost" size="sm" disabled={terminalBusy} onClick={() => void updateTerminal(true)}>
                        Voltar aos cadastros locais
                      </Button>
                    )}
                  </div>
                  {terminalMessage && <p role="status" className="text-sm">{terminalMessage}</p>}
                </div>
              )}

              {/* Manual Entry Button */}
              <Button
                variant="outline"
                onClick={() => { isProcessingRef.current = true; lastFace.current = null; setIsFacialEntry(false); setIsManualEntry(true); setStep('manual-entry'); }}
                className="w-full h-14 gap-3 border-dashed border-2 rounded-2xl text-base font-medium hover:bg-primary/5 hover:border-primary/40 transition-all"
                disabled={loading || employees.length === 0}
              >
                <UserSearch className="h-5 w-5 text-primary" />
                Entrada Manual (sem QR Code)
              </Button>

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
              {isFacialEntry && !isManualEntry && (
                <div className="flex items-center justify-center">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
                    <ScanFace className="h-3 w-3" />
                    Reconhecimento facial
                  </span>
                </div>
              )}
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
                <Button variant="outline" onClick={handleReset} disabled={isSubmitting} className="flex-1 h-10">Cancelar</Button>
                <Button onClick={handleConfirmWithdrawal} disabled={!selectedMealType || isSubmitting} className="flex-1 h-10 text-sm gradient-primary text-primary-foreground shadow-button">{isSubmitting ? 'Conferindo...' : 'Confirmar'}</Button>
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
                <p className="mt-3 text-sm text-muted-foreground whitespace-pre-line">{errorMessage}</p>
              </div>
              <div className="flex gap-3">
                <Button onClick={handleReset} size="lg" variant="outline">Tentar Novamente</Button>
                <Button size="lg" variant="secondary" onClick={() => { setIsManualEntry(true); setStep('manual-entry'); }}>
                  <UserSearch className="h-4 w-4 mr-2" />
                  Entrada Manual
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
}
