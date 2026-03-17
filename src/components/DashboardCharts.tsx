import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { format, subDays, startOfDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts';
import { Withdrawal } from '@/types';

const COLORS = {
  bebida: 'hsl(200, 80%, 50%)',
  comestivel: 'hsl(38, 92%, 50%)',
  completo: 'hsl(142, 70%, 45%)',
};

const LABELS: Record<string, string> = {
  bebida: 'Bebida',
  comestivel: 'Comestível',
  completo: 'Completo',
};

interface DashboardChartsProps {
  withdrawals: Withdrawal[];
}

export function DashboardCharts({ withdrawals }: DashboardChartsProps) {
  // Last 7 days bar chart data
  const barData = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = subDays(new Date(), 6 - i);
      const dayStr = format(startOfDay(date), 'yyyy-MM-dd');
      const label = format(date, 'EEE', { locale: ptBR });
      const dayWithdrawals = withdrawals.filter(
        w => format(new Date(w.date), 'yyyy-MM-dd') === dayStr
      );
      return {
        name: label.charAt(0).toUpperCase() + label.slice(1),
        bebida: dayWithdrawals.filter(w => w.mealType === 'bebida').length,
        comestivel: dayWithdrawals.filter(w => w.mealType === 'comestivel').length,
        completo: dayWithdrawals.filter(w => w.mealType === 'completo').length,
      };
    });
    return days;
  }, [withdrawals]);

  // Pie chart data
  const pieData = useMemo(() => {
    const counts = { bebida: 0, comestivel: 0, completo: 0 };
    withdrawals.forEach(w => counts[w.mealType]++);
    return Object.entries(counts)
      .filter(([, v]) => v > 0)
      .map(([key, value]) => ({
        name: LABELS[key],
        value,
        color: COLORS[key as keyof typeof COLORS],
      }));
  }, [withdrawals]);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload) return null;
    return (
      <div className="rounded-lg border border-border bg-card p-3 shadow-lg">
        <p className="text-sm font-semibold text-foreground mb-1">{label}</p>
        {payload.map((entry: any) => (
          <p key={entry.dataKey} className="text-xs text-muted-foreground">
            {LABELS[entry.dataKey]}: <span className="font-medium text-foreground">{entry.value}</span>
          </p>
        ))}
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      {/* Bar Chart - 7 days */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="lg:col-span-3 rounded-xl border border-border bg-card p-5 shadow-card"
      >
        <h3 className="font-display text-base font-semibold text-foreground mb-4">
          Últimos 7 dias
        </h3>
        <div className="h-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barData} barGap={2} barSize={20}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="bebida" fill={COLORS.bebida} radius={[4, 4, 0, 0]} name="Bebida" />
              <Bar dataKey="comestivel" fill={COLORS.comestivel} radius={[4, 4, 0, 0]} name="Comestível" />
              <Bar dataKey="completo" fill={COLORS.completo} radius={[4, 4, 0, 0]} name="Completo" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      {/* Pie Chart */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="lg:col-span-2 rounded-xl border border-border bg-card p-5 shadow-card"
      >
        <h3 className="font-display text-base font-semibold text-foreground mb-4">
          Distribuição por tipo
        </h3>
        <div className="h-[240px]">
          {pieData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
              Sem dados
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="45%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={4}
                  dataKey="value"
                  strokeWidth={0}
                >
                  {pieData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Legend
                  verticalAlign="bottom"
                  iconType="circle"
                  iconSize={8}
                  formatter={(value: string) => (
                    <span className="text-xs text-muted-foreground">{value}</span>
                  )}
                />
                <Tooltip
                  formatter={(value: number, name: string) => [`${value} retirada(s)`, name]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid hsl(var(--border))',
                    background: 'hsl(var(--card))',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </motion.div>
    </div>
  );
}
