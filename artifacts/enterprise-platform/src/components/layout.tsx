import { Link, useLocation } from "wouter";
import { 
  Sidebar, 
  SidebarContent, 
  SidebarHeader, 
  SidebarMenu, 
  SidebarMenuItem, 
  SidebarMenuButton,
  useSidebar
} from "@/components/ui/sidebar";
import { 
  LayoutDashboard, 
  Users, 
  Building2, 
  MapPin, 
  Banknote, 
  CalendarCheck, 
  KanbanSquare
} from "lucide-react";

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/employees", label: "Employees", icon: Users },
    { href: "/departments", label: "Departments", icon: Building2 },
    { href: "/branches", label: "Branches", icon: MapPin },
    { href: "/payroll", label: "Payroll", icon: Banknote },
    { href: "/attendance", label: "Attendance", icon: CalendarCheck },
    { href: "/workflows", label: "Workflows", icon: KanbanSquare },
  ];

  return (
    <div className="flex min-h-screen w-full bg-background">
      <Sidebar>
        <SidebarHeader className="h-16 flex items-center justify-center border-b border-sidebar-border px-4">
          <div className="font-bold text-lg text-sidebar-foreground tracking-tight w-full flex items-center gap-2">
            <div className="w-6 h-6 bg-primary rounded-sm shrink-0" />
            <span>NexusHR</span>
          </div>
        </SidebarHeader>
        <SidebarContent className="p-4">
          <SidebarMenu>
            {navItems.map((item) => (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton asChild isActive={location === item.href || (location.startsWith(item.href) && item.href !== "/")}>
                  <Link href={item.href} className="flex items-center gap-3">
                    <item.icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarContent>
      </Sidebar>
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-16 border-b bg-card flex items-center px-6 shrink-0">
          <h1 className="font-semibold text-lg text-foreground">
            {navItems.find(i => location === i.href || (location.startsWith(i.href) && i.href !== "/"))?.label || "NexusHR"}
          </h1>
        </header>
        <div className="flex-1 overflow-auto p-6">
          {children}
        </div>
      </main>
    </div>
  );
}
