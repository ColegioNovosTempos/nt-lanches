import { useEffect, useMemo, useState, useDeferredValue } from 'react';
import { motion } from 'framer-motion';
import { format, startOfDay, endOfDay, isWithinInterval } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { FileSpreadsheet, FileText, Calendar, Filter, Download, Trash2, Coffee, Cookie, UtensilsCrossed, Sun, Moon, UserSearch, AlertTriangle, Loader2 } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { WithdrawalTable } from '@/components/WithdrawalTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useWithdrawals } from '@/hooks/useWithdrawals';
import { useUnit } from '@/contexts/UnitContext';
import { useToast } from '@/hooks/use-toast';
import { useAdmin } from '@/contexts/AdminContext';
import { exportToPDF, exportToExcel } from '@/lib/exportUtils';
import { MealType, Period } from '@/types';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default function History() {
  const { withdrawals, loading, deleteWithdrawal, deleteAllWithdrawals, fetchWithdrawalsForExport } = useWithdrawals();
  const { currentUnit } = useUnit();
  const { isAdmin } = useAdmin();
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({ from: undefined, to: undefined });
  const [mealTypeFilter, setMealTypeFilter] = useState<MealType | 'all'>('all');
  const [periodFilter, setPeriodFilter] = useState<Period | 'all'>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState(100);
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);
  const deferredSearchTerm = useDeferredValue(searchTerm);
  const { toast } = useToast();

  const TABLE_BATCH_SIZE = 100;

  // Get unique departments
  const departments = useMemo(() => {
    const depts = new Set(withdrawals.map(w => w.employeeDepartment || 'Sem departamento'));
    return Array.from(depts).sort();
  }, [withdrawals]);

  const filteredWithdrawals = useMemo(() => {
    return withdrawals
      .filter((w) => {
        // Tab filter
        if (activeTab === 'facial' && !w.isFacial) return false;
        if (activeTab === 'regular' && (w.isManual || w.isFacial)) return false;
        if (activeTab === 'manual' && !w.isManual) return false;

        if (dateRange.from && dateRange.to) {
          const withdrawalDate = new Date(w.date);
          if (!isWithinInterval(withdrawalDate, { start: startOfDay(dateRange.from), end: endOfDay(dateRange.to) })) return false;
        }
        if (mealTypeFilter !== 'all' && w.mealType !== mealTypeFilter) return false;
        if (periodFilter !== 'all' && w.period !== periodFilter) return false;
        if (departmentFilter !== 'all') {
          const dept = w.employeeDepartment || 'Sem departamento';
          if (dept !== departmentFilter) return false;
        }
        if (deferredSearchTerm) {
          const search = deferredSearchTerm.toLowerCase();
          return w.employeeName.toLowerCase().includes(search) || w.employeeRegistration.toLowerCase().includes(search);
        }
        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [withdrawals, dateRange, mealTypeFilter, periodFilter, departmentFilter, deferredSearchTerm, activeTab]);

  const visibleWithdrawals = useMemo(
    () => filteredWithdrawals.slice(0, visibleCount),
    [filteredWithdrawals, visibleCount]
  );

  useEffect(() => {
    setVisibleCount(TABLE_BATCH_SIZE);
  }, [dateRange, mealTypeFilter, periodFilter, departmentFilter, deferredSearchTerm, activeTab, currentUnit]);

  const manualCount = useMemo(() => withdrawals.filter(w => w.isManual).length, [withdrawals]);
  const facialCount = useMemo(() => withdrawals.filter(w => w.isFacial).length, [withdrawals]);

  const hasActiveFilters = searchTerm || dateRange.from || mealTypeFilter !== 'all' || periodFilter !== 'all' || departmentFilter !== 'all' || activeTab !== 'all';

  // Summary stats
  const stats = useMemo(() => ({
    total: filteredWithdrawals.length,
    bebida: filteredWithdrawals.filter(w => w.mealType === 'bebida').length,
    comestivel: filteredWithdrawals.filter(w => w.mealType === 'comestivel').length,
    completo: filteredWithdrawals.filter(w => w.mealType === 'completo').length,
    morning: filteredWithdrawals.filter(w => w.period === 'morning').length,
    afternoon: filteredWithdrawals.filter(w => w.period === 'afternoon').length,
  }), [filteredWithdrawals]);

  const buildExportFilters = () => ({
    dateFrom: dateRange.from,
    dateTo: dateRange.to,
    mealType: mealTypeFilter,
    period: periodFilter,
    isManual: activeTab === 'manual' ? true : activeTab === 'regular' || activeTab === 'facial' ? false : ('all' as const),
    isFacial: activeTab === 'facial' ? true : activeTab === 'regular' ? false : undefined,
    department: departmentFilter,
    search: searchTerm,
  });

  const handleExportPDF = async () => {
    if (exporting) return;
    try {
      setExporting('pdf');
      toast({ title: 'Preparando relatório...', description: 'Buscando todos os registros do banco.' });
      const data = await fetchWithdrawalsForExport(buildExportFilters());
      if (data.length === 0) { toast({ title: 'Nenhum dado para exportar', variant: 'destructive' }); return; }
      exportToPDF(data, 'Relatório de Retiradas', currentUnit || undefined);
      toast({ title: `PDF gerado! (${data.length} registros)` });
    } catch (e: any) {
      toast({ title: 'Erro ao gerar PDF', description: e?.message, variant: 'destructive' });
    } finally {
      setExporting(null);
    }
  };

  const handleExportExcel = async () => {
    if (exporting) return;
    try {
      setExporting('excel');
      toast({ title: 'Preparando relatório...', description: 'Buscando todos os registros do banco.' });
      const data = await fetchWithdrawalsForExport(buildExportFilters());
      if (data.length === 0) { toast({ title: 'Nenhum dado para exportar', variant: 'destructive' }); return; }
      exportToExcel(data, 'retiradas', currentUnit || undefined);
      toast({ title: `Excel gerado! (${data.length} registros)` });
    } catch (e: any) {
      toast({ title: 'Erro ao gerar Excel', description: e?.message, variant: 'destructive' });
    } finally {
      setExporting(null);
    }
  };

  const handleDeleteWithdrawal = async (id: string) => {
    try {
    await deleteWithdrawal(id);
    toast({ title: 'Retirada removida' });
    } catch {
      toast({ title: 'Não foi possível excluir', description: 'Digite o PIN novamente e tente outra vez.', variant: 'destructive' });
    }
  };

  const handleClearAll = async () => {
    try {
    await deleteAllWithdrawals();
    toast({ title: 'Histórico limpo' });
    } catch {
      toast({ title: 'Não foi possível limpar', description: 'Digite o PIN novamente e tente outra vez.', variant: 'destructive' });
    }
  };

  const clearFilters = () => {
    setDateRange({ from: undefined, to: undefined });
    setMealTypeFilter('all');
    setPeriodFilter('all');
    setDepartmentFilter('all');
    setSearchTerm('');
    setActiveTab('all');
  };

  return (
    <Layout>
      <div className="space-y-6 pb-20 md:pb-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <motion.h1 initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="font-display text-3xl font-bold text-foreground">Histórico - {currentUnit || 'Todas'}</motion.h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="text-muted-foreground">Visualize e exporte os registros de retiradas</motion.p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleExportExcel} disabled={!!exporting} className="gap-2">
              {exporting === 'excel' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
              Excel
            </Button>
            <Button variant="outline" onClick={handleExportPDF} disabled={!!exporting} className="gap-2">
              {exporting === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
              PDF
            </Button>
            {isAdmin && <AlertDialog>
              <AlertDialogTrigger asChild><Button variant="destructive" size="icon"><Trash2 className="h-4 w-4" /></Button></AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader><AlertDialogTitle>Limpar todo o histórico?</AlertDialogTitle><AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription></AlertDialogHeader>
                <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={handleClearAll} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Limpar Tudo</AlertDialogAction></AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>}
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:inline-flex sm:w-auto">
            <TabsTrigger value="all" className="flex-1 sm:flex-none">Todas ({withdrawals.length})</TabsTrigger>
            <TabsTrigger value="facial" className="flex-1 sm:flex-none">Facial ({facialCount})</TabsTrigger>
            <TabsTrigger value="regular" className="flex-1 sm:flex-none">QR ({withdrawals.length - manualCount - facialCount})</TabsTrigger>
            <TabsTrigger value="manual" className="flex-1 sm:flex-none gap-1">
              <UserSearch className="h-3.5 w-3.5" />
              Manuais ({manualCount})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Summary Cards */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <Card className="rounded-2xl shadow-sm">
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-foreground">{stats.total}</p>
              <p className="text-xs text-muted-foreground mt-1">Total</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-sm">
            <CardContent className="p-4 text-center">
              <div className="flex items-center justify-center gap-1 mb-1"><Coffee className="h-4 w-4 text-info" /></div>
              <p className="text-2xl font-bold text-foreground">{stats.bebida}</p>
              <p className="text-xs text-muted-foreground mt-1">Bebidas</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-sm">
            <CardContent className="p-4 text-center">
              <div className="flex items-center justify-center gap-1 mb-1"><Cookie className="h-4 w-4 text-warning" /></div>
              <p className="text-2xl font-bold text-foreground">{stats.comestivel}</p>
              <p className="text-xs text-muted-foreground mt-1">Comestíveis</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-sm">
            <CardContent className="p-4 text-center">
              <div className="flex items-center justify-center gap-1 mb-1"><UtensilsCrossed className="h-4 w-4 text-success" /></div>
              <p className="text-2xl font-bold text-foreground">{stats.completo}</p>
              <p className="text-xs text-muted-foreground mt-1">Completos</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-sm">
            <CardContent className="p-4 text-center">
              <div className="flex items-center justify-center gap-1 mb-1"><Sun className="h-4 w-4 text-warning" /></div>
              <p className="text-2xl font-bold text-foreground">{stats.morning}</p>
              <p className="text-xs text-muted-foreground mt-1">Manhã</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl shadow-sm">
            <CardContent className="p-4 text-center">
              <div className="flex items-center justify-center gap-1 mb-1"><Moon className="h-4 w-4 text-info" /></div>
              <p className="text-2xl font-bold text-foreground">{stats.afternoon}</p>
              <p className="text-xs text-muted-foreground mt-1">Tarde</p>
            </CardContent>
          </Card>
        </motion.div>

        {/* Filters */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 p-5 rounded-2xl bg-card border border-border/60 shadow-sm">
          <div className="space-y-2"><Label>Buscar</Label><Input placeholder="Nome ou matrícula..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} /></div>
          <div className="space-y-2">
            <Label>Período (data)</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn('w-full justify-start text-left font-normal', !dateRange.from && 'text-muted-foreground')}>
                  <Calendar className="mr-2 h-4 w-4" />
                  {dateRange.from ? (dateRange.to ? <>{format(dateRange.from, 'dd/MM')} - {format(dateRange.to, 'dd/MM')}</> : format(dateRange.from, 'dd/MM/yyyy')) : 'Selecionar datas'}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <CalendarComponent initialFocus mode="range" defaultMonth={dateRange.from} selected={{ from: dateRange.from, to: dateRange.to }} onSelect={(range) => setDateRange({ from: range?.from, to: range?.to })} numberOfMonths={2} locale={ptBR} />
              </PopoverContent>
            </Popover>
          </div>
          <div className="space-y-2">
            <Label>Tipo de refeição</Label>
            <Select value={mealTypeFilter} onValueChange={(v) => setMealTypeFilter(v as MealType | 'all')}>
              <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
              <SelectContent><SelectItem value="all">Todos</SelectItem><SelectItem value="bebida">Bebida</SelectItem><SelectItem value="comestivel">Comestível</SelectItem><SelectItem value="completo">Completo</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Turno</Label>
            <Select value={periodFilter} onValueChange={(v) => setPeriodFilter(v as Period | 'all')}>
              <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
              <SelectContent><SelectItem value="all">Todos</SelectItem><SelectItem value="morning">Manhã</SelectItem><SelectItem value="afternoon">Tarde</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Departamento</Label>
            <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
              <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {departments.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="flex items-center justify-between p-4 rounded-xl bg-secondary/50 border border-border">
          <div className="flex items-center gap-3">
             <p className="text-sm text-muted-foreground">Mostrando <span className="font-semibold text-foreground">{visibleWithdrawals.length}</span> de <span className="font-semibold text-foreground">{filteredWithdrawals.length}</span> filtradas (<span className="font-semibold text-foreground">{withdrawals.length}</span> no total)</p>
            <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1 text-xs"><Filter className="h-3 w-3" />Limpar</Button>
          </div>
           {filteredWithdrawals.length > 0 && <Button variant="outline" size="sm" onClick={handleExportPDF} disabled={!!exporting} className="gap-2"><Download className="h-4 w-4" />Exportar filtrados</Button>}
        </motion.div>

        {hasActiveFilters && (
          <Alert variant="default" className="border-warning/40 bg-warning/5">
            <AlertTriangle className="h-4 w-4 text-warning" />
            <AlertDescription className="text-sm text-muted-foreground">
              Filtros ativos — a exportação incluirá apenas os <strong>{filteredWithdrawals.length}</strong> registros filtrados, não o total.
            </AlertDescription>
          </Alert>
        )}

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <div className="flex items-center justify-center gap-2 py-4 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="text-sm">Carregando retiradas...</span>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <WithdrawalTable withdrawals={visibleWithdrawals} onDelete={handleDeleteWithdrawal} showDelete={isAdmin} />
              {visibleWithdrawals.length < filteredWithdrawals.length && (
                <div className="flex justify-center">
                  <Button
                    variant="outline"
                    onClick={() => setVisibleCount((count) => count + TABLE_BATCH_SIZE)}
                    className="min-w-[180px]"
                  >
                    Carregar mais
                  </Button>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </div>
    </Layout>
  );
}
