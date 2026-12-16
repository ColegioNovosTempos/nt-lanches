import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, UserSearch, ScanFace } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { QRScanner } from '@/components/QRScanner';
import { PeriodIndicator } from '@/components/scanner/PeriodIndicator';
import { ManualEntryScreen } from '@/components/scanner/ManualEntryScreen';
import { ScannerNotice, ScannerQueuePanel } from '@/components/scanner/ScannerQueuePanel';
import { Button } from '@/components/ui/button';
import { useEmployees } from '@/hooks/useEmployees';
import { useWithdrawals } from '@/hooks/useWithdrawals';
import { useAdmin } from '@/contexts/AdminContext';
import { useUnit } from '@/contexts/UnitContext';
import { findEmployeeByQR } from '@/lib/qrMatching';
import { useFaceReader } from '@/hooks/useFaceReader';
import { findFaceMatch, readFaceProfiles } from '@/lib/faceProfiles';
import { connectFaceTerminal, disconnectFaceTerminal, findRemoteFace, readFaceTerminal } from '@/lib/faceEnrollment';
import { Employee, MealType, Period, Withdrawal } from '@/types';
import { isToday } from 'date-fns';

const UNIVERSAL_QR_PATTERNS = ['UNIVERSAL', 'NOVOS TEMPOS', 'MANUAL', 'NT LANCHES', 'NT LANCHONETE'];
const MESSAGE_DURATION_MS = 3000;

type QueueEntry = {
  employee: Employee;
  isManual: boolean;
  isFacial: boolean;
};

type CameraFeedback = {
  type: 'released' | 'duplicate';
};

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
  return UNIVERSAL_QR_PATTERNS.some(pattern => normalized.includes(pattern));
}

function isDuplicateReason(reason: string): boolean {
  return /já realizou retirada|já foi registrada/i.test(reason);
}

