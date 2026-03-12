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
      className="p-3 rounded-xl bg-primary/5 border-2 border-primary/30 shadow-card"
    >
      <div className="flex items-center gap-3">
        <div className="rounded-full bg-primary/10 p-2">
          <User className="h-6 w-6 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-muted-foreground">Funcionário identificado</p>
          <p className="font-display text-lg font-bold text-foreground truncate">
            {employee.name}
          </p>
          <p className="text-xs text-muted-foreground">
            {employee.registration} • {employee.department}
          </p>
        </div>
        <div className="flex flex-col gap-1">
          <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
            morningDone 
              ? 'bg-success/10 text-success' 
              : currentPeriod === 'morning'
                ? 'bg-primary/10 text-primary'
                : 'bg-muted text-muted-foreground'
          }`}>
            {morningDone ? <Check className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
            Manhã
          </div>
          <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
            afternoonDone 
              ? 'bg-success/10 text-success' 
              : currentPeriod === 'afternoon'
                ? 'bg-primary/10 text-primary'
                : 'bg-muted text-muted-foreground'
          }`}>
            {afternoonDone ? <Check className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
            Tarde
          </div>
        </div>
      </div>
    </motion.div>
  );
}
