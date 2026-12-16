import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle, ScanFace } from 'lucide-react';
import { FaceSamples } from '@/components/FaceSamples';
import { Button } from '@/components/ui/button';
import { hasEnoughSamples } from '@/lib/faceProfiles';
import { checkFaceInvite, readInviteToken, submitFaceEnrollment } from '@/lib/faceEnrollment';

function EnrollmentForm({ token }: { token: string }) {
  const [status, setStatus] = useState<'checking' | 'ready' | 'invalid' | 'error' | 'saved'>('checking');
  const [checkAttempt, setCheckAttempt] = useState(0);
  const [agreed, setAgreed] = useState(false);
  const [samples, setSamples] = useState<number[][]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void checkFaceInvite(token, controller.signal).then(valid => {
      if (!controller.signal.aborted) setStatus(valid ? 'ready' : 'invalid');
    }).catch((error: Error) => {
      if (!controller.signal.aborted) {
        setMessage(error.message);
        setStatus('error');
      }
    });
    return () => controller.abort();
  }, [token, checkAttempt]);

  async function save() {
    if (!agreed || busy || !hasEnoughSamples(samples)) return;
    setBusy(true);
    setMessage('');
    try {
      await submitFaceEnrollment(token, samples);
      setSamples([]);
      setStatus('saved');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível salvar o cadastro.');
    } finally {
      setBusy(false);
    }
  }

  if (status === 'checking') return <p role="status">Verificando seu link…</p>;
  if (status === 'invalid') return <p role="status">Este link venceu, foi cancelado ou já foi usado. Peça outro ao responsável pelo NT Lanches.</p>;
  if (status === 'error') return (
    <div className="space-y-3">
      <p role="alert">{message}</p>
      <Button variant="outline" onClick={() => { setStatus('checking'); setCheckAttempt(attempt => attempt + 1); }}>Tentar novamente</Button>
    </div>
  );
  if (status === 'saved') return (
    <div role="status" className="space-y-2 text-center">
      <CheckCircle aria-hidden="true" className="mx-auto h-10 w-10 text-success" />
      <h2 className="text-xl font-semibold">Cadastro facial concluído</h2>
      <p className="text-sm text-muted-foreground">Você já pode usar o reconhecimento facial em um terminal habilitado do NT Lanches.</p>
    </div>
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Use sua própria câmera para cadastrar o rosto vinculado a este convite. O NT Lanches guarda medidas do rosto para identificar você na retirada. As fotos ficam fora do cadastro.
      </p>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1 accent-primary" checked={agreed} disabled={busy}
          onChange={event => { setAgreed(event.currentTarget.checked); setSamples([]); }} />
        Quero usar o reconhecimento facial para retirar meu lanche.
      </label>
      <p className="text-xs text-muted-foreground">A retirada manual está disponível. Para remover seu cadastro facial, fale com o responsável pelo NT Lanches.</p>
      {agreed && <FaceSamples samples={samples} onSamples={setSamples} />}
      {agreed && hasEnoughSamples(samples) && (
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy} onClick={() => void save()}>{busy ? 'Salvando…' : 'Concluir cadastro'}</Button>
          <Button variant="outline" disabled={busy} onClick={() => setSamples([])}>Refazer amostras</Button>
        </div>
      )}
      {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
    </div>
  );
}

export default function FaceEnrollment() {
  const { hash } = useLocation();
  const token = readInviteToken(hash);
  return (
    <main className="min-h-screen bg-background px-4 py-8 sm:py-14">
      <div className="mx-auto max-w-md space-y-5 rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
        <header className="flex items-center gap-3">
          <ScanFace aria-hidden="true" className="h-9 w-9 text-primary" />
          <div>
            <p className="text-sm font-medium text-muted-foreground">NT Lanches</p>
            <h1 className="font-display text-2xl font-semibold">Cadastro facial</h1>
          </div>
        </header>
        {token ? <EnrollmentForm key={token} token={token} /> : <p role="status">Abra o link individual enviado pelo responsável pelo NT Lanches.</p>}
      </div>
    </main>
  );
}
