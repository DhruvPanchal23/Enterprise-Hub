import { useState } from "react";
import {
  useListPayroll,
  useListEmployees,
  useCreatePayroll,
  useSubmitPayroll,
  useApprovePayroll,
  useRejectPayroll,
  useMarkPayrollPaid,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useRole } from "@/hooks/use-role";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CheckCircle2,
  XCircle,
  SendHorizonal,
  Banknote,
  Plus,
  AlertTriangle,
  Clock,
  CircleDot,
} from "lucide-react";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => CURRENT_YEAR - 2 + i);

type PayrollStatus = "pending" | "submitted" | "approved" | "rejected" | "paid";

const STATUS_CONFIG: Record<PayrollStatus, { label: string; color: string; icon: React.ReactNode }> = {
  pending: {
    label: "Draft",
    color: "bg-slate-100 text-slate-700 border-slate-200",
    icon: <CircleDot className="w-3 h-3" />,
  },
  submitted: {
    label: "Pending Approval",
    color: "bg-amber-50 text-amber-700 border-amber-200",
    icon: <Clock className="w-3 h-3" />,
  },
  approved: {
    label: "Approved",
    color: "bg-blue-50 text-blue-700 border-blue-200",
    icon: <CheckCircle2 className="w-3 h-3" />,
  },
  rejected: {
    label: "Rejected",
    color: "bg-red-50 text-red-700 border-red-200",
    icon: <XCircle className="w-3 h-3" />,
  },
  paid: {
    label: "Paid",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: <Banknote className="w-3 h-3" />,
  },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status as PayrollStatus] ?? {
    label: status,
    color: "bg-slate-100 text-slate-700 border-slate-200",
    icon: null,
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-medium ${cfg.color}`}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

function fmt(n?: number | null) {
  if (n == null) return "—";
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function Payroll() {
  const { role } = useRole();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [monthFilter, setMonthFilter] = useState<string>("all");
  const [yearFilter, setYearFilter] = useState<string>(String(CURRENT_YEAR));

  const [rejectTarget, setRejectTarget] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const params: Record<string, unknown> = {};
  if (statusFilter !== "all") params.status = statusFilter;
  if (monthFilter !== "all") params.month = parseInt(monthFilter);
  if (yearFilter !== "all") params.year = parseInt(yearFilter);

  const { data: records, isLoading } = useListPayroll(params as Parameters<typeof useListPayroll>[0]);
  const { data: employees } = useListEmployees({});

  const submitMutation = useSubmitPayroll({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/payroll"] }) },
  });
  const approveMutation = useApprovePayroll({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/payroll"] }) },
  });
  const rejectMutation = useRejectPayroll({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/payroll"] });
        setRejectTarget(null);
        setRejectReason("");
      },
    },
  });
  const payMutation = useMarkPayrollPaid({
    mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/payroll"] }) },
  });

  // Summary counts
  const submittedCount = records?.filter(r => r.status === "submitted").length ?? 0;
  const approvedCount = records?.filter(r => r.status === "approved").length ?? 0;
  const totalNetPay = records?.filter(r => r.status !== "rejected")
    .reduce((sum, r) => sum + (r.netPay ?? 0), 0) ?? 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Payroll Management</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Review, approve, and track employee payroll runs
          </p>
        </div>
        {(role === "admin" || role === "manager") && (
          <Button onClick={() => setCreateOpen(true)} size="sm" className="gap-1.5">
            <Plus className="w-4 h-4" /> New Payroll Record
          </Button>
        )}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SummaryCard
          label="Awaiting Approval"
          value={submittedCount}
          sub="records submitted"
          color="text-amber-600"
          bg="bg-amber-50"
          icon={<Clock className="w-4 h-4 text-amber-600" />}
        />
        <SummaryCard
          label="Approved & Ready"
          value={approvedCount}
          sub="ready to pay"
          color="text-blue-600"
          bg="bg-blue-50"
          icon={<CheckCircle2 className="w-4 h-4 text-blue-600" />}
        />
        <SummaryCard
          label="Total Net Pay"
          value={fmt(totalNetPay)}
          sub="across visible records"
          color="text-emerald-700"
          bg="bg-emerald-50"
          icon={<Banknote className="w-4 h-4 text-emerald-600" />}
        />
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <Label className="text-xs text-muted-foreground whitespace-nowrap">Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-40 h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="pending">Draft</SelectItem>
                  <SelectItem value="submitted">Pending Approval</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Label className="text-xs text-muted-foreground">Month</Label>
              <Select value={monthFilter} onValueChange={setMonthFilter}>
                <SelectTrigger className="w-36 h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All months</SelectItem>
                  {MONTHS.map((m, i) => (
                    <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Label className="text-xs text-muted-foreground">Year</Label>
              <Select value={yearFilter} onValueChange={setYearFilter}>
                <SelectTrigger className="w-28 h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All years</SelectItem>
                  {YEARS.map(y => (
                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Payroll Records
            {records && (
              <span className="ml-2 text-sm font-normal text-muted-foreground">({records.length})</span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : !records?.length ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              No payroll records found for the selected filters.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Period</TableHead>
                  <TableHead className="text-right">Base Salary</TableHead>
                  <TableHead className="text-right">Bonus</TableHead>
                  <TableHead className="text-right">Deductions</TableHead>
                  <TableHead className="text-right">Net Pay</TableHead>
                  <TableHead>Status</TableHead>
                  {(role === "admin" || role === "manager") && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map(record => (
                  <TableRow key={record.id}>
                    <TableCell>
                      <div className="font-medium text-sm">{record.employeeName ?? `#${record.employeeId}`}</div>
                      {record.departmentName && (
                        <div className="text-xs text-muted-foreground">{record.departmentName}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      {MONTHS[record.month - 1]} {record.year}
                    </TableCell>
                    <TableCell className="text-right text-sm tabular-nums">{fmt(record.baseSalary)}</TableCell>
                    <TableCell className="text-right text-sm tabular-nums text-emerald-700">{fmt(record.bonus)}</TableCell>
                    <TableCell className="text-right text-sm tabular-nums text-red-600">{fmt(record.deductions)}</TableCell>
                    <TableCell className="text-right text-sm tabular-nums font-semibold">{fmt(record.netPay)}</TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <StatusBadge status={record.status} />
                        {record.status === "rejected" && record.rejectionReason && (
                          <p className="text-xs text-red-600 max-w-[160px] truncate" title={record.rejectionReason}>
                            {record.rejectionReason}
                          </p>
                        )}
                        {record.status === "paid" && record.paidAt && (
                          <p className="text-xs text-muted-foreground">
                            {new Date(record.paidAt).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    {(role === "admin" || role === "manager") && (
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Manager/Admin: submit draft or resubmit rejected */}
                          {(record.status === "pending" || record.status === "rejected") && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs gap-1"
                              disabled={submitMutation.isPending}
                              onClick={() => submitMutation.mutate({ id: record.id })}
                            >
                              <SendHorizonal className="w-3 h-3" />
                              Submit
                            </Button>
                          )}
                          {/* Admin only: approve / reject submitted */}
                          {role === "admin" && record.status === "submitted" && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs gap-1 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                                disabled={approveMutation.isPending}
                                onClick={() => approveMutation.mutate({ id: record.id })}
                              >
                                <CheckCircle2 className="w-3 h-3" /> Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs gap-1 border-red-300 text-red-600 hover:bg-red-50"
                                onClick={() => { setRejectTarget(record.id); setRejectReason(""); }}
                              >
                                <XCircle className="w-3 h-3" /> Reject
                              </Button>
                            </>
                          )}
                          {/* Admin only: mark as paid */}
                          {role === "admin" && record.status === "approved" && (
                            <Button
                              size="sm"
                              className="h-7 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700"
                              disabled={payMutation.isPending}
                              onClick={() => payMutation.mutate({ id: record.id })}
                            >
                              <Banknote className="w-3 h-3" /> Mark Paid
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Reject Dialog */}
      <Dialog open={rejectTarget !== null} onOpenChange={open => { if (!open) { setRejectTarget(null); setRejectReason(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="w-4 h-4" />
              Reject Payroll Record
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Please provide a reason so the manager can address the issue and resubmit.
          </p>
          <div className="space-y-2 mt-1">
            <Label htmlFor="reject-reason">Rejection reason <span className="text-red-500">*</span></Label>
            <Textarea
              id="reject-reason"
              rows={3}
              placeholder="e.g. Bonus amount exceeds approved budget ceiling..."
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRejectTarget(null); setRejectReason(""); }}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={!rejectReason.trim() || rejectMutation.isPending}
              onClick={() => {
                if (rejectTarget !== null) {
                  rejectMutation.mutate({ id: rejectTarget, data: { reason: rejectReason.trim() } });
                }
              }}
            >
              Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Dialog */}
      {createOpen && (
        <CreatePayrollDialog
          employees={employees ?? []}
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            queryClient.invalidateQueries({ queryKey: ["/api/payroll"] });
            setCreateOpen(false);
          }}
        />
      )}
    </div>
  );
}

function SummaryCard({ label, value, sub, color, bg, icon }: {
  label: string;
  value: string | number;
  sub: string;
  color: string;
  bg: string;
  icon: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="pt-4 pb-4">
        <div className="flex items-start gap-3">
          <div className={`w-8 h-8 rounded-md ${bg} flex items-center justify-center shrink-0`}>
            {icon}
          </div>
          <div>
            <div className={`text-2xl font-bold ${color}`}>{value}</div>
            <div className="text-sm font-medium text-foreground">{label}</div>
            <div className="text-xs text-muted-foreground">{sub}</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function CreatePayrollDialog({
  employees,
  onClose,
  onCreated,
}: {
  employees: { id: number; firstName: string; lastName: string }[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [employeeId, setEmployeeId] = useState("");
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [year, setYear] = useState(String(CURRENT_YEAR));
  const [baseSalary, setBaseSalary] = useState("");
  const [bonus, setBonus] = useState("0");
  const [deductions, setDeductions] = useState("0");

  const createMutation = useCreatePayroll({
    mutation: { onSuccess: onCreated },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId || !baseSalary) return;
    createMutation.mutate({
      data: {
        employeeId: parseInt(employeeId),
        month: parseInt(month),
        year: parseInt(year),
        baseSalary: parseFloat(baseSalary),
        bonus: parseFloat(bonus) || 0,
        deductions: parseFloat(deductions) || 0,
      },
    });
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New Payroll Record</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Employee <span className="text-red-500">*</span></Label>
            <Select value={employeeId} onValueChange={setEmployeeId}>
              <SelectTrigger>
                <SelectValue placeholder="Select employee…" />
              </SelectTrigger>
              <SelectContent>
                {employees.map(e => (
                  <SelectItem key={e.id} value={String(e.id)}>
                    {e.firstName} {e.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Month <span className="text-red-500">*</span></Label>
              <Select value={month} onValueChange={setMonth}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MONTHS.map((m, i) => (
                    <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Year <span className="text-red-500">*</span></Label>
              <Select value={year} onValueChange={setYear}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {YEARS.map(y => (
                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Base Salary ($) <span className="text-red-500">*</span></Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              placeholder="e.g. 5000"
              value={baseSalary}
              onChange={e => setBaseSalary(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Bonus ($)</Label>
              <Input type="number" step="0.01" min="0" value={bonus} onChange={e => setBonus(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Deductions ($)</Label>
              <Input type="number" step="0.01" min="0" value={deductions} onChange={e => setDeductions(e.target.value)} />
            </div>
          </div>
          {baseSalary && (
            <div className="text-sm text-muted-foreground bg-muted rounded-md px-3 py-2">
              Net Pay: <span className="font-semibold text-foreground">
                {fmt((parseFloat(baseSalary) || 0) + (parseFloat(bonus) || 0) - (parseFloat(deductions) || 0))}
              </span>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!employeeId || !baseSalary || createMutation.isPending}>
              Create Record
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
