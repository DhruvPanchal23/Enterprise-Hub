import { Link, useLocation } from "wouter";
import { useClerk, useUser } from "@clerk/react";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard,
  Users,
  Building2,
  MapPin,
  Banknote,
  CalendarCheck,
  KanbanSquare,
  LogOut,
  Shield,
  UserCircle,
  ChevronDown,
  Settings,
} from "lucide-react";
import { useRole } from "@/hooks/use-role";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const allNavItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, roles: ["admin", "manager", "employee"] },
  { href: "/employees", label: "Employees", icon: Users, roles: ["admin", "manager"] },
  { href: "/departments", label: "Departments", icon: Building2, roles: ["admin", "manager"] },
  { href: "/branches", label: "Branches", icon: MapPin, roles: ["admin"] },
  { href: "/payroll", label: "Payroll", icon: Banknote, roles: ["admin", "manager", "employee"] },
  { href: "/attendance", label: "Attendance", icon: CalendarCheck, roles: ["admin", "manager", "employee"] },
  { href: "/workflows", label: "Workflows", icon: KanbanSquare, roles: ["admin", "manager"] },
  { href: "/settings", label: "Settings", icon: Settings, roles: ["admin"] },
];

const roleColors: Record<string, string> = {
  admin: "bg-red-100 text-red-700 border-red-200",
  manager: "bg-blue-100 text-blue-700 border-blue-200",
  employee: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { signOut } = useClerk();
  const { user } = useUser();
  const { role, isLoading: roleLoading } = useRole();

  const navItems = allNavItems.filter(
    (item) => !role || item.roles.includes(role)
  );

  const handleSignOut = () => {
    signOut({ redirectUrl: basePath || "/" });
  };

  return (
    <div className="flex min-h-screen w-full bg-background">
      <Sidebar>
        <SidebarHeader className="h-16 flex items-center border-b border-sidebar-border px-4">
          <div className="font-bold text-lg text-sidebar-foreground tracking-tight w-full flex items-center gap-2">
            <div className="w-6 h-6 bg-primary rounded-sm shrink-0" />
            <span>NexusERP</span>
          </div>
        </SidebarHeader>
        <SidebarContent className="p-3">
          <SidebarMenu>
            {navItems.map((item) => (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={location === item.href || (location.startsWith(item.href) && item.href !== "/")}
                >
                  <Link href={item.href} className="flex items-center gap-3" data-testid={`nav-${item.label.toLowerCase()}`}>
                    <item.icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarContent>
        <SidebarFooter className="border-t border-sidebar-border p-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-sidebar-accent text-sidebar-foreground transition-colors text-left"
                data-testid="button-user-menu"
              >
                <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                  {user?.imageUrl ? (
                    <img src={user.imageUrl} alt="Avatar" className="w-8 h-8 rounded-full object-cover" />
                  ) : (
                    <UserCircle className="w-5 h-5 text-primary" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{user?.fullName || user?.primaryEmailAddress?.emailAddress || "User"}</div>
                  {role && (
                    <div className={`text-xs font-medium capitalize px-1.5 py-0.5 rounded border w-fit mt-0.5 ${roleColors[role] ?? ""}`}>
                      {role}
                    </div>
                  )}
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-sidebar-foreground/50 shrink-0" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col gap-0.5">
                  <p className="text-sm font-medium">{user?.fullName || "User"}</p>
                  <p className="text-xs text-muted-foreground truncate">{user?.primaryEmailAddress?.emailAddress}</p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleSignOut} className="text-red-600 focus:text-red-600 cursor-pointer" data-testid="button-sign-out">
                <LogOut className="w-4 h-4 mr-2" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarFooter>
      </Sidebar>

      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-16 border-b bg-card flex items-center px-6 shrink-0 gap-3">
          <h1 className="font-semibold text-lg text-foreground flex-1">
            {navItems.find((i) => location === i.href || (location.startsWith(i.href) && i.href !== "/"))?.label || "NexusERP"}
          </h1>
          {role === "admin" && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Shield className="w-3.5 h-3.5 text-red-500" />
              Admin
            </div>
          )}
        </header>
        <div className="flex-1 overflow-auto p-6">{children}</div>
      </main>
    </div>
  );
}
