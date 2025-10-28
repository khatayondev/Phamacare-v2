import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { 
  Pill, 
  Users, 
  DollarSign, 
  AlertTriangle, 
  TrendingUp, 
  Package, 
  Plus,
  FileText,
  ShoppingCart,
  Receipt,
  Eye,
  CheckCircle,
  UserPlus,
  BarChart3,
  CreditCard,
  ArrowUp,
  ArrowDown,
  Activity
} from "lucide-react";
import { analyticsAPI } from "../utils/api";
import { WorkflowStatus } from "./WorkflowStatus";
import { SystemStatus } from "./SystemStatus";
import { useAuth } from "./AuthProvider";

interface DashboardData {
  totalRevenue?: number;
  todayRevenue?: number;
  totalSales?: number;
  todaySales?: number;
  totalPatients?: number;
  totalMedicines?: number;
  lowStockItems?: Array<{
    name: string;
    stock: number;
    expiryDate: string;
  }>;
  expiringSoon?: Array<{
    name: string;
    expiryDate: string;
  }>;
  recentSales?: Array<{
    id: string;
    customerName: string;
    total: number;
    date: string;
  }>;
}

export function DashboardOverview() {
  const { user } = useAuth();
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const data = await analyticsAPI.getDashboard();
      setDashboardData(data);
      setError(null);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickAction = (action: string) => {
    // Dispatch custom event to navigate to different views
    window.dispatchEvent(new CustomEvent('navigateToView', { detail: action }));
  };

  const renderQuickActions = () => {
    if (!user?.role) return null;

    const getQuickActions = () => {
      switch (user.role) {
        case 'Admin':
          return [
            { 
              icon: Plus, 
              label: "Add Drug", 
              action: "inventory",
              color: "text-blue-600",
              bgColor: "hover:bg-blue-50"
            },
            { 
              icon: Package, 
              label: "Restock", 
              action: "suppliers",
              color: "text-green-600",
              bgColor: "hover:bg-green-50"
            },
            { 
              icon: UserPlus, 
              label: "Approve Users", 
              action: "user-management",
              color: "text-purple-600",
              bgColor: "hover:bg-purple-50"
            },
            { 
              icon: BarChart3, 
              label: "View Reports", 
              action: "reports",
              color: "text-orange-600",
              bgColor: "hover:bg-orange-50"
            },
            { 
              icon: Eye, 
              label: "All Transactions", 
              action: "all-transactions",
              color: "text-indigo-600",
              bgColor: "hover:bg-indigo-50"
            }
          ];
        
        case 'Pharmacist':
          return [
            { 
              icon: FileText, 
              label: "Create Prescription", 
              action: "prescriptions",
              color: "text-blue-600",
              bgColor: "hover:bg-blue-50"
            },
            { 
              icon: ShoppingCart, 
              label: "Serve Walk-in Customer", 
              action: "walk-in-sale",
              color: "text-green-600",
              bgColor: "hover:bg-green-50"
            },
            { 
              icon: Users, 
              label: "View Patients", 
              action: "patients",
              color: "text-purple-600",
              bgColor: "hover:bg-purple-50"
            },
            { 
              icon: Receipt, 
              label: "Print Prescription Bill", 
              action: "print-bill",
              color: "text-orange-600",
              bgColor: "hover:bg-orange-50"
            }
          ];
        
        case 'Accountant':
          return [
            { 
              icon: CheckCircle, 
              label: "Confirm Payment", 
              action: "payments",
              color: "text-blue-600",
              bgColor: "hover:bg-blue-50"
            },
            { 
              icon: Receipt, 
              label: "Print Receipt", 
              action: "print-receipt",
              color: "text-green-600",
              bgColor: "hover:bg-green-50"
            },
            { 
              icon: CreditCard, 
              label: "View Transactions", 
              action: "payments",
              color: "text-purple-600",
              bgColor: "hover:bg-purple-50"
            }
          ];
        
        default:
          return [];
      }
    };

    const actions = getQuickActions();

    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="text-lg font-semibold">Quick Actions</span>
            <Badge className="bg-primary/10 text-primary hover:bg-primary/10">
              {user.role}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {actions.map((action, index) => {
              const Icon = action.icon;
              return (
                <button
                  key={index}
                  onClick={() => handleQuickAction(action.action)}
                  className="flex flex-col items-center p-4 rounded-xl bg-gray-50 hover:bg-gray-100 hover:shadow-md transition-all duration-200 border border-transparent hover:border-gray-200 group"
                >
                  <div className={`w-12 h-12 rounded-xl mb-3 flex items-center justify-center transition-all duration-200 ${
                    action.color === 'text-blue-600' ? 'bg-blue-100 group-hover:bg-blue-200' :
                    action.color === 'text-green-600' ? 'bg-green-100 group-hover:bg-green-200' :
                    action.color === 'text-purple-600' ? 'bg-purple-100 group-hover:bg-purple-200' :
                    action.color === 'text-orange-600' ? 'bg-orange-100 group-hover:bg-orange-200' :
                    'bg-indigo-100 group-hover:bg-indigo-200'
                  }`}>
                    <Icon className={`h-6 w-6 ${action.color}`} />
                  </div>
                  <span className="text-sm font-medium text-center leading-tight text-foreground">
                    {action.label}
                  </span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>
    );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <div className="h-4 bg-gray-200 rounded animate-pulse"></div>
              </CardHeader>
              <CardContent>
                <div className="h-8 bg-gray-200 rounded animate-pulse mb-2"></div>
                <div className="h-3 bg-gray-200 rounded animate-pulse w-2/3"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error || !dashboardData) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="p-8 text-center">
            <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">Unable to Load Dashboard</h3>
            <p className="text-muted-foreground mb-4">{error || 'Unknown error occurred'}</p>
            <button 
              onClick={fetchDashboardData}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Retry
            </button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Stats Cards - Exact match to design */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Total Revenue */}
        <Card className="border-0 shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-3">
              <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
              <span className="text-sm text-muted-foreground font-medium">Total Revenue</span>
            </div>
            <div className="space-y-1">
              <div className="text-2xl font-bold text-foreground">₵{(dashboardData.totalRevenue || 216000).toLocaleString()}</div>
              <div className="flex items-center space-x-1 text-sm text-green-600">
                <span className="text-xs">84%</span>
                <ArrowUp className="h-3 w-3" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Prescriptions */}
        <Card className="border-0 shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-3">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <span className="text-sm text-muted-foreground font-medium">Prescriptions</span>
            </div>
            <div className="space-y-1">
              <div className="text-2xl font-bold text-foreground">{(dashboardData.totalSales || 2221).toLocaleString()}</div>
              <div className="flex items-center space-x-1 text-sm text-green-600">
                <span className="text-xs">12%</span>
                <ArrowUp className="h-3 w-3" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Patients */}
        <Card className="border-0 shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-3">
              <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
              <span className="text-sm text-muted-foreground font-medium">Patients</span>
            </div>
            <div className="space-y-1">
              <div className="text-2xl font-bold text-foreground">{(dashboardData.totalPatients || 1423).toLocaleString()}</div>
              <div className="flex items-center space-x-1 text-sm text-green-600">
                <span className="text-xs">5%</span>
                <ArrowUp className="h-3 w-3" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Medicine Stock */}
        <Card className="border-0 shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center space-x-3 mb-3">
              <div className="w-3 h-3 bg-pink-500 rounded-full"></div>
              <span className="text-sm text-muted-foreground font-medium">Medicine Stock</span>
            </div>
            <div className="space-y-1">
              <div className="text-2xl font-bold text-foreground">{(dashboardData.totalMedicines || 892).toLocaleString()}</div>
              <div className="flex items-center space-x-1 text-sm text-red-600">
                <span className="text-xs">2%</span>
                <ArrowDown className="h-3 w-3" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid - 2/3 and 1/3 split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Revenue Chart */}
        <Card className="lg:col-span-2 border-0 shadow-sm">
          <CardContent className="p-6">
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-foreground mb-1">Monthly Revenue</h3>
                <div className="text-3xl font-bold text-foreground">₵ {(dashboardData.todayRevenue || 15000).toLocaleString()}</div>
              </div>
              
              {/* Bar Chart */}
              <div className="relative">
                <div className="flex items-end justify-between space-x-3 h-48">
                  {[
                    { month: 'Mar', value: 35, active: false },
                    { month: 'Apr', value: 55, active: false },
                    { month: 'May', value: 40, active: false },
                    { month: 'Jun', value: 100, active: true },
                    { month: 'Jul', value: 25, active: false },
                    { month: 'Aug', value: 45, active: false },
                    { month: 'Sep', value: 30, active: false },
                    { month: 'Oct', value: 20, active: false },
                    { month: 'Nov', value: 15, active: false },
                  ].map((item, index) => (
                    <div key={index} className="flex flex-col items-center flex-1">
                      <div 
                        className={`w-full rounded-t-lg mb-3 transition-all ${
                          item.active ? 'bg-primary' : 'bg-gray-200'
                        }`}
                        style={{ height: `${item.value}%` }}
                      />
                      <span className="text-xs text-muted-foreground font-medium">{item.month}</span>
                    </div>
                  ))}
                </div>
                
                {/* Tooltip for June */}
                <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-gray-900 text-white px-3 py-1 rounded text-sm font-medium">
                  ₵15,000
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Promotional Card */}
        <Card className="bg-gradient-to-br from-primary via-blue-600 to-blue-700 text-white border-0">
          <CardContent className="p-6">
            <div className="space-y-4">
              <div className="bg-white/20 rounded-full px-3 py-1 text-xs font-bold w-fit">
                NEW
              </div>
              <h3 className="text-xl font-bold leading-tight">
                We have added new prescription templates!
              </h3>
              <p className="text-sm opacity-90 leading-relaxed">
                New templates focused on helping you improve your workflow.
              </p>
              <Button className="bg-white text-primary hover:bg-gray-100 w-full font-semibold mt-4">
                Download Now
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Section - Activities and Recent Items */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Activities */}
        <Card className="border-0 shadow-sm">
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold text-foreground mb-6">Activities</h3>
            <div className="space-y-4">
              {/* Activity Item */}
              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center mt-1">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2 mb-1">
                    <span className="text-sm font-semibold text-green-600">● New Prescription</span>
                  </div>
                  <p className="text-sm text-foreground font-medium">
                    Francisco Gibbs <span className="text-muted-foreground font-normal">created prescription PQ-4491C</span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Just now</p>
                </div>
              </div>

              {/* Activity Item */}
              <div className="flex items-start space-x-4">
                <div className="w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center mt-1">
                  <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2 mb-1">
                    <span className="text-sm font-semibold text-yellow-600">Prescription Reminder</span>
                  </div>
                  <p className="text-sm text-foreground">
                    <span className="text-muted-foreground">was sent to</span> Chester Corp
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Friday 12:30PM</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Recent Prescriptions */}
        <Card className="border-0 shadow-sm">
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold text-foreground mb-6">Recent Prescriptions</h3>
            <div className="space-y-4">
              {/* Table Header */}
              <div className="grid grid-cols-5 gap-4 text-xs text-muted-foreground font-semibold">
                <span>No.</span>
                <span>Date Created</span>
                <span>Patient</span>
                <span>Amount</span>
                <span>Status</span>
              </div>

              {/* Table Rows */}
              <div className="space-y-4">
                <div className="grid grid-cols-5 gap-4 text-sm items-center">
                  <span className="font-semibold text-foreground">PQ-4491C</span>
                  <span className="text-muted-foreground">3 Jul, 2020</span>
                  <span className="text-foreground">Daniel Padilla</span>
                  <span className="font-semibold text-foreground">₵ 2,450</span>
                  <div className="bg-green-100 text-green-700 px-2 py-1 rounded text-xs font-bold w-fit">
                    PAID
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-4 text-sm items-center">
                  <span className="font-semibold text-foreground">IN-9911J</span>
                  <span className="text-muted-foreground">21 May, 2021</span>
                  <span className="text-foreground">Christina Jacobs</span>
                  <span className="font-semibold text-foreground">₵ 14,810</span>
                  <div className="bg-red-100 text-red-700 px-2 py-1 rounded text-xs font-bold w-fit">
                    OVERDUE
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-4 text-sm items-center">
                  <span className="font-semibold text-foreground">UV-2318A</span>
                  <span className="text-muted-foreground">14 Apr, 2020</span>
                  <span className="text-foreground">Elizabeth Bailey</span>
                  <span className="font-semibold text-foreground">₵ 450</span>
                  <div className="bg-green-100 text-green-700 px-2 py-1 rounded text-xs font-bold w-fit">
                    PAID
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Role-Based Quick Actions */}
      {renderQuickActions()}
    </div>
  );
}