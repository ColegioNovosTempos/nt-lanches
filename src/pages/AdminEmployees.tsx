import { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  ArrowLeft, 
  Search, 
  UserCog,
  Edit,
  Ban,
  CheckCircle,
  Clock,
  Sun,
  Moon,
  Plus,
  Trash2,
  Upload,
  FileSpreadsheet,
  FileText,
  ScanFace
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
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
import { useEmployees } from '@/hooks/useEmployees';
import { useToast } from '@/hooks/use-toast';
import { Employee, Period } from '@/types';
import { ImportEmployeesDialog } from '@/components/ImportEmployeesDialog';
import { exportEmployeesToPDF, exportEmployeesToExcel } from '@/lib/exportUtils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useUnit } from '@/contexts/UnitContext';
import { FaceEnrollmentDialog } from '@/components/FaceEnrollmentDialog';
import { removeAllFaceProfiles, removeFaceProfile } from '@/lib/faceProfiles';

export default function AdminEmployees() {
  const { employees, addEmployee, updateEmployee, deleteEmployee, deleteAllEmployees, importEmployees, getEmployeeById } = useEmployees();
  const { currentUnit } = useUnit();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [faceEmployee, setFaceEmployee] = useState<Employee | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [permissionEdited, setPermissionEdited] = useState(false);
  const [savingEmployeeIds, setSavingEmployeeIds] = useState<string[]>([]);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newEmployee, setNewEmployee] = useState({
    name: '',
    registration: '',
    department: '',
  });
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const { toast } = useToast();

  const filteredEmployees = employees.filter(
    (e) =>
      e.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.registration.includes(searchTerm) ||
      e.department.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddEmployee = async () => {
    if (!newEmployee.name || !newEmployee.registration || !newEmployee.department) {
      toast({ title: 'Erro', description: 'Preencha todos os campos', variant: 'destructive' });
      return;
    }
    if (employees.some((e) => e.registration === newEmployee.registration.trim())) {
      toast({ title: 'Erro', description: 'Já existe um funcionário com esta matrícula', variant: 'destructive' });
      return;
    }
    try {
      await addEmployee({
        name: newEmployee.name.trim(),
        registration: newEmployee.registration.trim(),
        department: newEmployee.department.trim(),
        qrCode: `${newEmployee.name.trim()} ${newEmployee.registration.trim()}`,
        canWithdraw: true,
        allowedPeriods: ['morning', 'afternoon'],
        unit: 'Betim',
      });
      setNewEmployee({ name: '', registration: '', department: '' });
      setAddDialogOpen(false);
      toast({ title: 'Funcionário cadastrado!', description: `${newEmployee.name} foi adicionado com sucesso` });
    } catch (error: any) {
      toast({ title: 'Erro', description: error.message || 'Erro ao cadastrar', variant: 'destructive' });
    }
  };

  const handleDeleteEmployee = async (id: string) => {
    const employee = employees.find((e) => e.id === id);
    if (!employee || savingEmployeeIds.includes(id)) return;
    setSavingEmployeeIds(ids => [...ids, id]);
    try {
      await deleteEmployee(id);
      try {
        removeFaceProfile(id);
      } catch {
        toast({ title: 'Cadastro facial local pendente', description: 'Limpe os dados do site neste navegador para apagar a amostra.', variant: 'destructive' });
      }
      toast({ title: 'Funcionário removido', description: `${employee.name} foi excluído permanentemente. Históricos preservados.` });
    } catch (error) {
      toast({ title: 'Não foi possível excluir', description: error instanceof Error ? error.message : 'Tente novamente.', variant: 'destructive' });
    } finally {
      setSavingEmployeeIds(ids => ids.filter(item => item !== id));
    }
  };

  const handleEditEmployee = (employee: Employee) => {
    setEditingEmployee({ ...employee });
    setPermissionEdited(false);
    setEditDialogOpen(true);
  };

  const handleSaveEmployee = async () => {
    if (!editingEmployee || savingEmployeeIds.includes(editingEmployee.id)) return;
    const employee = editingEmployee;
    setSavingEmployeeIds(ids => [...ids, employee.id]);
    try {
      const { canWithdraw, ...otherUpdates } = employee;
      await updateEmployee(employee.id, permissionEdited ? { ...otherUpdates, canWithdraw } : otherUpdates);
      setEditDialogOpen(false);
      setEditingEmployee(null);
      toast({ title: 'Funcionário atualizado!', description: `${employee.name} foi atualizado com sucesso.` });
    } catch (error) {
      toast({ title: 'Não foi possível salvar', description: error instanceof Error ? error.message : 'Tente novamente.', variant: 'destructive' });
    } finally {
      setSavingEmployeeIds(ids => ids.filter(id => id !== employee.id));
    }
  };

  const toggleCanWithdraw = async (employeeId: string, newStatus: boolean) => {
    const emp = employees.find(e => e.id === employeeId);
    if (!emp || savingEmployeeIds.includes(employeeId)) return;
    setSavingEmployeeIds(ids => [...ids, employeeId]);
    try {
      await updateEmployee(employeeId, { canWithdraw: newStatus });
      toast({ title: newStatus ? 'Funcionário liberado' : 'Funcionário bloqueado', description: `${emp.name} ${newStatus ? 'pode' : 'não pode'} retirar lanche.` });
    } catch (error) {
      toast({ title: 'Não foi possível alterar a liberação', description: error instanceof Error ? error.message : 'Confira seu acesso e tente novamente.', variant: 'destructive' });
    } finally {
      setSavingEmployeeIds(ids => ids.filter(id => id !== employeeId));
    }
  };

  const handlePeriodChange = (period: Period, checked: boolean) => {
    if (!editingEmployee) return;
    
    const newPeriods = checked 
      ? [...editingEmployee.allowedPeriods, period]
      : editingEmployee.allowedPeriods.filter(p => p !== period);
    
    setEditingEmployee({ ...editingEmployee, allowedPeriods: newPeriods });
  };

  const handleImportEmployees = async (newEmployees: Employee[]) => {
    try {
      await importEmployees(newEmployees);
      toast({ title: 'Importação concluída!', description: `${newEmployees.length} funcionários foram importados com sucesso.` });
    } catch (error: any) {
      toast({ title: 'Erro na importação', description: error.message, variant: 'destructive' });
    }
  };

  return (
    <Layout>
      <div className="min-w-0 space-y-6 pb-20 md:pb-8">
        {/* Header */}
        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link to="/admin" className="shrink-0">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <div className="shrink-0 rounded-xl bg-primary/10 p-3">
                <UserCog className="h-6 w-6 text-primary" />
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-xl font-bold text-foreground sm:text-2xl">
                  Gerenciar Funcionários
                </h1>
                <p className="text-sm text-muted-foreground">
                  {employees.length} funcionários cadastrados
                </p>
              </div>
            </div>
          </div>
          
          <div className="grid w-full min-w-0 grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
            {employees.length > 0 && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" className="w-full gap-2 sm:w-auto">
                    <Trash2 className="h-4 w-4" />
                    Excluir Todos
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Excluir todos os funcionários?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Esta ação não pode ser desfeita. Todos os {employees.length} funcionários serão removidos permanentemente das duas unidades. Os históricos de retiradas serão preservados.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={async () => {
                        try {
                          await deleteAllEmployees();
                          try {
                            removeAllFaceProfiles();
                          } catch {
                            toast({ title: 'Cadastros faciais locais pendentes', description: 'Limpe os dados do site neste navegador para apagar as amostras.', variant: 'destructive' });
                          }
                          toast({ title: 'Todos os funcionários removidos', description: 'Históricos preservados.' });
                        } catch (error) {
                          toast({ title: 'Não foi possível excluir', description: error instanceof Error ? error.message : 'Tente novamente.', variant: 'destructive' });
                        }
                      }}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Excluir Todos
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
            <Button 
              variant="outline"
              onClick={() => { exportEmployeesToPDF(employees, currentUnit || undefined); toast({ title: 'PDF gerado!' }); }}
              className="w-full gap-2 sm:w-auto"
            >
              <FileText className="h-4 w-4" />
              PDF
            </Button>
            <Button 
              variant="outline"
              onClick={() => { exportEmployeesToExcel(employees, currentUnit || undefined); toast({ title: 'Excel gerado!' }); }}
              className="w-full gap-2 sm:w-auto"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Excel
            </Button>
            <Button 
              variant="outline"
              onClick={() => setImportDialogOpen(true)}
              className="w-full gap-2 sm:w-auto"
            >
              <Upload className="h-4 w-4" />
              Importar
            </Button>
            <Button 
              onClick={() => setAddDialogOpen(true)}
              className="col-span-2 w-full gradient-primary text-primary-foreground shadow-button gap-2 sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              Novo Funcionário
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome, matrícula ou departamento..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Employees List */}
        <div className="space-y-3">
          {filteredEmployees.map((employee, index) => (
            <motion.div
              key={employee.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card className={`${!employee.canWithdraw ? 'border-destructive/30 bg-destructive/5' : ''}`}>
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold">{employee.name}</h3>
                        {!employee.canWithdraw && (
                          <Badge variant="destructive" className="text-xs">
                            <Ban className="h-3 w-3 mr-1" />
                            Bloqueado
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {employee.registration} • {employee.department}
                      </p>
                      <div className="flex gap-2 mt-2">
                        {employee.allowedPeriods.includes('morning') && (
                          <Badge variant="secondary" className="text-xs">
                            <Sun className="h-3 w-3 mr-1" />
                            Manhã
                          </Badge>
                        )}
                        {employee.allowedPeriods.includes('afternoon') && (
                          <Badge variant="secondary" className="text-xs">
                            <Moon className="h-3 w-3 mr-1" />
                            Tarde
                          </Badge>
                        )}
                        {employee.specialSchedule && (
                          <Badge variant="outline" className="text-xs">
                            <Clock className="h-3 w-3 mr-1" />
                            {employee.specialSchedule.startTime} - {employee.specialSchedule.endTime}
                          </Badge>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={employee.canWithdraw}
                          onCheckedChange={(checked) => toggleCanWithdraw(employee.id, checked)}
                          disabled={savingEmployeeIds.includes(employee.id)}
                          aria-label={`Liberar retirada de ${employee.name}`}
                        />
                        <span className="text-xs text-muted-foreground">
                          {employee.canWithdraw ? 'Liberado' : 'Bloqueado'}
                        </span>
                      </div>
                      
                      <Button variant="outline" size="sm" onClick={() => setFaceEmployee(employee)}
                        disabled={savingEmployeeIds.includes(employee.id)} aria-label={`Cadastro facial de ${employee.name}`}>
                        <ScanFace className="h-4 w-4 mr-1" />
                        Face
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEditEmployee(employee)}
                        disabled={savingEmployeeIds.includes(employee.id)}
                      >
                        <Edit className="h-4 w-4 mr-1" />
                        Editar
                      </Button>
                      
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="destructive" size="sm" disabled={savingEmployeeIds.includes(employee.id)} aria-label={`Excluir ${employee.name}`}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Remover funcionário?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Esta ação não pode ser desfeita. O funcionário {employee.name} será excluído permanentemente das duas unidades. Seu histórico de retiradas será preservado.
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
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}

          {filteredEmployees.length === 0 && (
            <div className="text-center py-12">
              <UserCog className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">Nenhum funcionário encontrado</p>
            </div>
          )}
        </div>

        {/* Edit Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display">Editar Funcionário</DialogTitle>
            </DialogHeader>
            
            {editingEmployee && (
              <div className="space-y-6 py-4">
                {/* Basic Info */}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Nome</Label>
                    <Input
                      value={editingEmployee.name}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, name: e.target.value })}
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Matrícula</Label>
                      <Input
                        value={editingEmployee.registration}
                        onChange={(e) => setEditingEmployee({ ...editingEmployee, registration: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Departamento</Label>
                      <Input
                        value={editingEmployee.department}
                        onChange={(e) => setEditingEmployee({ ...editingEmployee, department: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {/* Permissions */}
                <div className="space-y-4">
                  <Label className="text-base font-semibold">Permissões</Label>
                  
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Pode retirar lanche</Label>
                      <p className="text-xs text-muted-foreground">
                        Ativar/desativar retirada de lanche
                      </p>
                    </div>
                    <Switch
                      checked={editingEmployee.canWithdraw}
                      onCheckedChange={(checked) => {
                        setPermissionEdited(true);
                        setEditingEmployee({ ...editingEmployee, canWithdraw: checked });
                      }}
                    />
                  </div>
                </div>

                {/* Periods */}
                <div className="space-y-4">
                  <Label className="text-base font-semibold">Períodos Permitidos</Label>
                  
                  <div className="flex gap-6">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="morning"
                        checked={editingEmployee.allowedPeriods.includes('morning')}
                        onCheckedChange={(checked) => handlePeriodChange('morning', checked as boolean)}
                      />
                      <Label htmlFor="morning" className="flex items-center gap-1">
                        <Sun className="h-4 w-4" />
                        Manhã
                      </Label>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="afternoon"
                        checked={editingEmployee.allowedPeriods.includes('afternoon')}
                        onCheckedChange={(checked) => handlePeriodChange('afternoon', checked as boolean)}
                      />
                      <Label htmlFor="afternoon" className="flex items-center gap-1">
                        <Moon className="h-4 w-4" />
                        Tarde
                      </Label>
                    </div>
                  </div>
                </div>

                {/* Max Withdrawals Per Day */}
                <div className="space-y-2">
                  <Label>Limite diário de retiradas</Label>
                  <p className="text-xs text-muted-foreground">
                    Deixe vazio para usar o limite global do sistema
                  </p>
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    placeholder="Padrão do sistema"
                    value={editingEmployee.maxWithdrawalsPerDay ?? ''}
                    onChange={(e) => 
                      setEditingEmployee({ 
                        ...editingEmployee, 
                        maxWithdrawalsPerDay: e.target.value ? Number(e.target.value) : undefined 
                      })
                    }
                  />
                </div>

                {/* Special Schedule */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-base font-semibold">Horário Especial</Label>
                      <p className="text-xs text-muted-foreground">
                        Definir horário personalizado para este funcionário
                      </p>
                    </div>
                    <Switch
                      checked={!!editingEmployee.specialSchedule}
                      onCheckedChange={(checked) => 
                        setEditingEmployee({ 
                          ...editingEmployee, 
                          specialSchedule: checked ? { startTime: '08:00', endTime: '17:00' } : undefined 
                        })
                      }
                    />
                  </div>
                  
                  {editingEmployee.specialSchedule && (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Início</Label>
                        <Input
                          type="time"
                          value={editingEmployee.specialSchedule.startTime}
                          onChange={(e) => 
                            setEditingEmployee({ 
                              ...editingEmployee, 
                              specialSchedule: { 
                                ...editingEmployee.specialSchedule!, 
                                startTime: e.target.value 
                              } 
                            })
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Fim</Label>
                        <Input
                          type="time"
                          value={editingEmployee.specialSchedule.endTime}
                          onChange={(e) => 
                            setEditingEmployee({ 
                              ...editingEmployee, 
                              specialSchedule: { 
                                ...editingEmployee.specialSchedule!, 
                                endTime: e.target.value 
                              } 
                            })
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSaveEmployee} disabled={Boolean(editingEmployee && savingEmployeeIds.includes(editingEmployee.id))} className="gradient-primary text-primary-foreground">
                <CheckCircle className="h-4 w-4 mr-2" />
                Salvar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Add Employee Dialog */}
        <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="font-display">Cadastrar Funcionário</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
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
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAddDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleAddEmployee} className="gradient-primary text-primary-foreground">
                <Plus className="h-4 w-4 mr-2" />
                Cadastrar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {faceEmployee && (
          <FaceEnrollmentDialog key={faceEmployee.id} employee={faceEmployee}
            onClose={() => setFaceEmployee(null)} checkEmployee={getEmployeeById} />
        )}

        {/* Import Dialog */}
        <ImportEmployeesDialog
          open={importDialogOpen}
          onOpenChange={setImportDialogOpen}
          existingEmployees={employees}
          onImport={handleImportEmployees}
        />
      </div>
    </Layout>
  );
}
