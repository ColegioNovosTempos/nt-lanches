import { motion } from 'framer-motion';
import { Check, User, Clock } from 'lucide-react';
import { Employee, Withdrawal, Period } from '@/types';
import { isToday } from 'date-fns';

interface EmployeeCardProps {
  employee: Employee;
  withdrawals: Withdrawal[];
  currentPeriod: Period | null;
}

export function EmployeeCard({ employee, withdrawals, currentPeriod }: EmployeeCardProps) {
  const todayWithdrawals = withdrawals.filter(w => 
    w.employeeId === employee.id && isToday(new Date(w.date))
  );
  
  const morningDone = todayWithdrawals.some(w => w.period === 'morning');
  const afternoonDone = todayWithdrawals.some(w => w.period === 'afternoon');

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-6 rounded-xl bg-primary/5 border-2 border-primary/30 shadow-card"
    >
      <div className="flex items-start gap-4">
        {/* Avatar */}
        <div className="rounded-full bg-primary/10 p-4">
          <User className="h-10 w-10 text-primary" />
        </div>
        
        {/* Info */}
        <div className="flex-1 space-y-3">
          <div>
            <p className="text-sm text-muted-foreground">Funcionário identificado</p>
            <p className="font-display text-2xl font-bold text-foreground">
              {employee.name}
            </p>
            <p className="text-sm text-muted-foreground">
              {employee.registration} • {employee.department}
            </p>
          </div>
          
          {/* Period Status */}
          <div className="flex gap-4">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${
              morningDone 
                ? 'bg-success/10 text-success' 
                : currentPeriod === 'morning'
                  ? 'bg-primary/10 text-primary'
                  : 'bg-muted text-muted-foreground'
            }`}>
              {morningDone ? (
                <Check className="h-4 w-4" />
              ) : (
                <Clock className="h-4 w-4" />
              )}
              Manhã
            </div>
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${
              afternoonDone 
                ? 'bg-success/10 text-success' 
                : currentPeriod === 'afternoon'
                  ? 'bg-primary/10 text-primary'
                  : 'bg-muted text-muted-foreground'
            }`}>
              {afternoonDone ? (
                <Check className="h-4 w-4" />
              ) : (
                <Clock className="h-4 w-4" />
              )}
              Tarde
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
