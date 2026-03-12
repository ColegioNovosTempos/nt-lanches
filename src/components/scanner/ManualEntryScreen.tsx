import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Search, User, ChevronRight } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Employee } from '@/types';

interface ManualEntryScreenProps {
  employees: Employee[];
  onSelectEmployee: (employee: Employee) => void;
  onCancel: () => void;
}

export function ManualEntryScreen({ employees, onSelectEmployee, onCancel }: ManualEntryScreenProps) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    if (!search.trim()) return [];
    const term = search.toLowerCase();
    return employees.filter(e =>
      e.name.toLowerCase().includes(term) ||
      e.registration.toLowerCase().includes(term)
    ).slice(0, 10);
  }, [search, employees]);

  return (
    <motion.div
      key="manual-entry"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-4"
    >
      <div className="text-center space-y-1">
        <h2 className="font-display text-xl font-bold text-foreground">Entrada Manual</h2>
        <p className="text-sm text-muted-foreground">Busque o funcionário pelo nome ou matrícula</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Nome ou matrícula..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-10 h-12 text-base"
          autoFocus
        />
      </div>

      <div className="space-y-2 max-h-[350px] overflow-y-auto">
        {search.trim() && filtered.length === 0 && (
          <p className="text-center text-sm text-muted-foreground py-6">Nenhum funcionário encontrado.</p>
        )}
        {filtered.map(emp => (
          <motion.button
            key={emp.id}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            onClick={() => onSelectEmployee(emp)}
            className="w-full flex items-center gap-3 p-3 rounded-xl border border-border bg-card hover:bg-accent/50 transition-colors text-left"
          >
            <div className="rounded-full bg-primary/10 p-2">
              <User className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm text-foreground truncate">{emp.name}</p>
              <p className="text-xs text-muted-foreground">Matrícula: {emp.registration}</p>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          </motion.button>
        ))}
        {!search.trim() && (
          <p className="text-center text-sm text-muted-foreground py-6">
            Digite para buscar...
          </p>
        )}
      </div>

      <Button variant="outline" onClick={onCancel} className="w-full h-12">
        Voltar ao Scanner
      </Button>
    </motion.div>
  );
}
