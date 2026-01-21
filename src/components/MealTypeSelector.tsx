import { motion } from 'framer-motion';
import { Coffee, Cookie, UtensilsCrossed } from 'lucide-react';
import { MealType } from '@/types';
import { cn } from '@/lib/utils';

interface MealTypeSelectorProps {
  selected: MealType | null;
  onSelect: (type: MealType) => void;
}

const mealOptions: { type: MealType; label: string; description: string; icon: typeof Coffee }[] = [
  { 
    type: 'bebida', 
    label: 'Bebida', 
    description: 'Apenas bebida',
    icon: Coffee 
  },
  { 
    type: 'comestivel', 
    label: 'Comestível', 
    description: 'Apenas alimento',
    icon: Cookie 
  },
  { 
    type: 'completo', 
    label: 'Completo', 
    description: 'Bebida + Alimento',
    icon: UtensilsCrossed 
  },
];

export function MealTypeSelector({ selected, onSelect }: MealTypeSelectorProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
              'relative flex flex-col items-center gap-4 p-8 rounded-2xl border-3 transition-all touch-manipulation',
              isSelected
                ? 'border-primary bg-primary/10 shadow-button scale-[1.02]'
                : 'border-border bg-card hover:border-primary/50 hover:shadow-card active:scale-[0.98]'
            )}
          >
            <div className={cn(
              'rounded-full p-5 transition-all',
              isSelected 
                ? 'bg-primary text-primary-foreground shadow-lg' 
                : 'bg-secondary text-secondary-foreground'
            )}>
              <option.icon className="h-10 w-10" strokeWidth={2} />
            </div>
            <div className="text-center">
              <p className={cn(
                'font-display text-xl font-bold',
                isSelected ? 'text-primary' : 'text-foreground'
              )}>
                {option.label}
              </p>
              <p className="text-sm text-muted-foreground mt-1">{option.description}</p>
            </div>
            {isSelected && (
              <motion.div
                layoutId="selectedMeal"
                className="absolute inset-0 border-3 border-primary rounded-2xl"
                transition={{ type: 'spring', duration: 0.3 }}
              />
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
