import { useEffect, useState } from 'react';
import { Copy, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { enrollmentUrl, manageFaceEnrollment } from '@/lib/faceEnrollment';

export function FaceInviteManager({ employeeId }: { employeeId: string }) {
  const [enrolled, setEnrolled] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [link, setLink] = useState<URL | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void manageFaceEnrollment(employeeId, 'status', controller.signal).then(status => {
      if (controller.signal.aborted) return;
      setEnrolled(status.enrolled);
      setExpiresAt(status.expiresAt);
      setLoaded(true);
    }).catch((error: Error) => {
      if (!controller.signal.aborted) setMessage(error.message);
    });
    return () => controller.abort();
  }, [employeeId]);

  async function update(operation: 'create' | 'revoke' | 'remove') {
    setBusy(true);
    setMessage('');
    try {
      const status = await manageFaceEnrollment(employeeId, operation);
      setLink(status.token ? enrollmentUrl(status.token) : null);
      setEnrolled(status.enrolled);
      setExpiresAt(status.expiresAt);
      setConfirmRemove(false);
      if (operation === 'revoke') setMessage('Link cancelado.');
      if (operation === 'remove') setMessage('Cadastro remoto removido e link cancelado.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível concluir a operação.');
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.href);
      setMessage('Link copiado. Envie somente para a pessoa cadastrada.');
    } catch {
      setMessage('Selecione e copie o link no campo acima.');
    }
  }

  return (
    <section aria-labelledby="invite-heading" className="space-y-3 rounded-xl border p-3">
      <h3 id="invite-heading" className="text-sm font-semibold">Cadastro por link</h3>
      <p className="text-sm text-muted-foreground">
        Envie o link individual para a pessoa usar a câmera do celular. O link vence em 24 horas ou após o primeiro cadastro.
      </p>
      {loaded && (
        <>
          <p className="text-sm font-medium">{enrolled ? 'Cadastro remoto ativo' : 'Aguardando cadastro remoto'}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" className="gap-2" disabled={busy} onClick={() => void update('create')}>
              <Link2 className="h-4 w-4" />
              {expiresAt ? 'Gerar novo link' : enrolled ? 'Gerar link de recadastro' : 'Gerar link'}
            </Button>
            {expiresAt && (
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => void update('revoke')}>Cancelar link</Button>
            )}
          </div>
          {expiresAt && (
            <p className="text-xs text-muted-foreground">
              Válido até {new Date(expiresAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })}.
            </p>
          )}
          {link && (
            <>
              <div className="flex gap-2">
                <Input aria-label="Link individual de cadastro" readOnly value={link.href} onFocus={event => event.currentTarget.select()} />
                <Button size="sm" disabled={busy} onClick={() => void copyLink()} className="gap-2">
                  <Copy className="h-4 w-4" /> Copiar link
                </Button>
              </div>
              {link.protocol !== 'https:' && (
                <p className="text-xs text-muted-foreground">Link desta prévia local. Para enviar a outro celular, gere o link no endereço publicado em HTTPS.</p>
              )}
            </>
          )}
          {enrolled && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">Ao concluir um recadastro pelo link, as amostras remotas anteriores serão substituídas.</p>
              {confirmRemove && <p className="text-sm">Remover o cadastro remoto e cancelar o link desta pessoa?</p>}
              <Button size="sm" variant={confirmRemove ? 'destructive' : 'ghost'} disabled={busy}
                onClick={() => confirmRemove ? void update('remove') : setConfirmRemove(true)}>
                {confirmRemove ? 'Confirmar remoção remota' : 'Remover cadastro remoto'}
              </Button>
              {confirmRemove && <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirmRemove(false)}>Voltar</Button>}
            </div>
          )}
        </>
      )}
      {message && <p role="status" className="text-sm">{message}</p>}
    </section>
  );
}
