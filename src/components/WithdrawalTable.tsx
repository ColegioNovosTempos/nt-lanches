import { motion } from 'framer-motion';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Coffee, Cookie, UtensilsCrossed, Trash2, Sun, Moon, UserSearch } from 'lucide-react';
import { Withdrawal, MealType, Period } from '@/types';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface WithdrawalTableProps {
  withdrawals: Withdrawal[];
  onDelete?: (id: string) => void;
  showDelete?: boolean;
}

const mealTypeConfig: Record<MealType, { label: string; icon: typeof Coffee; className: string }> = {
  bebida: { 
    label: 'Bebida', 
    icon: Coffee,
    className: 'bg-info/10 text-info border-info/20'
  },
  comestivel: { 
    label: 'Comestível', 
    icon: Cookie,
    className: 'bg-warning/10 text-warning border-warning/20'
  },
  completo: { 
    label: 'Completo', 
    icon: UtensilsCrossed,
    className: 'bg-success/10 text-success border-success/20'
  },
};

const periodConfig: Record<Period, { label: string; icon: typeof Sun; className: string }> = {
  morning: {
    label: 'Manhã',
    icon: Sun,
    className: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
  },
  afternoon: {
    label: 'Tarde',
    icon: Moon,
    className: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20',
  },
};

export function WithdrawalTable({ withdrawals, onDelete, showDelete = false }: WithdrawalTableProps) {
  if (withdrawals.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="rounded-full bg-muted p-4 mb-4">
          <UtensilsCrossed className="h-8 w-8 text-muted-foreground" />
        </div>
        <p className="text-lg font-medium text-foreground">Nenhuma retirada registrada</p>
        <p className="text-sm text-muted-foreground">As retiradas aparecerão aqui</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border overflow-hidden bg-card">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead className="font-semibold">Funcionário</TableHead>
            <TableHead className="font-semibold">Matrícula</TableHead>
            <TableHead className="font-semibold hidden md:table-cell">Departamento</TableHead>
            <TableHead className="font-semibold">Tipo</TableHead>
            <TableHead className="font-semibold">Período</TableHead>
            <TableHead className="font-semibold">Data</TableHead>
            <TableHead className="font-semibold">Hora</TableHead>
            {showDelete && <TableHead className="w-16"></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {withdrawals.map((withdrawal, index) => {
            const config = mealTypeConfig[withdrawal.mealType];
            const Icon = config.icon;
            const pConfig = periodConfig[withdrawal.period];
            const PIcon = pConfig?.icon || Sun;
            
            return (
              <motion.tr
                key={withdrawal.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className="hover:bg-muted/30 transition-colors"
              >
                <TableCell className="font-medium">
                  <div className="flex items-center gap-1.5">
                    {withdrawal.employeeName}
                    {withdrawal.isManual && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-medium text-accent-foreground">
                        <UserSearch className="h-2.5 w-2.5" />
                        Manual
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">{withdrawal.employeeRegistration}</TableCell>
                <TableCell className="text-muted-foreground hidden md:table-cell">{withdrawal.employeeDepartment || '-'}</TableCell>
                <TableCell>
                  <Badge variant="outline" className={cn('gap-1', config.className)}>
                    <Icon className="h-3 w-3" />
                    {config.label}
                  </Badge>
                </TableCell>
                <TableCell>
                  {pConfig ? (
                    <Badge variant="outline" className={cn('gap-1', pConfig.className)}>
                      <PIcon className="h-3 w-3" />
                      {pConfig.label}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">{withdrawal.period}</span>
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {format(new Date(withdrawal.date), "dd 'de' MMM", { locale: ptBR })}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {format(new Date(withdrawal.date), 'HH:mm')}
                </TableCell>
                {showDelete && onDelete && (
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onDelete(withdrawal.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                )}
              </motion.tr>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
