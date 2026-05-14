import {
  useGetDashboardSummary,
  useGetRecentActivity,
  useGetAttendanceToday,
  useListEmployees,
  useListWorkflows,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Users,
  Building2,
  Banknote,
  Activity,
  UserPlus,
  CalendarCheck,
  ClipboardList,
  CheckCircle2,
  AlertCircle,
  Clock,
} from "lucide-react";
import { Link } from "wouter";

export default function Dashboard() {
  const { data: summary, isLoading: loadingSummary } = useGetDashboardSummary();
  const { data: attendance, isLoading: loadingAttendance } = useGetAttendanceToday();
  const { data: activity, isLoading: loadingActivity } = useGetRecentActivity();
  const { data: allEmployees, isLoading: loadingEmployees } = useListEmployees({});
  const { data: pendingWorkflows, isLoading: loadingWorkflows } = useListWorkflows({ status: "pending" });

  const recentHires = allEmployees
    ? [...allEmployees]
        .filter((e) => e.hireDate)
        .sort((a, b) => new Date(b.hireDate!).getTime() - new Date(a.hireDate!).getTime())
        .slice(0, 4)
    : [];

  const attendanceTotal = attendance
    ? (attendance.present + attendance.absent + attendance.late + attendance.onLeave + attendance.halfDay)
    : 0;
  const attendanceRate = attendanceTotal > 0
    ? Math.round(((attendance?.present ?? 0) + (attendance?.late ?? 0)) / attendanceTotal * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Employees" value={summary?.totalEmployees} icon={Users} loading={loadingSummary} />
        <StatCard title="Active Workflows" value={summary?.pendingWorkflows} icon={Activity} loading={loadingSummary} />
        <StatCard title="Departments" value={summary?.totalDepartments} icon={Building2} loading={loadingSummary} />
        <StatCard
          title="Total Payroll"
          value={summary?.totalPayrollThisMonth ? `$${summary.totalPayrollThisMonth.toLocaleString()}` : undefined}
          icon={Banknote}
          loading={loadingSummary}
        />
      </div>

      {/* Attendance Overview + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="col-span-2">
          <CardHeader>
            <CardTitle>Attendance Overview</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingAttendance ? (
              <Skeleton className="h-[120px] w-full" />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <AttendanceTile label="Present" value={attendance?.present ?? 0} color="text-green-600" bg="bg-green-50" />
                <AttendanceTile label="Absent" value={attendance?.absent ?? 0} color="text-red-600" bg="bg-red-50" />
                <AttendanceTile label="Late" value={attendance?.late ?? 0} color="text-yellow-600" bg="bg-yellow-50" />
                <AttendanceTile label="On Leave" value={attendance?.onLeave ?? 0} color="text-blue-600" bg="bg-blue-50" />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingActivity ? (
              <Skeleton className="h-[120px] w-full" />
            ) : (
              <div className="space-y-3">
                {activity?.slice(0, 5).map((item) => (
                  <div key={item.id} className="flex gap-3 text-sm">
                    <div className="w-2 h-2 mt-1.5 rounded-full bg-primary shrink-0" />
                    <div>
                      <p className="font-medium leading-tight">{item.description}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
                {!activity?.length && (
                  <p className="text-sm text-muted-foreground">No recent activity.</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* At a Glance */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            At a Glance
            <span className="text-xs font-normal text-muted-foreground">— today's snapshot</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x">

            {/* Recent Hires */}
            <div className="pb-5 md:pb-0 md:pr-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 rounded-md bg-violet-50 flex items-center justify-center">
                  <UserPlus className="w-3.5 h-3.5 text-violet-600" />
                </div>
                <span className="text-sm font-semibold text-foreground">Recent Hires</span>
              </div>
              {loadingEmployees ? (
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <Skeleton className="w-8 h-8 rounded-full" />
                      <div className="space-y-1.5 flex-1">
                        <Skeleton className="h-3.5 w-28" />
                        <Skeleton className="h-3 w-20" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : recentHires.length ? (
                <ul className="space-y-3">
                  {recentHires.map((emp) => (
                    <li key={emp.id}>
                      <Link href={`/employees/${emp.id}`}>
                        <div className="flex items-center gap-3 group cursor-pointer">
                          <div className="w-8 h-8 rounded-full bg-violet-100 flex items-center justify-center shrink-0 text-xs font-semibold text-violet-700">
                            {emp.firstName[0]}{emp.lastName[0]}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate">
                              {emp.firstName} {emp.lastName}
                            </p>
                            <p className="text-xs text-muted-foreground truncate">{emp.jobTitle}</p>
                          </div>
                          <div className="ml-auto text-xs text-muted-foreground shrink-0">
                            {emp.hireDate ? new Date(emp.hireDate).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""}
                          </div>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No employees yet.</p>
              )}
            </div>

            {/* Today's Attendance */}
            <div className="py-5 md:py-0 md:px-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 rounded-md bg-emerald-50 flex items-center justify-center">
                  <CalendarCheck className="w-3.5 h-3.5 text-emerald-600" />
                </div>
                <span className="text-sm font-semibold text-foreground">Today's Attendance</span>
              </div>
              {loadingAttendance ? (
                <Skeleton className="h-24 w-full" />
              ) : (
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between items-baseline mb-1.5">
                      <span className="text-3xl font-bold text-foreground">{attendanceRate}%</span>
                      <span className="text-xs text-muted-foreground">
                        {(attendance?.present ?? 0) + (attendance?.late ?? 0)} of {attendanceTotal} present
                      </span>
                    </div>
                    <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all"
                        style={{ width: `${attendanceRate}%` }}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <MiniStat icon={CheckCircle2} label="On time" value={attendance?.present ?? 0} color="text-emerald-600" />
                    <MiniStat icon={Clock} label="Late" value={attendance?.late ?? 0} color="text-yellow-600" />
                    <MiniStat icon={AlertCircle} label="Absent" value={attendance?.absent ?? 0} color="text-red-500" />
                    <MiniStat icon={CalendarCheck} label="On leave" value={attendance?.onLeave ?? 0} color="text-blue-500" />
                  </div>
                </div>
              )}
            </div>

            {/* Pending Approvals */}
            <div className="pt-5 md:pt-0 md:pl-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 rounded-md bg-amber-50 flex items-center justify-center">
                  <ClipboardList className="w-3.5 h-3.5 text-amber-600" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">Pending Approvals</span>
                  {!loadingWorkflows && (pendingWorkflows?.length ?? 0) > 0 && (
                    <span className="inline-flex items-center justify-center w-5 h-5 text-xs font-bold rounded-full bg-amber-100 text-amber-700">
                      {pendingWorkflows!.length}
                    </span>
                  )}
                </div>
              </div>
              {loadingWorkflows ? (
                <div className="space-y-2.5">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full rounded-md" />
                  ))}
                </div>
              ) : pendingWorkflows?.length ? (
                <ul className="space-y-2">
                  {pendingWorkflows.slice(0, 4).map((wf) => (
                    <li key={wf.id}>
                      <Link href="/workflows">
                        <div className="flex items-start gap-2.5 p-2.5 rounded-md hover:bg-muted transition-colors cursor-pointer group">
                          <div className={`mt-0.5 w-2 h-2 rounded-full shrink-0 ${
                            wf.priority === "high" ? "bg-red-500" :
                            wf.priority === "medium" ? "bg-amber-500" : "bg-slate-400"
                          }`} />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate leading-tight">
                              {wf.title}
                            </p>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <Badge variant="outline" className="text-xs px-1.5 py-0 h-4 capitalize">
                                {wf.type?.replace(/_/g, " ")}
                              </Badge>
                              {wf.priority === "high" && (
                                <span className="text-xs text-red-600 font-medium">High priority</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </Link>
                    </li>
                  ))}
                  {pendingWorkflows.length > 4 && (
                    <Link href="/workflows">
                      <p className="text-xs text-primary hover:underline cursor-pointer px-2.5">
                        +{pendingWorkflows.length - 4} more workflows
                      </p>
                    </Link>
                  )}
                </ul>
              ) : (
                <div className="flex flex-col items-center justify-center py-4 text-center">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mb-2" />
                  <p className="text-sm font-medium text-foreground">All clear!</p>
                  <p className="text-xs text-muted-foreground">No pending approvals.</p>
                </div>
              )}
            </div>

          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, loading }: {
  title: string;
  value?: string | number;
  icon: React.ComponentType<{ className?: string }>;
  loading: boolean;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        {loading ? <Skeleton className="h-8 w-20" /> : (
          <div className="text-2xl font-bold">{value ?? 0}</div>
        )}
      </CardContent>
    </Card>
  );
}

function AttendanceTile({ label, value, color, bg }: {
  label: string;
  value: number;
  color: string;
  bg: string;
}) {
  return (
    <div className={`${bg} p-4 rounded-md`}>
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className={`text-2xl font-bold ${color}`}>{value}</div>
    </div>
  );
}

function MiniStat({ icon: Icon, label, value, color }: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <Icon className={`w-3.5 h-3.5 shrink-0 ${color}`} />
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="ml-auto text-xs font-semibold text-foreground">{value}</span>
    </div>
  );
}
