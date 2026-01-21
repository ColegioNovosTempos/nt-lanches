import { motion } from 'framer-motion';
import { Check, Coffee, Cookie, UtensilsCrossed } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { MealType } from '@/types';

interface SuccessScreenProps {
  employeeName: string;
  employeeRegistration: string;
  mealType: MealType;
  onNewScan: () => void;
  withdrawalNumber?: number;
}

const mealIcons = {
  bebida: Coffee,
  comestivel: Cookie,
  completo: UtensilsCrossed,
};

const mealLabels = {
  bebida: 'Bebida',
  comestivel: 'Comestível',
  completo: 'Completo',
};

export function SuccessScreen({ 
  employeeName, 
  employeeRegistration, 
  mealType, 
  onNewScan,
  withdrawalNumber 
}: SuccessScreenProps) {
  const MealIcon = mealIcons[mealType];
  const currentTime = format(new Date(), 'HH:mm', { locale: ptBR });

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="flex flex-col items-center gap-6 py-8"
    >
      {/* Success Icon with Animation */}
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', delay: 0.1, stiffness: 200 }}
        className="relative"
      >
        <motion.div
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ repeat: 3, duration: 0.4 }}
          className="rounded-full bg-success p-8 shadow-lg"
        >
          <Check className="h-16 w-16 text-success-foreground" strokeWidth={3} />
        </motion.div>
        <motion.div
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="absolute -bottom-2 -right-2 rounded-full bg-primary p-3 shadow-md"
        >
          <MealIcon className="h-6 w-6 text-primary-foreground" />
        </motion.div>
      </motion.div>

      {/* Success Message */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="text-center space-y-4"
      >
        <h2 className="font-display text-3xl font-bold text-success">
          Retirada Registrada!
        </h2>
        
        {/* Employee Card */}
        <div className="bg-card border border-border rounded-xl p-6 shadow-card min-w-[300px]">
          <div className="space-y-3">
            <div>
              <p className="text-sm text-muted-foreground">Funcionário</p>
              <p className="font-display text-xl font-bold text-foreground">
                {employeeName}
              </p>
              <p className="text-sm text-muted-foreground">{employeeRegistration}</p>
            </div>
            
            <div className="h-px bg-border" />
            
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Tipo</p>
                <p className="font-semibold text-foreground flex items-center gap-2">
                  <MealIcon className="h-4 w-4 text-primary" />
                  {mealLabels[mealType]}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Horário</p>
                <p className="font-semibold text-foreground">{currentTime}</p>
              </div>
            </div>

            {withdrawalNumber && (
              <>
                <div className="h-px bg-border" />
                <p className="text-sm text-muted-foreground text-center">
                  Retirada #{withdrawalNumber} do dia
                </p>
              </>
            )}
          </div>
        </div>
      </motion.div>

      {/* Action Button */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="w-full max-w-[300px]"
      >
        <Button 
          onClick={onNewScan} 
          size="lg" 
          className="w-full h-14 text-lg gradient-primary text-primary-foreground shadow-button"
        >
          Próximo Funcionário
        </Button>
      </motion.div>
    </motion.div>
  );
}
