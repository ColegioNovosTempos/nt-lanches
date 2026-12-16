import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MealTypeSelector } from '@/components/MealTypeSelector';
import { Employee, MealType } from '@/types';

export type ScannerNotice = {
  variant: 'success' | 'error';
  title: string;
  name?: string;
};

interface ScannerQueuePanelProps {
  employee: Employee | null;
  isManual: boolean;
  queueSize: number;
  selectedMealType: MealType | null;
  isSubmitting: boolean;
  notice: ScannerNotice | null;
  onSelectMealType: (mealType: MealType) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ScannerQueuePanel({
  employee,
  isManual,
  queueSize,
  selectedMealType,
  isSubmitting,
  notice,
  onSelectMealType,
  onCancel,
  onConfirm,
}: ScannerQueuePanelProps) {
  if (!employee && !notice) return null;

  return createPortal(
    <div className="pointer-events-none fixed bottom-24 right-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 md:bottom-6 md:right-6 md:w-full">
      {employee && (
        <section
          aria-label="Fila de retiradas"
          className="pointer-events-auto rounded-2xl border border-success/30 bg-card p-4 shadow-lg-custom"
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-success">Disponível para retirada</h2>
              <p className="mt-1 truncate text-sm font-semibold text-foreground">{employee.name}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Matrícula {employee.registration}{isManual ? ' · Entrada manual' : ''}
              </p>
            </div>
            {queueSize > 1 && <Badge variant="secondary" className="shrink-0">{queueSize} na fila</Badge>}
          </div>

          <MealTypeSelector
            compact
            disabled={isSubmitting}
            selected={selectedMealType}
            onSelect={onSelectMealType}
          />

          <div className="mt-3 flex gap-2">
            <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting} className="h-10 flex-1">
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={onConfirm}
              disabled={!selectedMealType || isSubmitting}
              className="h-10 flex-1 gradient-primary text-primary-foreground shadow-button"
            >
              {isSubmitting ? 'Confirmando…' : 'Confirmar'}
            </Button>
          </div>
        </section>
      )}

      {notice && (
        <div
          role={notice.variant === 'error' ? 'alert' : 'status'}
          className={`pointer-events-auto flex items-start gap-2 rounded-xl border bg-card px-3 py-2.5 text-sm shadow-card ${
            notice.variant === 'error' ? 'border-destructive/40 text-destructive' : 'border-success/40 text-success'
          }`}
        >
          {notice.variant === 'error'
            ? <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            : <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />}
          <p className="min-w-0 break-words">
            <span className="font-semibold">{notice.title}</span>
            {notice.name && <span className="text-foreground"> — {notice.name}</span>}
          </p>
        </div>
      )}
    </div>,
    document.body,
  );
}
