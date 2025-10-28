import { useState, useEffect } from "react";
import { Card } from "./components/ui/card";
import { Button } from "./components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./components/ui/dialog";
import { 
  LayoutDashboard, 
  Pill, 
  Users, 
  ShoppingCart, 
  FileText, 
  Settings,
  Menu,
  X,
  Truck,
  UserCheck,
  BarChart3,
  LogOut
} from "lucide-react";
import { AuthProvider, useAuth } from "./components/AuthProvider";
import { LoginPage } from "./components/LoginPage";
import { SignupPage } from "./components/SignupPage";
import { DashboardOverview } from "./components/DashboardOverview";
import { MedicineInventory } from "./components/MedicineInventory";
import { PatientManagement } from "./components/PatientManagement";
import { PrescriptionManagement } from "./components/PrescriptionManagement";
import { PaymentProcessing } from "./components/PaymentProcessing";
import { SalesManagement } from "./components/SalesManagement";
import { SupplierManagement } from "./components/SupplierManagement";
import { ReportsAnalytics } from "./components/ReportsAnalytics";
import { SettingsManagement } from "./components/SettingsManagement";
import { NotificationSystem } from "./components/NotificationSystem";

type ViewType = "dashboard" | "inventory" | "patients" | "prescriptions" | "payments" | "sales" | "suppliers" | "reports" | "settings";

const navigationItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["Admin", "Pharmacist", "Accountant"] },
  { id: "inventory", label: "Medicine Inventory", icon: Pill, roles: ["Admin", "Pharmacist"] },
  { id: "patients", label: "Patient Management", icon: Users, roles: ["Admin", "Pharmacist"] },
  { id: "prescriptions", label: "Prescriptions & Bills", icon: FileText, roles: ["Admin", "Pharmacist"] },
  { id: "payments", label: "Payment Processing", icon: ShoppingCart, roles: ["Admin", "Accountant"] },
  { id: "sales", label: "Sales Overview", icon: BarChart3, roles: ["Admin"] },
  { id: "suppliers", label: "Supplier Management", icon: Truck, roles: ["Admin"] },
  { id: "reports", label: "Reports & Analytics", icon: BarChart3, roles: ["Admin"] },
  { id: "settings", label: "Settings", icon: Settings, roles: ["Admin"] },
];

