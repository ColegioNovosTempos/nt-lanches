import { motion } from 'framer-motion';
import { Coffee, Cookie, UtensilsCrossed } from 'lucide-react';
import { MealType } from '@/types';
import { cn } from '@/lib/utils';

interface MealTypeSelectorProps {
  selected: MealType | null;
  onSelect: (type: MealType) => void;
}

const mealOptions: { type: MealType; label: string; description: string; icon: typeof Coffee }[] = [
  { type: 'bebida', label: 'Bebida', description: 'Apenas bebida', icon: Coffee },
  { type: 'comestivel', label: 'Comestível', description: 'Apenas alimento', icon: Cookie },
  { type: 'completo', label: 'Completo', description: 'Bebida + Alimento', icon: UtensilsCrossed },
];

export function MealTypeSelector({ selected, onSelect }: MealTypeSelectorProps) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {mealOptions.map((option, index) => {
        const isSelected = selected === option.type;
        return (
          <motion.button
            key={option.type}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.1 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onSelect(option.type)}
            className={cn(
              'relative flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all touch-manipulation',
              isSelected
                ? 'border-primary bg-primary/10 shadow-button scale-[1.02]'
                : 'border-border bg-card hover:border-primary/50 hover:shadow-card active:scale-[0.98]'
            )}
          >
            <div className={cn(
              'rounded-full p-2 transition-all',
              isSelected 
                ? 'bg-primary text-primary-foreground shadow-lg' 
                : 'bg-secondary text-secondary-foreground'
            )}>
              <option.icon className="h-6 w-6" strokeWidth={2} />
            </div>
            <div className="text-center">
              <p className={cn(
                'font-display text-sm font-bold',
                isSelected ? 'text-primary' : 'text-foreground'
              )}>
                {option.label}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{option.description}</p>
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
