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
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-gradient-to-b from-background to-secondary/30">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="flex flex-col items-center gap-10 px-6 text-center"
      >
        <motion.img
          src={logo}
          alt="NT Lanches"
          className="h-24 w-auto drop-shadow-md"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        />
        <div className="space-y-3">
          <h1 className="font-display text-4xl font-bold text-foreground">
            NT Lanches
          </h1>
          <p className="text-muted-foreground text-lg">
            Selecione a unidade deste terminal
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-5 w-full max-w-md">
          {units.map((u, i) => (
            <motion.div
              key={u.name}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + i * 0.1 }}
              whileHover={{ scale: 1.04, y: -4 }}
              whileTap={{ scale: 0.97 }}
              className="flex-1"
            >
              <Button
                variant="outline"
                onClick={() => setCurrentUnit(u.name)}
                className="w-full h-28 flex flex-col gap-3 text-lg font-semibold border-2 rounded-2xl shadow-md hover:shadow-lg hover:border-primary hover:bg-primary/5 transition-all duration-200"
              >
                <MapPin className="h-7 w-7 text-primary" />
                <span>{u.name}</span>
                <span className="text-xs font-normal text-muted-foreground">{u.description}</span>
              </Button>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
