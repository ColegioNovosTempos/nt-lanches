import { QRCodeSVG } from 'qrcode.react';
import { motion } from 'framer-motion';
import { Download, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Employee } from '@/types';

interface EmployeeQRCodeProps {
  employee: Employee;
}

export function EmployeeQRCode({ employee }: EmployeeQRCodeProps) {
  const downloadQRCode = () => {
    const svg = document.getElementById(`qr-${employee.id}`);
    if (!svg) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    img.onload = () => {
      canvas.width = 300;
      canvas.height = 350;
      
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 50, 20, 200, 200);
        
        ctx.fillStyle = '#1a1a1a';
        ctx.font = 'bold 16px Inter';
        ctx.textAlign = 'center';
        ctx.fillText(employee.name, 150, 250);
        
        ctx.font = '14px Inter';
        ctx.fillStyle = '#666666';
        ctx.fillText(`Matrícula: ${employee.registration}`, 150, 275);
        ctx.fillText(employee.department, 150, 295);
      }

      const link = document.createElement('a');
      link.download = `qrcode_${employee.registration}.png`;
      link.href = canvas.toDataURL();
      link.click();
    };

    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center gap-4 p-6 bg-card rounded-xl border border-border shadow-card"
    >
      <div className="flex items-center gap-3">
        <div className="rounded-full bg-primary/10 p-2">
          <User className="h-5 w-5 text-primary" />
        </div>
        <div className="text-center">
          <p className="font-display font-semibold text-foreground">{employee.name}</p>
          <p className="text-sm text-muted-foreground">{employee.registration}</p>
        </div>
      </div>

      <div className="p-4 bg-background rounded-lg">
        <QRCodeSVG
          id={`qr-${employee.id}`}
          value={employee.qrCode}
          size={180}
          level="H"
          includeMargin
          fgColor="hsl(142, 70%, 35%)"
        />
      </div>

      <p className="text-sm text-muted-foreground">{employee.department}</p>

      <Button onClick={downloadQRCode} variant="outline" size="sm" className="gap-2">
        <Download className="h-4 w-4" />
        Baixar QR Code
      </Button>
    </motion.div>
  );
}
