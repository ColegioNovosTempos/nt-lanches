import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Users, Search, Trash2 } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { EmployeeQRCode } from '@/components/EmployeeQRCode';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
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
import { Employee, Withdrawal } from '@/types';

export default function Employees() {
  const [employees, setEmployees] = useLocalStorage<Employee[]>('employees', []);
  const [withdrawals, setWithdrawals] = useLocalStorage<Withdrawal[]>('withdrawals', []);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newEmployee, setNewEmployee] = useState({
    name: '',
    registration: '',
    department: '',
  });
  const { toast } = useToast();

  const filteredEmployees = employees.filter(
    (e) =>
      e.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.registration.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.department.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddEmployee = () => {
    if (!newEmployee.name || !newEmployee.registration || !newEmployee.department) {
      toast({
        title: 'Erro',
        description: 'Preencha todos os campos',
        variant: 'destructive',
      });
      return;
    }

    // Check if registration already exists
    if (employees.some((e) => e.registration === newEmployee.registration)) {
      toast({
        title: 'Erro',
        description: 'Já existe um funcionário com esta matrícula',
        variant: 'destructive',
      });
      return;
    }

    const employee: Employee = {
      id: crypto.randomUUID(),
      name: newEmployee.name.trim(),
      registration: newEmployee.registration.trim(),
      department: newEmployee.department.trim(),
      qrCode: `EMP-${newEmployee.registration}-${Date.now()}`,
      canWithdraw: true,
      allowedPeriods: ['morning', 'afternoon'],
      createdAt: new Date(),
    };

    setEmployees([...employees, employee]);
    setNewEmployee({ name: '', registration: '', department: '' });
    setIsDialogOpen(false);
    
    toast({
      title: 'Funcionário cadastrado!',
      description: `${employee.name} foi adicionado com sucesso`,
    });
  };

  const handleDeleteEmployee = (id: string) => {
    const employee = employees.find((e) => e.id === id);
    setEmployees(employees.filter((e) => e.id !== id));
    // Also remove related withdrawals
    setWithdrawals(withdrawals.filter((w) => w.employeeId !== id));
    
    toast({
      title: 'Funcionário removido',
      description: `${employee?.name} foi removido do sistema`,
    });
  };

  return (
    <Layout>
      <div className="space-y-8 pb-20 md:pb-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <motion.h1
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="font-display text-3xl font-bold text-foreground"
            >
              Funcionários
            </motion.h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="text-muted-foreground"
            >
              Gerencie os funcionários e seus QR Codes
            </motion.p>
          </div>

          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gradient-primary text-primary-foreground shadow-button gap-2">
                <Plus className="h-4 w-4" />
                Novo Funcionário
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="font-display">Cadastrar Funcionário</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Nome completo</Label>
                  <Input
                    id="name"
                    placeholder="Digite o nome"
                    value={newEmployee.name}
                    onChange={(e) => setNewEmployee({ ...newEmployee, name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="registration">Matrícula</Label>
                  <Input
                    id="registration"
                    placeholder="Ex: 12345"
                    value={newEmployee.registration}
                    onChange={(e) => setNewEmployee({ ...newEmployee, registration: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="department">Departamento</Label>
                  <Input
                    id="department"
                    placeholder="Ex: Administração"
                    value={newEmployee.department}
                    onChange={(e) => setNewEmployee({ ...newEmployee, department: e.target.value })}
                  />
                </div>
                <Button 
                  onClick={handleAddEmployee} 
                  className="w-full gradient-primary text-primary-foreground"
                >
                  Cadastrar
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Search */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="relative"
        >
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome, matrícula ou departamento..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </motion.div>

        {/* Employee Grid */}
        {filteredEmployees.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center py-16 text-center"
          >
            <div className="rounded-full bg-muted p-4 mb-4">
              <Users className="h-8 w-8 text-muted-foreground" />
            </div>
            <p className="text-lg font-medium text-foreground">
              {employees.length === 0 ? 'Nenhum funcionário cadastrado' : 'Nenhum resultado encontrado'}
            </p>
            <p className="text-sm text-muted-foreground">
              {employees.length === 0 
                ? 'Clique em "Novo Funcionário" para começar'
                : 'Tente buscar com outros termos'
              }
            </p>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence>
              {filteredEmployees.map((employee, index) => (
                <motion.div
                  key={employee.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ delay: index * 0.05 }}
                  className="relative group"
                >
                  <EmployeeQRCode employee={employee} />
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="destructive"
                        size="icon"
                        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Remover funcionário?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Esta ação não pode ser desfeita. O funcionário {employee.name} e todo seu histórico de retiradas serão removidos.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => handleDeleteEmployee(employee.id)}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          Remover
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </Layout>
  );
}
