import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { format, startOfDay, endOfDay, isWithinInterval } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { 
  FileSpreadsheet, 
  FileText, 
  Calendar, 
  Filter,
  Download,
  Trash2
} from 'lucide-react';
import { Layout } from '@/components/Layout';
import { WithdrawalTable } from '@/components/WithdrawalTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useToast } from '@/hooks/use-toast';
import { exportToPDF, exportToExcel } from '@/lib/exportUtils';
import { Withdrawal, MealType } from '@/types';
import { cn } from '@/lib/utils';

export default function History() {
  const [withdrawals, setWithdrawals] = useLocalStorage<Withdrawal[]>('withdrawals', []);
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({
    from: undefined,
    to: undefined,
  });
  const [mealTypeFilter, setMealTypeFilter] = useState<MealType | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const { toast } = useToast();

  const filteredWithdrawals = useMemo(() => {
    return withdrawals
      .filter((w) => {
        // Date filter
        if (dateRange.from && dateRange.to) {
          const withdrawalDate = new Date(w.date);
          if (!isWithinInterval(withdrawalDate, {
            start: startOfDay(dateRange.from),
            end: endOfDay(dateRange.to),
          })) {
            return false;
          }
        }

        // Meal type filter
        if (mealTypeFilter !== 'all' && w.mealType !== mealTypeFilter) {
          return false;
        }

        // Search filter
        if (searchTerm) {
          const search = searchTerm.toLowerCase();
          return (
            w.employeeName.toLowerCase().includes(search) ||
            w.employeeRegistration.toLowerCase().includes(search)
          );
        }

        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [withdrawals, dateRange, mealTypeFilter, searchTerm]);

  const handleExportPDF = () => {
    if (filteredWithdrawals.length === 0) {
      toast({
        title: 'Nenhum dado para exportar',
        description: 'Não há retiradas para gerar o relatório',
        variant: 'destructive',
      });
      return;
    }
    exportToPDF(filteredWithdrawals);
    toast({
      title: 'PDF gerado!',
      description: 'O relatório foi baixado com sucesso',
    });
  };

  const handleExportExcel = () => {
    if (filteredWithdrawals.length === 0) {
      toast({
        title: 'Nenhum dado para exportar',
        description: 'Não há retiradas para gerar a planilha',
        variant: 'destructive',
      });
      return;
    }
    exportToExcel(filteredWithdrawals);
    toast({
      title: 'Excel gerado!',
      description: 'A planilha foi baixada com sucesso',
    });
  };

  const handleDeleteWithdrawal = (id: string) => {
    setWithdrawals(withdrawals.filter((w) => w.id !== id));
    toast({
      title: 'Retirada removida',
      description: 'O registro foi excluído com sucesso',
    });
  };

  const handleClearAll = () => {
    setWithdrawals([]);
    toast({
      title: 'Histórico limpo',
      description: 'Todos os registros foram removidos',
    });
  };

  const clearFilters = () => {
    setDateRange({ from: undefined, to: undefined });
    setMealTypeFilter('all');
    setSearchTerm('');
  };

  return (
    <Layout>
      <div className="space-y-6 pb-20 md:pb-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <motion.h1
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="font-display text-3xl font-bold text-foreground"
            >
              Histórico
            </motion.h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="text-muted-foreground"
            >
              Visualize e exporte os registros de retiradas
            </motion.p>
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleExportExcel}
              className="gap-2"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Excel
            </Button>
            <Button
              variant="outline"
              onClick={handleExportPDF}
              className="gap-2"
            >
              <FileText className="h-4 w-4" />
              PDF
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="icon">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Limpar todo o histórico?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Esta ação não pode ser desfeita. Todos os registros de retiradas serão removidos permanentemente.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleClearAll}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    Limpar Tudo
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        {/* Filters */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-xl bg-card border border-border"
        >
          {/* Search */}
          <div className="space-y-2">
            <Label>Buscar</Label>
            <Input
              placeholder="Nome ou matrícula..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Date Range */}
          <div className="space-y-2">
            <Label>Período</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    'w-full justify-start text-left font-normal',
                    !dateRange.from && 'text-muted-foreground'
                  )}
                >
                  <Calendar className="mr-2 h-4 w-4" />
                  {dateRange.from ? (
                    dateRange.to ? (
                      <>
                        {format(dateRange.from, 'dd/MM')} - {format(dateRange.to, 'dd/MM')}
                      </>
                    ) : (
                      format(dateRange.from, 'dd/MM/yyyy')
                    )
                  ) : (
                    'Selecionar datas'
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <CalendarComponent
                  initialFocus
                  mode="range"
                  defaultMonth={dateRange.from}
                  selected={{ from: dateRange.from, to: dateRange.to }}
                  onSelect={(range) => setDateRange({ from: range?.from, to: range?.to })}
                  numberOfMonths={2}
                  locale={ptBR}
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Meal Type */}
          <div className="space-y-2">
            <Label>Tipo de refeição</Label>
            <Select value={mealTypeFilter} onValueChange={(v) => setMealTypeFilter(v as MealType | 'all')}>
              <SelectTrigger>
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="bebida">Bebida</SelectItem>
                <SelectItem value="comestivel">Comestível</SelectItem>
                <SelectItem value="completo">Completo</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Clear Filters */}
          <div className="flex items-end">
            <Button
              variant="ghost"
              onClick={clearFilters}
              className="w-full gap-2"
            >
              <Filter className="h-4 w-4" />
              Limpar Filtros
            </Button>
          </div>
        </motion.div>

        {/* Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex items-center justify-between p-4 rounded-xl bg-secondary/50 border border-border"
        >
          <p className="text-sm text-muted-foreground">
            Mostrando <span className="font-semibold text-foreground">{filteredWithdrawals.length}</span> de{' '}
            <span className="font-semibold text-foreground">{withdrawals.length}</span> retiradas
          </p>
          {filteredWithdrawals.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportPDF}
              className="gap-2"
            >
              <Download className="h-4 w-4" />
              Exportar filtrados
            </Button>
          )}
        </motion.div>

        {/* Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <WithdrawalTable
            withdrawals={filteredWithdrawals}
            onDelete={handleDeleteWithdrawal}
            showDelete
          />
        </motion.div>
      </div>
    </Layout>
  );
}
