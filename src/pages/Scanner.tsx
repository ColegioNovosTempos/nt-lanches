import { useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, X, QrCode, AlertCircle, Ban } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { QRScanner } from '@/components/QRScanner';
import { MealTypeSelector } from '@/components/MealTypeSelector';
import { Button } from '@/components/ui/button';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useToast } from '@/hooks/use-toast';
import { useAdmin } from '@/contexts/AdminContext';
import { Employee, Withdrawal, MealType, Period, DEFAULT_SETTINGS, SystemSettings } from '@/types';
import { format, isToday, parse, isWithinInterval } from 'date-fns';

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
    const todayTotal = withdrawals.filter(w => 
      w.employeeId === employee.id && 
      isToday(new Date(w.date))
    ).length;
    
    if (todayTotal >= settings.maxWithdrawalsPerDay) {
      return { valid: false, reason: `Limite de ${settings.maxWithdrawalsPerDay} retiradas por dia atingido.` };
    }

    return { valid: true, reason: '' };
  }, [currentPeriod, settings, withdrawals]);

  const handleScan = useCallback((result: string) => {
    const employee = employees.find((e) => e.qrCode === result);
    
    if (employee) {
      const validation = validateWithdrawal(employee);
      
      if (!validation.valid) {
        setScannedEmployee(employee);
        setBlockReason(validation.reason);
        setStep('blocked');
        return;
      }
      
      setScannedEmployee(employee);
      setStep('select-meal');
    } else {
      setErrorMessage('Funcionário não encontrado. Verifique se o QR Code está cadastrado.');
      setStep('error');
    }
  }, [employees, validateWithdrawal]);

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
  };

  return (
    <Layout>
      <div className="max-w-2xl mx-auto space-y-8 pb-20 md:pb-8">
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

        <AnimatePresence mode="wait">
          {step === 'scanning' && (
            <motion.div
              key="scanning"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <QRScanner onScan={handleScan} isActive={step === 'scanning'} />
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
              {/* Employee Info */}
              <div className="p-6 rounded-xl bg-primary/5 border border-primary/20 text-center">
                <div className="inline-flex items-center justify-center rounded-full bg-primary/10 p-3 mb-3">
                  <Check className="h-6 w-6 text-primary" />
                </div>
                <p className="text-sm text-muted-foreground">Funcionário identificado</p>
                <p className="font-display text-xl font-bold text-foreground mt-1">
                  {scannedEmployee.name}
                </p>
                <p className="text-sm text-muted-foreground">
                  {scannedEmployee.registration} • {scannedEmployee.department}
                </p>
              </div>

              {/* Meal Type Selection */}
              <div className="space-y-4">
                <h2 className="font-display text-lg font-semibold text-center text-foreground">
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
                  className="flex-1"
                >
                  Cancelar
                </Button>
                <Button
                  onClick={handleConfirmWithdrawal}
                  disabled={!selectedMealType}
                  className="flex-1 gradient-primary text-primary-foreground shadow-button"
                >
                  Confirmar Retirada
                </Button>
              </div>
            </motion.div>
          )}

          {step === 'success' && (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="flex flex-col items-center gap-6 py-12"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', delay: 0.1 }}
                className="rounded-full bg-success p-6"
              >
                <Check className="h-12 w-12 text-success-foreground" />
              </motion.div>
              <div className="text-center">
                <h2 className="font-display text-2xl font-bold text-foreground">
                  Retirada Registrada!
                </h2>
                <p className="text-muted-foreground mt-2">
                  A retirada foi salva com sucesso
                </p>
              </div>
              <Button onClick={handleReset} size="lg" className="gradient-primary text-primary-foreground">
                Nova Leitura
              </Button>
            </motion.div>
          )}

          {step === 'blocked' && scannedEmployee && (
            <motion.div
              key="blocked"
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
                <Ban className="h-12 w-12 text-destructive-foreground" />
              </motion.div>
              <div className="text-center">
                <h2 className="font-display text-2xl font-bold text-foreground">
                  Retirada Bloqueada
                </h2>
                <p className="font-medium text-foreground mt-2">
                  {scannedEmployee.name}
                </p>
                <p className="text-destructive mt-2 max-w-sm font-medium">
                  {blockReason}
                </p>
              </div>
              <Button onClick={handleReset} size="lg" variant="outline">
                Nova Leitura
              </Button>
            </motion.div>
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
              <div className="text-center">
                <h2 className="font-display text-2xl font-bold text-foreground">
                  Erro na Leitura
                </h2>
                <p className="text-muted-foreground mt-2 max-w-sm">
                  {errorMessage}
                </p>
              </div>
              <Button onClick={handleReset} size="lg" variant="outline">
                Tentar Novamente
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
}
