import { Sun, Moon, Clock } from 'lucide-react';
import { Period } from '@/types';

interface PeriodIndicatorProps {
  period: Period | null;
  todayCount: number;
}

export function PeriodIndicator({ period, todayCount }: PeriodIndicatorProps) {
  const getPeriodInfo = () => {
    if (period === 'morning') {
      return {
        label: 'Período: MANHÃ',
        icon: Sun,
        className: 'bg-warning/10 text-warning border-warning/30',
      };
    }
    if (period === 'afternoon') {
      return {
        label: 'Período: TARDE',
        icon: Moon,
        className: 'bg-info/10 text-info border-info/30',
      };
    }
    return {
      label: 'Fora do horário',
      icon: Clock,
      className: 'bg-muted text-muted-foreground border-border',
    };
  };

  const { label, icon: Icon, className } = getPeriodInfo();

  return (
    <div className="flex items-center justify-between gap-4 flex-wrap">
      <div className={`flex items-center gap-2 px-4 py-2 rounded-full border-2 font-semibold ${className}`}>
        <Icon className="h-5 w-5" />
        {label}
      </div>
      <div className="text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{todayCount}</span> retiradas hoje
      </div>
    </div>
  );
}
