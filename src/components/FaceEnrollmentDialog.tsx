import { useEffect, useRef, useState } from 'react';
import { FaceSamples } from '@/components/FaceSamples';
import { FaceInviteManager } from '@/components/FaceInviteManager';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { requireAdminSession } from '@/lib/adminSession';
import { hasEnoughSamples, readFaceProfiles, removeFaceProfile, saveFaceProfile } from '@/lib/faceProfiles';
import { Employee } from '@/types';

type Props = {
  employee: Employee;
  onClose: () => void;
  checkEmployee: (id: string) => Promise<Employee>;
};

function readEnrollment(employeeId: string) {
  try {
    return { enrolled: Boolean(readFaceProfiles()[employeeId]), error: '' };
  } catch {
    return { enrolled: false, error: 'O navegador não conseguiu acessar os cadastros faciais.' };
  }
}

export function FaceEnrollmentDialog({ employee, onClose, checkEmployee }: Props) {
  const [samples, setSamples] = useState<number[][]>([]);
  const [enrollment, setEnrollment] = useState(() => readEnrollment(employee.id));
  const [working, setWorking] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [message, setMessage] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const alive = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  async function updateProfile(remove: boolean) {
    if (working) return;
    setWorking(true);
    setMessage('');
    try {
      await requireAdminSession();
      if (!remove) await checkEmployee(employee.id);
      if (!alive.current) return;
      if (remove) removeFaceProfile(employee.id);
      else saveFaceProfile(employee.id, samples);
      setEnrollment(readEnrollment(employee.id));
      setSamples([]);
      setConfirmRemove(false);
      setMessage(remove ? 'Cadastro facial removido deste terminal.' : 'Cadastro facial salvo neste terminal.');
    } catch (error) {
      if (alive.current) setMessage(error instanceof Error ? error.message : 'Não foi possível atualizar o cadastro facial.');
    } finally {
      if (alive.current) setWorking(false);
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !working) onClose(); }}>
      <DialogContent className={`flex h-[100dvh] w-full max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 p-0 sm:h-auto sm:max-h-[90dvh] sm:w-[calc(100%-2rem)] ${cameraOpen ? 'sm:max-w-5xl' : 'sm:max-w-lg'} sm:rounded-2xl sm:border`}>
        <DialogHeader className="shrink-0 border-b px-4 py-4 pr-12 text-left sm:px-6">
          <DialogTitle>Cadastro facial</DialogTitle>
          <DialogDescription className="break-words">{employee.name} · Matrícula {employee.registration}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-4 py-4 sm:px-6 sm:py-5">
          <FaceInviteManager employeeId={employee.id} />
          <p className="text-sm text-muted-foreground">
            Para cadastrar presencialmente só neste terminal, use a câmera abaixo. A retirada manual continua disponível.
          </p>
          <p className="text-sm font-medium">
            {enrollment.error || (enrollment.enrolled ? 'Rosto cadastrado neste terminal' : 'Rosto ainda não cadastrado neste terminal')}
          </p>
          {message && <p role="status" className="text-sm">{message}</p>}
          {!enrollment.error && (
            <>
              <FaceSamples samples={samples} onSamples={setSamples} onCameraEnabledChange={setCameraOpen} />
              {hasEnoughSamples(samples) && (
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => void updateProfile(false)} disabled={working}>
                    {enrollment.enrolled ? 'Substituir cadastro' : 'Salvar cadastro'}
                  </Button>
                  <Button variant="outline" onClick={() => setSamples([])} disabled={working}>Refazer amostras</Button>
                </div>
              )}
              {enrollment.enrolled && (
                <div className="space-y-2">
                  {confirmRemove && <p className="text-sm">Remover o cadastro facial desta matrícula neste navegador?</p>}
                  <Button variant={confirmRemove ? 'destructive' : 'outline'} disabled={working}
                    onClick={() => confirmRemove ? void updateProfile(true) : setConfirmRemove(true)}>
                    {confirmRemove ? 'Confirmar remoção' : 'Remover cadastro facial'}
                  </Button>
                  {confirmRemove && <Button variant="ghost" disabled={working} onClick={() => setConfirmRemove(false)}>Cancelar</Button>}
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
