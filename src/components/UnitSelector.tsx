import { motion } from 'framer-motion';
import { MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useUnit, UnitName } from '@/contexts/UnitContext';
import logo from '@/assets/logo.png';

interface UnitSelectorProps {
  /** If true, renders as fullscreen overlay. Otherwise inline. */
  fullscreen?: boolean;
}

const units: { name: UnitName; description: string }[] = [
  { name: 'Betim', description: 'Unidade Betim' },
  { name: 'Contagem', description: 'Unidade Contagem' },
];

export function UnitSelector({ fullscreen = true }: UnitSelectorProps) {
  const { setCurrentUnit } = useUnit();

  if (!fullscreen) {
    return (
      <div className="flex gap-2">
        {units.map((u) => (
          <Button
            key={u.name}
            variant="outline"
            size="sm"
            onClick={() => setCurrentUnit(u.name)}
            className="gap-1.5"
          >
            <MapPin className="h-3.5 w-3.5" />
            {u.name}
          </Button>
        ))}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center gap-8 px-6 text-center"
      >
        <img src={logo} alt="NT Lanches" className="h-20 w-auto" />
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold text-foreground">
            NT Lanches
          </h1>
          <p className="text-muted-foreground">
            Selecione a unidade deste terminal
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 w-full max-w-sm">
          {units.map((u) => (
            <motion.div
              key={u.name}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="flex-1"
            >
              <Button
                variant="outline"
                onClick={() => setCurrentUnit(u.name)}
                className="w-full h-24 flex flex-col gap-2 text-lg font-semibold border-2 hover:border-primary hover:bg-primary/5"
              >
                <MapPin className="h-6 w-6 text-primary" />
                {u.name}
              </Button>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
