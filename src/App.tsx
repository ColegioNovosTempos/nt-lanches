import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AdminProvider } from "@/contexts/AdminContext";
import { UnitProvider } from "@/contexts/UnitContext";
import { AdminGuard } from "@/components/AdminGuard";
import Scanner from "./pages/Scanner";
import History from "./pages/History";
import Admin from "./pages/Admin";
import AdminEmployees from "./pages/AdminEmployees";
import AdminSettings from "./pages/AdminSettings";
import AdminDashboard from "./pages/AdminDashboard";
import EmployeeQRCodes from "./pages/EmployeeQRCodes";
import QRDiagnostics from "./pages/QRDiagnostics";
import NotFound from "./pages/NotFound";
import FaceEnrollment from "./pages/FaceEnrollment";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <BrowserRouter>
        <UnitProvider>
        <AdminProvider>
          <Toaster />
          <Sonner />
          <Routes>
            <Route path="/" element={<Scanner />} />
            <Route path="/scanner" element={<Scanner />} />
            <Route path="/cadastro-facial" element={<FaceEnrollment />} />
            <Route path="/history" element={<History />} />
            <Route 
              path="/admin" 
              element={
                <AdminGuard>
                  <Admin />
                </AdminGuard>
              } 
            />
            <Route 
              path="/admin/employees" 
              element={
                <AdminGuard>
                  <AdminEmployees />
                </AdminGuard>
              } 
            />
            <Route 
              path="/admin/qrcodes" 
              element={
                <AdminGuard>
                  <EmployeeQRCodes />
                </AdminGuard>
              } 
            />
            <Route 
              path="/admin/dashboard" 
              element={
                <AdminGuard>
                  <AdminDashboard />
                </AdminGuard>
              } 
            />
            <Route 
              path="/admin/settings" 
              element={
                <AdminGuard>
                  <AdminSettings />
                </AdminGuard>
              } 
            />
            <Route 
              path="/admin/qr-diagnostics" 
              element={
                <AdminGuard>
                  <QRDiagnostics />
                </AdminGuard>
              } 
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AdminProvider>
        </UnitProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
