import { motion } from 'framer-motion';
import { Coffee, Cookie, UtensilsCrossed } from 'lucide-react';
import { MealType } from '@/types';
import { cn } from '@/lib/utils';

interface MealTypeSelectorProps {
  selected: MealType | null;
  onSelect: (type: MealType) => void;
  compact?: boolean;
  disabled?: boolean;
}

const mealOptions: { type: MealType; label: string; description: string; icon: typeof Coffee }[] = [
  { type: 'bebida', label: 'Bebida', description: 'Apenas bebida', icon: Coffee },
  { type: 'comestivel', label: 'Comestível', description: 'Apenas alimento', icon: Cookie },
  { type: 'completo', label: 'Completo', description: 'Bebida + Alimento', icon: UtensilsCrossed },
];

export function MealTypeSelector({ selected, onSelect, compact = false, disabled = false }: MealTypeSelectorProps) {
  return (
    <div className={cn('grid grid-cols-3', compact ? 'gap-1.5' : 'gap-2')}>
      {mealOptions.map((option, index) => {
        const isSelected = selected === option.type;
        return (
          <motion.button
            key={option.type}
            type="button"
            disabled={disabled}
            initial={compact ? false : { opacity: 0, scale: 0.9 }}
            animate={compact ? undefined : { opacity: 1, scale: 1 }}
            transition={compact ? undefined : { delay: index * 0.1 }}
            whileTap={disabled ? undefined : { scale: 0.95 }}
            onClick={() => onSelect(option.type)}
            className={cn(
              'relative flex flex-col items-center rounded-xl border-2 transition-all touch-manipulation disabled:cursor-not-allowed disabled:opacity-60',
              compact ? 'gap-1 p-2' : 'gap-2 p-3',
              isSelected
                ? 'border-primary bg-primary/10 shadow-button scale-[1.02]'
                : 'border-border bg-card hover:border-primary/50 hover:shadow-card active:scale-[0.98]'
            )}
          >
            <div className={cn(
              'rounded-full transition-all',
              compact ? 'p-1.5' : 'p-2',
              isSelected
                ? 'bg-primary text-primary-foreground shadow-lg'
                : 'bg-secondary text-secondary-foreground'
            )}>
              <option.icon className={compact ? 'h-4 w-4' : 'h-6 w-6'} strokeWidth={2} />
            </div>
            <div className="text-center">
              <p className={cn(
                'font-display font-bold',
                compact ? 'text-xs' : 'text-sm',
                isSelected ? 'text-primary' : 'text-foreground'
              )}>
                {option.label}
              </p>
              {!compact && <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{option.description}</p>}
            </div>
            {isSelected && (
              <motion.div
                layoutId="selectedMeal"
                className="absolute inset-0 border-2 border-primary rounded-xl"
                transition={{ type: 'spring', duration: 0.3 }}
              />
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
