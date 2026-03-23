import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  QrCode, 
  Users, 
  ClipboardList, 
  LayoutDashboard,
  Lock,
  Shield,
  MapPin,
  ExternalLink
} from 'lucide-react';
import logo from '@/assets/logo.png';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { AdminPinDialog } from '@/components/AdminPinDialog';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useAdmin } from '@/contexts/AdminContext';
import { useUnit } from '@/contexts/UnitContext';
import { UnitSelector } from '@/components/UnitSelector';

interface LayoutProps {
  children: React.ReactNode;
}

const navItems = [
  { path: '/scanner', icon: QrCode, label: 'Scanner' },
  { path: '/history', icon: ClipboardList, label: 'Histórico' },
];

export function Layout({ children }: LayoutProps) {
  const location = useLocation();
  const [pinDialogOpen, setPinDialogOpen] = useState(false);
  const { isAdmin } = useAdmin();
  const { currentUnit, clearUnit } = useUnit();

  if (!currentUnit) {
    return <UnitSelector fullscreen />;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-card/80 backdrop-blur-md shadow-sm">
        <div className="container mx-auto px-4 py-3 sm:py-4 md:py-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2 sm:gap-3">
              <img src={logo} alt="NT Lanches" className="h-8 sm:h-10 md:h-12 w-auto" />
              <div>
                <h1 className="font-display text-base sm:text-lg md:text-xl font-bold text-foreground">
                  NT Lanches
                </h1>
                <p className="text-[10px] sm:text-xs text-muted-foreground hidden sm:block">
                  Sistema de Controle de Refeições
                </p>
              </div>
            </Link>

            {/* Unit Badge + Theme Toggle */}
            <div className="flex items-center gap-2">
              <button
                onClick={clearUnit}
                className="flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/20 transition-colors"
                title="Trocar unidade"
              >
                <MapPin className="h-3 w-3" />
                {currentUnit}
              </button>
              <ThemeToggle />
            </div>

            {/* Mobile Admin Button */}
            <div className="md:hidden">
              {isAdmin ? (
                <Link
                  to="/admin"
                  className="flex items-center justify-center p-2 rounded-lg text-primary bg-primary/10"
                >
                  <Shield className="h-5 w-5" />
                </Link>
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setPinDialogOpen(true)}
                  className="text-muted-foreground"
                >
                  <Lock className="h-5 w-5" />
                </Button>
              )}
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => {
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={cn(
                      'relative flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                      isActive 
                        ? 'text-primary' 
                        : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                    )}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                    {isActive && (
                      <motion.div
                        layoutId="activeTab"
                        className="absolute inset-0 bg-primary/10 rounded-lg -z-10"
                        transition={{ type: 'spring', duration: 0.5 }}
                      />
                    )}
                  </Link>
                );
              })}
              
              {/* Gerador QR - External */}
              <a
                href="https://geradordeqrcodeient.lovable.app"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              >
                <ExternalLink className="h-4 w-4" />
                Gerador QR
              </a>

              {/* Admin Button */}
              {isAdmin ? (
                <Link
                  to="/admin"
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-primary bg-primary/10 hover:bg-primary/20 transition-colors ml-2"
                >
                  <Shield className="h-4 w-4" />
                  Admin
                </Link>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPinDialogOpen(true)}
                  className="ml-2 text-muted-foreground hover:text-foreground"
                >
                  <Lock className="h-4 w-4" />
                </Button>
              )}
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-6">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          {children}
        </motion.div>
      </main>

      {/* Mobile Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden border-t border-border bg-card/95 backdrop-blur-md pb-safe">
        <div className="flex items-center justify-around py-3 px-4">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  'flex flex-col items-center gap-1 px-4 py-2 rounded-xl transition-all',
                  isActive 
                    ? 'text-primary bg-primary/10' 
                    : 'text-muted-foreground active:scale-95'
                )}
              >
                <item.icon className="h-6 w-6" />
                <span className="text-[10px] font-medium">{item.label}</span>
              </Link>
            );
          })}
          <a
            href="https://geradordeqrcodeient.lovable.app"
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1 px-4 py-2 rounded-xl transition-all text-muted-foreground active:scale-95"
          >
            <ExternalLink className="h-6 w-6" />
            <span className="text-[10px] font-medium">Gerador QR</span>
          </a>
        </div>
      </nav>
      
      {/* Admin PIN Dialog */}
      <AdminPinDialog open={pinDialogOpen} onOpenChange={setPinDialogOpen} />
    </div>
  );
}
