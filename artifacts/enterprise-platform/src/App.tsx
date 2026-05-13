import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { SidebarProvider } from "@/components/ui/sidebar";
import Layout from "./components/layout";

// Pages
import Dashboard from "./pages/dashboard";
import Employees from "./pages/employees";
import EmployeeDetail from "./pages/employees/employee-detail";
import Departments from "./pages/departments";
import Branches from "./pages/branches";
import Payroll from "./pages/payroll";
import Attendance from "./pages/attendance";
import Workflows from "./pages/workflows";

const queryClient = new QueryClient();

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/employees" component={Employees} />
        <Route path="/employees/:id" component={EmployeeDetail} />
        <Route path="/departments" component={Departments} />
        <Route path="/branches" component={Branches} />
        <Route path="/payroll" component={Payroll} />
        <Route path="/attendance" component={Attendance} />
        <Route path="/workflows" component={Workflows} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <SidebarProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
        </SidebarProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
