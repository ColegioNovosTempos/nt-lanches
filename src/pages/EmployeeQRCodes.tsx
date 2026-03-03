import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { motion } from 'framer-motion';
import { ArrowLeft, Search, QrCode } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { Input } from '@/components/ui/input';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { Employee } from '@/types';

export default function EmployeeQRCodes() {
  const [employees] = useLocalStorage<Employee[]>('employees', []);
  const [search, setSearch] = useState('');

  const filtered = employees.filter(e =>
    e.name.toLowerCase().includes(search.toLowerCase()) ||
    e.registration.includes(search)
  );

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-6 pb-20 md:pb-8">
        <div className="flex items-center gap-3">
          <Link to="/admin/employees" className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">QR Codes dos Funcionários</h1>
            <p className="text-sm text-muted-foreground">
              Escaneie estes QR Codes para testar o scanner
            </p>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome ou matrícula..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <QrCode className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>Nenhum funcionário encontrado.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((employee, i) => (
              <motion.div
                key={employee.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                className="flex flex-col items-center gap-3 p-5 bg-card rounded-xl border border-border shadow-sm"
              >
                <div className="p-3 bg-background rounded-lg">
                  <QRCodeSVG
                    value={employee.qrCode || `${employee.name} ${employee.registration}`}
                    size={150}
                    level="H"
                    includeMargin
                  />
                </div>
                <div className="text-center">
                  <p className="font-semibold text-foreground text-sm">{employee.name}</p>
                  <p className="text-xs text-muted-foreground">Matrícula: {employee.registration}</p>
                  <p className="text-xs text-muted-foreground">{employee.department}</p>
                </div>
                <p className="text-[10px] text-muted-foreground/60 font-mono break-all">
                  Valor codificado: "{employee.registration}"
                </p>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
