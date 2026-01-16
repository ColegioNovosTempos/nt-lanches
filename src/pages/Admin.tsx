import { motion } from 'framer-motion';
import { 
  Users, 
  Settings, 
  LogOut, 
  Shield,
  Clock,
  UserCog,
  LayoutDashboard,
  TrendingUp,
  Coffee
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAdmin } from '@/contexts/AdminContext';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { Employee, Withdrawal, DailyStats } from '@/types';
import { format, isToday } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export default function Admin() {
  const { logout } = useAdmin();
  const navigate = useNavigate();
  const [employees] = useLocalStorage<Employee[]>('employees', []);
  const [withdrawals] = useLocalStorage<Withdrawal[]>('withdrawals', []);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  // Calculate today's stats
  const todayStats: DailyStats = withdrawals
    .filter((w) => isToday(new Date(w.date)))
    .reduce(
      (acc, w) => ({
        total: acc.total + 1,
        bebida: acc.bebida + (w.mealType === 'bebida' ? 1 : 0),
        comestivel: acc.comestivel + (w.mealType === 'comestivel' ? 1 : 0),
        completo: acc.completo + (w.mealType === 'completo' ? 1 : 0),
      }),
      { total: 0, bebida: 0, comestivel: 0, completo: 0 }
    );

  const stats = {
    totalEmployees: employees.length,
    activeEmployees: employees.filter(e => e.canWithdraw).length,
    blockedEmployees: employees.filter(e => !e.canWithdraw).length,
    totalWithdrawals: withdrawals.length,
    todayWithdrawals: todayStats.total,
  };

  const adminCards = [
    {
      title: 'Gerenciar Funcionários',
      description: 'Cadastrar, editar permissões e horários',
      icon: UserCog,
      href: '/admin/employees',
      color: 'text-primary',
      bgColor: 'bg-primary/10',
    },
    {
      title: 'Configurações do Sistema',
      description: 'Horários de período, regras e PIN',
      icon: Settings,
      href: '/admin/settings',
      color: 'text-accent',
      bgColor: 'bg-accent/10',
    },
    {
      title: 'Dashboard Completo',
      description: 'Estatísticas e visão geral do sistema',
      icon: LayoutDashboard,
      href: '/admin/dashboard',
      color: 'text-info',
      bgColor: 'bg-info/10',
    },
  ];

  return (
    <Layout>
      <div className="space-y-8 pb-20 md:pb-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="rounded-xl bg-primary/10 p-3"
            >
              <Shield className="h-8 w-8 text-primary" />
            </motion.div>
            <div>
              <motion.h1
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="font-display text-3xl font-bold text-foreground"
              >
                Painel Admin
              </motion.h1>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 }}
                className="text-muted-foreground"
              >
                Gerencie funcionários e configurações do sistema
              </motion.p>
            </div>
          </div>
          
          <Button 
            variant="outline" 
            onClick={handleLogout}
            className="gap-2"
          >
            <LogOut className="h-4 w-4" />
            Sair do Admin
          </Button>
        </div>

        {/* Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-2 md:grid-cols-4 gap-4"
        >
          <Card className="gradient-card shadow-card">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-primary/10 p-2">
                  <Users className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.totalEmployees}</p>
                  <p className="text-xs text-muted-foreground">Total Funcionários</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="gradient-card shadow-card">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-success/10 p-2">
                  <Users className="h-5 w-5 text-success" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.activeEmployees}</p>
                  <p className="text-xs text-muted-foreground">Ativos</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="gradient-card shadow-card">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-destructive/10 p-2">
                  <Users className="h-5 w-5 text-destructive" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.blockedEmployees}</p>
                  <p className="text-xs text-muted-foreground">Bloqueados</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="gradient-card shadow-card">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-warning/10 p-2">
                  <Coffee className="h-5 w-5 text-warning" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.todayWithdrawals}</p>
                  <p className="text-xs text-muted-foreground">Retiradas Hoje</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="gradient-card shadow-card">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-info/10 p-2">
                  <TrendingUp className="h-5 w-5 text-info" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.totalWithdrawals}</p>
                  <p className="text-xs text-muted-foreground">Total Histórico</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Admin Cards */}
        <div className="grid md:grid-cols-3 gap-6">
          {adminCards.map((card, index) => (
            <motion.div
              key={card.href}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + index * 0.1 }}
            >
              <Link to={card.href}>
                <Card className="h-full hover:shadow-lg-custom transition-all duration-300 hover:-translate-y-1 cursor-pointer group">
                  <CardHeader>
                    <div className={`rounded-xl ${card.bgColor} p-3 w-fit group-hover:scale-110 transition-transform`}>
                      <card.icon className={`h-6 w-6 ${card.color}`} />
                    </div>
                    <CardTitle className="font-display">{card.title}</CardTitle>
                    <CardDescription>{card.description}</CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </Layout>
  );
}