export default function Scanner() {
  const [queue, setQueue] = useState<QueueEntry[]>([]);
  const [selectedMealType, setSelectedMealType] = useState<MealType | null>(null);
  const [manualEntryOpen, setManualEntryOpen] = useState(false);
  const [feedback, setFeedback] = useState<CameraFeedback | null>(null);
  const [notice, setNotice] = useState<ScannerNotice | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { employees, loading, refetch, getEmployeeById } = useEmployees();
  const { withdrawals, addWithdrawal, getTodayWithdrawals } = useWithdrawals();
  const { settings, isAdmin } = useAdmin();
  const { currentUnit } = useUnit();

  const queueRef = useRef<QueueEntry[]>([]);
  const feedbackRef = useRef<CameraFeedback | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const isSubmittingRef = useRef(false);
  const activeUnitRef = useRef(currentUnit);
  activeUnitRef.current = currentUnit;

  const [currentPeriod, setCurrentPeriod] = useState<Period | null>(() => getCurrentPeriod(settings));

  useEffect(() => {
    setCurrentPeriod(getCurrentPeriod(settings));
    const interval = setInterval(() => setCurrentPeriod(getCurrentPeriod(settings)), 60000);
    return () => clearInterval(interval);
  }, [settings]);

  const showFeedback = useCallback((type: CameraFeedback['type']) => {
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    const nextFeedback = { type };
    feedbackRef.current = nextFeedback;
    setFeedback(nextFeedback);
    feedbackTimerRef.current = window.setTimeout(() => {
      feedbackRef.current = null;
      setFeedback(null);
      feedbackTimerRef.current = null;
    }, MESSAGE_DURATION_MS);
  }, []);

  const showNotice = useCallback((nextNotice: ScannerNotice) => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    setNotice(nextNotice);
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, MESSAGE_DURATION_MS);
  }, []);

  useEffect(() => () => {
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
  }, []);

  const validateWithdrawal = useCallback((
    employee: Employee,
    facial = false,
    withdrawalRecords: Withdrawal[] = withdrawals,
  ): { valid: boolean; reason: string } => {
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
    if (settings.blockAfterWithdrawal || facial) {
      const todayWithdrawals = withdrawalRecords.filter(withdrawal =>
        withdrawal.employeeId === employee.id &&
        isToday(new Date(withdrawal.date)) &&
        withdrawal.period === livePeriod
      );
      if (todayWithdrawals.length > 0) {
        const periodName = livePeriod === 'morning' ? 'manhã' : 'tarde';
        return { valid: false, reason: `Já realizou retirada no período da ${periodName} hoje.` };
      }
    }
    const maxPerDay = employee.maxWithdrawalsPerDay ?? settings.maxWithdrawalsPerDay;
    const todayTotal = withdrawalRecords.filter(withdrawal =>
      withdrawal.employeeId === employee.id && isToday(new Date(withdrawal.date))
    ).length;
    if (todayTotal >= maxPerDay) {
      return { valid: false, reason: `Limite de ${maxPerDay} retirada${maxPerDay > 1 ? 's' : ''} por dia atingido.` };
    }
    return { valid: true, reason: '' };
  }, [settings, withdrawals]);

  const showBlocked = useCallback((reason: string) => {
    if (isDuplicateReason(reason)) showFeedback('duplicate');
    showNotice({ variant: 'error', title: reason });
  }, [showFeedback, showNotice]);

  const enqueueEmployee = useCallback((employee: Employee, origin: 'qr' | 'manual' | 'facial') => {
    if (queueRef.current.some(entry => entry.employee.id === employee.id)) {
      showNotice({ variant: 'error', title: `${employee.name} já está na fila.` });
      return;
    }
    const nextQueue = [...queueRef.current, {
      employee,
      isManual: origin === 'manual',
      isFacial: origin === 'facial',
    }];
    queueRef.current = nextQueue;
    setQueue(nextQueue);
    showFeedback('released');
  }, [showFeedback, showNotice]);

  const removeFromQueue = useCallback((employeeId: string) => {
    const nextQueue = queueRef.current.filter(entry => entry.employee.id !== employeeId);
    queueRef.current = nextQueue;
    setQueue(nextQueue);
  }, []);

  const handleSelectEmployee = useCallback((employee: Employee) => {
    setManualEntryOpen(false);
    const validation = validateWithdrawal(employee);
    if (!validation.valid) {
      showBlocked(validation.reason);
      return;
    }
    enqueueEmployee(employee, 'manual');
  }, [enqueueEmployee, showBlocked, validateWithdrawal]);

  const handleScan = useCallback((result: string) => {
    if (feedbackRef.current) return;
    if (isUniversalQR(result)) {
      setManualEntryOpen(true);
      return;
    }

    const match = findEmployeeByQR(result, employees);
    if (!match.employee) {
      showNotice({
        variant: 'error',
        title: 'Não foi possível identificar este QR Code. Tente novamente ou localize o funcionário pela entrada manual.',
      });
      return;
    }

    const validation = validateWithdrawal(match.employee);
    if (!validation.valid) {
      showBlocked(validation.reason);
      return;
    }
    enqueueEmployee(match.employee, 'qr');
  }, [employees, enqueueEmployee, showBlocked, showNotice, validateWithdrawal]);

  const [cameraVideo, setCameraVideo] = useState<HTMLVideoElement | null>(null);
  const [terminal, setTerminal] = useState(readFaceTerminal);
  const [terminalBusy, setTerminalBusy] = useState(false);
  const [terminalMessage, setTerminalMessage] = useState('');
  const lastFace = useRef<string | null>(null);
  const sharedVideo = useRef<HTMLVideoElement | null>(null);
  const handleCameraVideo = useCallback((video: HTMLVideoElement | null) => {
    if (!video) {
      lastFace.current = null;
      if (sharedVideo.current) sharedVideo.current.onabort = null;
    }
    sharedVideo.current = video;
    setCameraVideo(video);
  }, []);

  const handleFace = async (descriptor: number[], signal: AbortSignal) => {
    if (signal.aborted || feedbackRef.current) return '';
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
    if (signal.aborted || feedbackRef.current || activeUnitRef.current !== currentUnit) return '';
    const employee = employees.find(candidate => candidate.id === id);
    if (!employee) {
      lastFace.current = null;
      return 'Rosto não reconhecido. Use o QR Code ou a entrada manual.';
    }
    if (employee.id !== lastFace.current) {
      lastFace.current = employee.id;
      return 'Mantenha o rosto parado…';
    }
    lastFace.current = null;
    const validation = validateWithdrawal(employee, true);
    if (!validation.valid) {
      showBlocked(validation.reason);
      return '';
    }
    enqueueEmployee(employee, 'facial');
    return '';
  };

  const faceStatus = useFaceReader({
    video: cameraVideo,
    active: !feedback && !loading && employees.length > 0,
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

  useEffect(() => {
    queueRef.current = [];
    setQueue([]);
    setSelectedMealType(null);
    setManualEntryOpen(false);
    feedbackRef.current = null;
    setFeedback(null);
    setNotice(null);
    lastFace.current = null;
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
  }, [currentUnit]);

  const currentQueueEntry = queue[0] ?? null;
  const currentEmployeeId = currentQueueEntry?.employee.id ?? null;
  useEffect(() => setSelectedMealType(null), [currentEmployeeId]);

  const handleConfirmWithdrawal = async () => {
    const entry = queueRef.current[0];
    const mealType = selectedMealType;
    const unit = currentUnit;
    if (!entry || !mealType || !unit || isSubmittingRef.current) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    const livePeriod = getCurrentPeriod(settings);
    if (!livePeriod) {
      showNotice({ variant: 'error', title: 'Fora do horário de retirada.' });
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      return;
    }

    try {
      const employee = await getEmployeeById(entry.employee.id);
      const freshWithdrawals = await getTodayWithdrawals(employee.id, unit);
      if (activeUnitRef.current !== unit) return;

      const validation = validateWithdrawal(employee, entry.isFacial, freshWithdrawals);
      if (!validation.valid) {
        removeFromQueue(employee.id);
        showBlocked(validation.reason);
        return;
      }

      const result = await addWithdrawal({
        employeeId: employee.id,
        employeeName: employee.name,
        employeeRegistration: employee.registration,
        mealType,
        period: livePeriod,
        date: new Date(),
        isManual: entry.isManual,
        isFacial: entry.isFacial && !entry.isManual,
        unit,
      });
      if (activeUnitRef.current !== unit) return;

      if (result === 'duplicate') {
        removeFromQueue(employee.id);
        showBlocked(`Esta retirada já foi registrada no período da ${livePeriod === 'morning' ? 'manhã' : 'tarde'} hoje.`);
        return;
      }

      removeFromQueue(employee.id);
      showNotice({ variant: 'success', title: 'Retirada registrada!', name: employee.name });
    } catch (error) {
      if (activeUnitRef.current !== unit) return;
      const message = error instanceof Error
        ? error.message
        : error && typeof error === 'object' && 'message' in error
          ? String(error.message)
          : '';
      if (message === 'Este funcionário está bloqueado para retiradas.') {
        removeFromQueue(entry.employee.id);
        showBlocked(message);
        return;
      }
      console.error('Error saving withdrawal:', error);
      showNotice({ variant: 'error', title: 'Não foi possível salvar a retirada. Tente novamente.' });
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const todayWithdrawalsCount = useMemo(() =>
    withdrawals.filter(withdrawal => isToday(new Date(withdrawal.date))).length,
    [withdrawals]
  );

  const cameraOverlay = feedback ? (
    <div className={`pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 p-6 text-center ${
      feedback.type === 'released' ? 'bg-success/95 text-success-foreground' : 'bg-destructive/95 text-destructive-foreground'
    }`} role="status">
      {feedback.type === 'released'
        ? <CheckCircle2 aria-hidden="true" className="h-14 w-14" />
        : <AlertTriangle aria-hidden="true" className="h-14 w-14" />}
      <p className="font-display text-2xl font-bold">
        {feedback.type === 'released' ? 'Liberado' : 'Já pegou o lanche'}
      </p>
    </div>
  ) : null;

  return (
    <Layout>
      <div className="max-w-md mx-auto space-y-3 pb-20 md:pb-8">
        <PeriodIndicator period={currentPeriod} todayCount={todayWithdrawalsCount} />

        <div className="space-y-4">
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

          <QRScanner
            onScan={handleScan}
            onVideo={handleCameraVideo}
            isActive={!loading && employees.length > 0}
            overlay={cameraOverlay}
          />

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

          {manualEntryOpen ? (
            <ManualEntryScreen
              employees={employees}
              onSelectEmployee={handleSelectEmployee}
              onCancel={() => setManualEntryOpen(false)}
            />
          ) : (
            <Button
              variant="outline"
              onClick={() => { lastFace.current = null; setManualEntryOpen(true); }}
              className="w-full h-14 gap-3 border-dashed border-2 rounded-2xl text-base font-medium hover:bg-primary/5 hover:border-primary/40 transition-all"
              disabled={loading || employees.length === 0}
            >
              <UserSearch className="h-5 w-5 text-primary" />
              Entrada Manual (sem QR Code)
            </Button>
          )}
        </div>
      </div>

      <ScannerQueuePanel
        employee={currentQueueEntry?.employee ?? null}
        isManual={currentQueueEntry?.isManual ?? false}
        queueSize={queue.length}
        selectedMealType={selectedMealType}
        isSubmitting={isSubmitting}
        notice={notice}
        onSelectMealType={setSelectedMealType}
        onCancel={() => currentQueueEntry && removeFromQueue(currentQueueEntry.employee.id)}
        onConfirm={() => void handleConfirmWithdrawal()}
      />
    </Layout>
  );
}
