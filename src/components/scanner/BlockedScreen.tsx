import { motion } from 'framer-motion';
import { Ban, User } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface BlockedScreenProps {
  employeeName: string;
  employeeRegistration: string;
  reason: string;
  onNewScan: () => void;
}

export function BlockedScreen({ 
  employeeName, 
  employeeRegistration, 
  reason, 
  onNewScan 
}: BlockedScreenProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="flex flex-col items-center gap-6 py-8"
    >
      {/* Blocked Icon with Animation */}
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', delay: 0.1, stiffness: 200 }}
        className="relative"
      >
        <motion.div
          animate={{ x: [-3, 3, -3, 3, 0] }}
          transition={{ duration: 0.4, delay: 0.3 }}
          className="rounded-full bg-destructive p-8 shadow-lg"
        >
          <Ban className="h-16 w-16 text-destructive-foreground" strokeWidth={3} />
        </motion.div>
      </motion.div>

      {/* Blocked Message */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="text-center space-y-4"
      >
        <h2 className="font-display text-3xl font-bold text-destructive">
          Retirada Bloqueada
        </h2>
        
        {/* Employee Card */}
        <div className="bg-destructive/5 border-2 border-destructive/30 rounded-xl p-6 shadow-card min-w-[300px]">
          <div className="space-y-4">
            {/* Employee Info */}
            <div className="flex items-center gap-4">
              <div className="rounded-full bg-destructive/10 p-3">
                <User className="h-8 w-8 text-destructive" />
              </div>
              <div className="text-left">
                <p className="font-display text-lg font-bold text-foreground">
                  {employeeName}
                </p>
                <p className="text-sm text-muted-foreground">{employeeRegistration}</p>
              </div>
            </div>
            
            <div className="h-px bg-destructive/20" />
            
            {/* Reason */}
            <div className="bg-destructive/10 rounded-lg p-4">
              <p className="text-sm font-medium text-destructive-foreground mb-1">
                Motivo do bloqueio:
              </p>
              <p className="text-destructive font-semibold text-lg">
                {reason}
              </p>
            </div>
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
          variant="outline"
          className="w-full h-14 text-lg border-2"
        >
          Voltar ao Scanner
        </Button>
      </motion.div>
    </motion.div>
  );
}
