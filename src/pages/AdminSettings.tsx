import { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  ArrowLeft, 
  Settings, 
  Clock, 
  Shield,
  Save,
  Sun,
  Moon
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from '@/components/ui/input-otp';
import { useAdmin } from '@/contexts/AdminContext';
import { useToast } from '@/hooks/use-toast';

export default function AdminSettings() {
  const { settings, updateSettings } = useAdmin();
  const { toast } = useToast();
  
  const [localSettings, setLocalSettings] = useState(settings);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  const handleSaveSettings = async () => {
    try {
    await updateSettings(localSettings);
    toast({
      title: 'Configurações salvas!',
      description: 'As configurações do sistema foram atualizadas.',
    });
    } catch {
      toast({ title: 'Não foi possível salvar', description: 'Digite o PIN novamente e tente outra vez.', variant: 'destructive' });
    }
  };

  const handleChangePin = async () => {
    if (newPin.length !== 4) {
      toast({
        title: 'PIN inválido',
        description: 'O PIN deve ter 4 dígitos.',
        variant: 'destructive',
      });
      return;
    }
    
    if (newPin !== confirmPin) {
      toast({
        title: 'PINs não coincidem',
        description: 'Os PINs digitados são diferentes.',
        variant: 'destructive',
      });
      return;
    }
    
    try {
    await updateSettings({ adminPin: newPin });
    setNewPin('');
    setConfirmPin('');
    
    toast({
      title: 'PIN alterado!',
      description: 'O novo PIN foi salvo com sucesso.',
    });
    } catch {
      toast({ title: 'Não foi possível alterar o PIN', description: 'Entre novamente e tente outra vez.', variant: 'destructive' });
    }
  };

  return (
    <Layout>
      <div className="space-y-6 pb-20 md:pb-8">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Link to="/admin">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-accent/10 p-3">
              <Settings className="h-6 w-6 text-accent" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-foreground">
                Configurações do Sistema
              </h1>
              <p className="text-sm text-muted-foreground">
                Horários, regras e segurança
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-6">
          {/* Time Periods */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-display">
                  <Clock className="h-5 w-5 text-primary" />
                  Horários dos Períodos
                </CardTitle>
                <CardDescription>
                  Defina os horários de início e fim de cada período
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Morning */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Sun className="h-5 w-5 text-warning" />
                    <Label className="text-base font-semibold">Período da Manhã</Label>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Início</Label>
                      <Input
                        type="time"
                        value={localSettings.morningStart}
                        onChange={(e) => setLocalSettings({ ...localSettings, morningStart: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Fim</Label>
                      <Input
                        type="time"
                        value={localSettings.morningEnd}
                        onChange={(e) => setLocalSettings({ ...localSettings, morningEnd: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {/* Afternoon */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Moon className="h-5 w-5 text-info" />
                    <Label className="text-base font-semibold">Período da Tarde</Label>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Início</Label>
                      <Input
                        type="time"
                        value={localSettings.afternoonStart}
                        onChange={(e) => setLocalSettings({ ...localSettings, afternoonStart: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Fim</Label>
                      <Input
                        type="time"
                        value={localSettings.afternoonEnd}
                        onChange={(e) => setLocalSettings({ ...localSettings, afternoonEnd: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Rules */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-display">
                  <Shield className="h-5 w-5 text-primary" />
                  Regras de Retirada
                </CardTitle>
                <CardDescription>
                  Configure as regras de bloqueio e limites
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Bloquear após retirada no período</Label>
                    <p className="text-xs text-muted-foreground">
                      Impede que o funcionário retire mais de uma vez por período
                    </p>
                  </div>
                  <Switch
                    checked={localSettings.blockAfterWithdrawal}
                    onCheckedChange={(checked) => 
                      setLocalSettings({ ...localSettings, blockAfterWithdrawal: checked })
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label>Máximo de retiradas por dia</Label>
                  <Input
                    type="number"
                    min="1"
                    max="10"
                    value={localSettings.maxWithdrawalsPerDay}
                    onChange={(e) => 
                      setLocalSettings({ 
                        ...localSettings, 
                        maxWithdrawalsPerDay: parseInt(e.target.value) || 1 
                      })
                    }
                    className="w-24"
                  />
                  <p className="text-xs text-muted-foreground">
                    Número máximo de retiradas permitidas por dia para cada funcionário
                  </p>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Save Button */}
          <Button 
            onClick={handleSaveSettings} 
            className="w-full gradient-primary text-primary-foreground shadow-button"
            size="lg"
          >
            <Save className="h-5 w-5 mr-2" />
            Salvar Configurações
          </Button>

          {/* Change PIN */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-display">
                  <Shield className="h-5 w-5 text-destructive" />
                  Alterar PIN Admin
                </CardTitle>
                <CardDescription>
                  Defina um novo PIN de 4 dígitos para acesso administrativo
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Novo PIN</Label>
                    <InputOTP maxLength={4} value={newPin} onChange={setNewPin}>
                      <InputOTPGroup className="gap-2">
                        <InputOTPSlot index={0} className="w-12 h-12" />
                        <InputOTPSlot index={1} className="w-12 h-12" />
                        <InputOTPSlot index={2} className="w-12 h-12" />
                        <InputOTPSlot index={3} className="w-12 h-12" />
                      </InputOTPGroup>
                    </InputOTP>
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Confirmar PIN</Label>
                    <InputOTP maxLength={4} value={confirmPin} onChange={setConfirmPin}>
                      <InputOTPGroup className="gap-2">
                        <InputOTPSlot index={0} className="w-12 h-12" />
                        <InputOTPSlot index={1} className="w-12 h-12" />
                        <InputOTPSlot index={2} className="w-12 h-12" />
                        <InputOTPSlot index={3} className="w-12 h-12" />
                      </InputOTPGroup>
                    </InputOTP>
                  </div>
                </div>

                <Button 
                  onClick={handleChangePin}
                  variant="outline"
                  disabled={newPin.length !== 4 || confirmPin.length !== 4}
                >
                  Alterar PIN
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </Layout>
  );
}