function AppContent() {
  const [currentView, setCurrentView] = useState<ViewType>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const { user, loading, signOut } = useAuth();

  // Listen for navigation events from quick actions
  useEffect(() => {
    const handleNavigateToView = (event: CustomEvent) => {
      const view = event.detail;
      if (view === "walk-in-sale" || view === "print-bill") {
        setCurrentView("prescriptions");
      } else if (view === "print-receipt") {
        setCurrentView("payments");
      } else if (view === "user-management" || view === "all-transactions") {
        // Handle special admin views within settings
        setCurrentView("settings");
        // Also dispatch event to switch to the correct tab
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('switchSettingsTab', { detail: view }));
        }, 100);
      } else {
        setCurrentView(view as ViewType);
      }
    };

    window.addEventListener('navigateToView', handleNavigateToView as EventListener);
    return () => {
      window.removeEventListener('navigateToView', handleNavigateToView as EventListener);
    };
  }, []);

  // Filter navigation based on user role
  const navigation = navigationItems.filter(item => 
    user?.role && item.roles.includes(user.role)
  );

  const handleSignOut = async () => {
    await signOut();
    setShowLogoutConfirm(false);
  };

  const confirmLogout = () => {
    setShowLogoutConfirm(true);
  };

  const renderCurrentView = () => {
    switch (currentView) {
      case "dashboard":
        return <DashboardOverview />;
      case "inventory":
        return <MedicineInventory />;
      case "patients":
        return <PatientManagement />;
      case "prescriptions":
        return <PrescriptionManagement />;
      case "payments":
        return <PaymentProcessing />;
      case "sales":
        return <SalesManagement />;
      case "suppliers":
        return <SupplierManagement />;
      case "reports":
        return <ReportsAnalytics />;
      case "settings":
        return <SettingsManagement />;
      default:
        return <DashboardOverview />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="p-8 text-center">
          <div className="flex items-center justify-center mb-4">
            <Pill className="h-8 w-8 text-blue-600 animate-pulse" />
          </div>
          <h2 className="text-lg font-semibold mb-2">PharmaCare</h2>
          <p className="text-muted-foreground">Loading...</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Notification System */}
      <NotificationSystem />
      
      {/* Logout Confirmation Dialog */}
      <Dialog open={showLogoutConfirm} onOpenChange={setShowLogoutConfirm}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Logout</DialogTitle>
            <DialogDescription>
              Are you sure you want to sign out? Any unsaved changes may be lost.
            </DialogDescription>
          </DialogHeader>
          <div className="flex space-x-2 mt-4">
            <Button 
              variant="outline" 
              className="flex-1"
              onClick={() => setShowLogoutConfirm(false)}
            >
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              className="flex-1"
              onClick={handleSignOut}
            >
              Sign Out
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Top header */}
      <header className="fixed top-0 left-0 right-0 bg-white border-b border-border px-6 py-4 z-40 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="flex items-center space-x-2 lg:hidden">
              <div className="w-8 h-8 rounded-xl bg-primary flex items-center justify-center">
                <Pill className="h-4 w-4 text-white" />
              </div>
              <h1 className="text-lg font-semibold text-foreground">PharmaCare</h1>
            </div>
            {/* Search bar for larger screens */}
            <div className="hidden lg:flex items-center bg-gray-100 rounded-lg px-4 py-2.5 w-80">
              <svg className="h-4 w-4 text-gray-400 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m21 21-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input 
                className="bg-transparent border-none outline-none text-sm placeholder:text-gray-400 flex-1"
                placeholder="Tap to search"
              />
            </div>
          </div>
          <div className="flex items-center space-x-4">
            {/* Notification icon */}
            <div className="hidden sm:flex">
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center cursor-pointer">
                <span className="text-white text-sm">?</span>
              </div>
            </div>
            
            {/* User profile */}
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center">
                <span className="text-sm font-medium text-gray-600">{user?.name?.charAt(0)}</span>
              </div>
              <div className="hidden sm:block">
                <div className="text-sm font-semibold text-foreground">{user?.name}</div>
                <div className="text-xs text-muted-foreground">{user?.role}</div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={`fixed left-0 top-0 h-screen w-64 bg-white border-r border-border z-50 transform transition-transform duration-300 ease-in-out ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      } lg:translate-x-0`}>
        <div className="flex items-center space-x-3 p-6 border-b border-border">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
            <Pill className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-foreground">PharmaCare</h1>
            <p className="text-xs text-muted-foreground">Management System</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="lg:hidden ml-auto"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <nav className="space-y-2 px-4 py-4">
          {navigation.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setCurrentView(item.id as ViewType);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-left transition-all duration-200 font-medium ${
                  isActive 
                    ? 'bg-primary text-white shadow-lg' 
                    : 'text-muted-foreground hover:bg-gray-50 hover:text-foreground'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
                {/* Add notification badge for certain items if needed */}
                {item.id === 'prescriptions' && (
                  <div className="ml-auto w-5 h-5 bg-blue-500 text-white text-xs rounded-full flex items-center justify-center">
                    2
                  </div>
                )}
              </button>
            );
          })}
        </nav>

        {/* Log Out button at bottom */}
        <div className="absolute bottom-0 left-0 right-0 p-4">
          <button
            onClick={confirmLogout}
            className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-left transition-all duration-200 font-medium text-muted-foreground hover:bg-gray-50 hover:text-foreground"
          >
            <LogOut className="h-5 w-5" />
            <span>Log Out</span>
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className="pt-20 lg:ml-64">
        {/* Page content */}
        <main className="p-6">
          {renderCurrentView()}
        </main>
      </div>
    </div>
  );
}

function AuthFlow() {
  const [isLogin, setIsLogin] = useState(true);
  const { user } = useAuth();

  if (user) {
    return <AppContent />;
  }

  return isLogin ? (
    <LoginPage onSwitchToSignup={() => setIsLogin(false)} />
  ) : (
    <SignupPage onSwitchToLogin={() => setIsLogin(true)} />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AuthFlow />
    </AuthProvider>
  );
}