import { motion } from 'framer-motion';
import { Coffee, Cookie, UtensilsCrossed, TrendingUp, Calendar, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Layout } from '@/components/Layout';
import { StatsCard } from '@/components/StatsCard';
import { WithdrawalTable } from '@/components/WithdrawalTable';
import { DashboardCharts } from '@/components/DashboardCharts';
import { useEmployees } from '@/hooks/useEmployees';
import { useWithdrawals } from '@/hooks/useWithdrawals';
import { DailyStats } from '@/types';
import { useUnit } from '@/contexts/UnitContext';

export default function Dashboard() {
  const { employees } = useEmployees();
  const { withdrawals } = useWithdrawals();
  const { currentUnit } = useUnit();

  const today = new Date();
  const todayStr = format(today, 'yyyy-MM-dd');
  
  const todayWithdrawals = withdrawals.filter(
    (w) => format(new Date(w.date), 'yyyy-MM-dd') === todayStr
  );

  const stats: DailyStats = {
    total: todayWithdrawals.length,
    bebida: todayWithdrawals.filter((w) => w.mealType === 'bebida').length,
    comestivel: todayWithdrawals.filter((w) => w.mealType === 'comestivel').length,
    completo: todayWithdrawals.filter((w) => w.mealType === 'completo').length,
  };

  const recentWithdrawals = [...withdrawals]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 10);

  return (
    <Layout>
      <div className="space-y-8 pb-20 md:pb-8">
        <div className="space-y-2">
          <motion.h1 initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="font-display text-3xl font-bold text-foreground">Dashboard - {currentUnit || 'Todas'}</motion.h1>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="flex items-center gap-4 text-muted-foreground">
            <div className="flex items-center gap-2"><Calendar className="h-4 w-4" /><span className="text-sm">{format(today, "EEEE, dd 'de' MMMM", { locale: ptBR })}</span></div>
            <div className="flex items-center gap-2"><Clock className="h-4 w-4" /><span className="text-sm">{format(today, 'HH:mm')}</span></div>
          </motion.div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard title="Total Hoje" value={stats.total} icon={TrendingUp} description="retiradas realizadas" variant="primary" delay={0} />
          <StatsCard title="Bebidas" value={stats.bebida} icon={Coffee} description="apenas bebida" variant="default" delay={0.1} />
          <StatsCard title="Comestíveis" value={stats.comestivel} icon={Cookie} description="apenas alimento" variant="warning" delay={0.2} />
          <StatsCard title="Completos" value={stats.completo} icon={UtensilsCrossed} description="bebida + alimento" variant="success" delay={0.3} />
        </div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="grid grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl bg-card border border-border shadow-sm hover:shadow-md transition-shadow"><p className="text-sm text-muted-foreground">Funcionários cadastrados</p><p className="font-display text-3xl font-bold text-foreground mt-1">{employees.length}</p></div>
          <div className="p-5 rounded-2xl bg-card border border-border shadow-sm hover:shadow-md transition-shadow"><p className="text-sm text-muted-foreground">Total de retiradas</p><p className="font-display text-3xl font-bold text-foreground mt-1">{withdrawals.length}</p></div>
        </motion.div>

        <DashboardCharts withdrawals={withdrawals} />

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-foreground">Retiradas Recentes</h2>
          <WithdrawalTable withdrawals={recentWithdrawals} />
        </motion.div>
      </div>
    </Layout>
  );
}
