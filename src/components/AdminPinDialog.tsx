import { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from '@/components/ui/input-otp';
import { Button } from '@/components/ui/button';
import { useAdmin } from '@/contexts/AdminContext';
import { useNavigate } from 'react-router-dom';

interface AdminPinDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AdminPinDialog({ open, onOpenChange }: AdminPinDialogProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [shake, setShake] = useState(false);
  const [checking, setChecking] = useState(false);
  const { login } = useAdmin();
  const navigate = useNavigate();

  const handlePinChange = async (value: string) => {
    if (checking) return;
    setPin(value);
    setError(false);
    
    if (value.length === 4) {
      setChecking(true);
      let success = false;
      try { success = await login(value); } catch { success = false; }
      setChecking(false);
      if (success) {
        onOpenChange(false);
        setPin('');
        navigate('/admin');
      } else {
        setError(true);
        setShake(true);
        setTimeout(() => {
          setShake(false);
          setPin('');
        }, 500);
      }
    }
  };

  const handleClose = () => {
    onOpenChange(false);
    setPin('');
    setError(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 justify-center font-display">
            <Lock className="h-5 w-5 text-primary" />
            Acesso Administrativo
          </DialogTitle>
        </DialogHeader>
        
        <div className="flex flex-col items-center gap-6 py-6">
          <p className="text-sm text-muted-foreground text-center">
            Digite o PIN de 4 dígitos para acessar o painel administrativo
          </p>
          
          <motion.div
            animate={shake ? { x: [-10, 10, -10, 10, 0] } : {}}
            transition={{ duration: 0.4 }}
          >
            <InputOTP
              maxLength={4}
              disabled={checking}
              value={pin}
              onChange={handlePinChange}
              className="gap-3"
            >
              <InputOTPGroup className="gap-3">
                <InputOTPSlot 
                  index={0} 
                  className={`w-14 h-14 text-xl ${error ? 'border-destructive' : ''}`}
                />
                <InputOTPSlot 
                  index={1} 
                  className={`w-14 h-14 text-xl ${error ? 'border-destructive' : ''}`}
                />
                <InputOTPSlot 
                  index={2} 
                  className={`w-14 h-14 text-xl ${error ? 'border-destructive' : ''}`}
                />
                <InputOTPSlot 
                  index={3} 
                  className={`w-14 h-14 text-xl ${error ? 'border-destructive' : ''}`}
                />
              </InputOTPGroup>
            </InputOTP>
          </motion.div>
          
          {error && (
            <motion.p
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-sm text-destructive font-medium"
            >
              PIN incorreto. Tente novamente.
            </motion.p>
          )}
          
          <Button variant="ghost" onClick={handleClose} className="mt-2">
            <X className="h-4 w-4 mr-2" />
            Cancelar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
