import { Link } from "wouter";
import { Building2, Users, Banknote, CalendarCheck, KanbanSquare, ArrowRight, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const features = [
  { icon: Users, title: "Employee Management", desc: "Centralized directory across all branches with status tracking" },
  { icon: Building2, title: "Departments & Branches", desc: "Manage org structure from HQ to every regional office" },
  { icon: Banknote, title: "Payroll Processing", desc: "Run, approve, and track payroll with one-click actions" },
  { icon: CalendarCheck, title: "Attendance Tracking", desc: "Daily check-in logs with status reporting and summaries" },
  { icon: KanbanSquare, title: "Operational Workflows", desc: "Onboarding, compliance, approvals — all in one pipeline" },
  { icon: Shield, title: "Role-Based Access", desc: "Admins, managers, and employees each see exactly what they need" },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b bg-card px-8 h-16 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 font-bold text-lg text-foreground tracking-tight">
          <div className="w-6 h-6 bg-primary rounded-sm" />
          NexusERP
        </div>
        <div className="flex items-center gap-3">
          <Link href="/sign-in">
            <Button variant="ghost" size="sm" data-testid="link-sign-in">Sign in</Button>
          </Link>
          <Link href="/sign-up">
            <Button size="sm" data-testid="link-sign-up">
              Get started
              <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-8 py-20 text-center">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-sm font-medium text-primary bg-primary/10 rounded-full px-4 py-1.5 mb-8">
            <Shield className="w-3.5 h-3.5" />
            Enterprise-grade access control
          </div>
          <h1 className="text-5xl font-bold text-foreground tracking-tight leading-tight mb-6">
            Total visibility.<br />Zero friction.
          </h1>
          <p className="text-lg text-muted-foreground mb-10 max-w-lg mx-auto">
            NexusERP gives HR managers, department heads, and executives one command center for their entire organization.
          </p>
          <div className="flex items-center justify-center gap-4">
            <Link href="/sign-up">
              <Button size="lg" className="px-8" data-testid="button-get-started">
                Start for free
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
            <Link href="/sign-in">
              <Button variant="outline" size="lg" className="px-8" data-testid="button-sign-in">
                Sign in
              </Button>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-20 max-w-4xl w-full">
          {features.map((f) => (
            <div key={f.title} className="bg-card border rounded-lg p-5 text-left">
              <div className="w-9 h-9 rounded-md bg-primary/10 flex items-center justify-center mb-3">
                <f.icon className="w-4 h-4 text-primary" />
              </div>
              <h3 className="font-semibold text-sm text-foreground mb-1">{f.title}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </main>

      <footer className="border-t px-8 h-12 flex items-center justify-center shrink-0">
        <p className="text-xs text-muted-foreground">NexusERP Enterprise Management Platform</p>
      </footer>
    </div>
  );
}
