import { 
  useGetDashboardSummary,
  useGetDepartmentHeadcount,
  useGetRecentActivity,
  useGetAttendanceToday,
  useGetPayrollByDepartment
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Building2, MapPin, CheckCircle, Activity, Banknote } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Dashboard() {
  const { data: summary, isLoading: loadingSummary } = useGetDashboardSummary();
  const { data: attendance, isLoading: loadingAttendance } = useGetAttendanceToday();
  const { data: activity, isLoading: loadingActivity } = useGetRecentActivity();

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Employees" value={summary?.totalEmployees} icon={Users} loading={loadingSummary} />
        <StatCard title="Active Workflows" value={summary?.pendingWorkflows} icon={Activity} loading={loadingSummary} />
        <StatCard title="Departments" value={summary?.totalDepartments} icon={Building2} loading={loadingSummary} />
        <StatCard title="Total Payroll" value={summary?.totalPayrollThisMonth ? `$${summary.totalPayrollThisMonth.toLocaleString()}` : undefined} icon={Banknote} loading={loadingSummary} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="col-span-2">
          <CardHeader>
            <CardTitle>Attendance Overview</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingAttendance ? <Skeleton className="h-[200px] w-full" /> : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-muted p-4 rounded-md">
                  <div className="text-sm text-muted-foreground">Present</div>
                  <div className="text-2xl font-bold text-green-600">{attendance?.present || 0}</div>
                </div>
                <div className="bg-muted p-4 rounded-md">
                  <div className="text-sm text-muted-foreground">Absent</div>
                  <div className="text-2xl font-bold text-red-600">{attendance?.absent || 0}</div>
                </div>
                <div className="bg-muted p-4 rounded-md">
                  <div className="text-sm text-muted-foreground">Late</div>
                  <div className="text-2xl font-bold text-yellow-600">{attendance?.late || 0}</div>
                </div>
                <div className="bg-muted p-4 rounded-md">
                  <div className="text-sm text-muted-foreground">On Leave</div>
                  <div className="text-2xl font-bold text-blue-600">{attendance?.onLeave || 0}</div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingActivity ? <Skeleton className="h-[200px] w-full" /> : (
              <div className="space-y-4">
                {activity?.slice(0, 5).map(item => (
                  <div key={item.id} className="flex gap-3 text-sm">
                    <div className="w-2 h-2 mt-1.5 rounded-full bg-primary shrink-0" />
                    <div>
                      <p className="font-medium">{item.description}</p>
                      <p className="text-xs text-muted-foreground">{new Date(item.createdAt).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
                {!activity?.length && <p className="text-sm text-muted-foreground">No recent activity.</p>}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, loading }: any) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        {loading ? <Skeleton className="h-8 w-20" /> : <div className="text-2xl font-bold">{value || 0}</div>}
      </CardContent>
    </Card>
  );
}
