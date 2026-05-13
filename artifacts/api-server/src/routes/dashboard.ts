import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, employeesTable, departmentsTable, branchesTable, payrollTable, workflowsTable, attendanceTable, activityTable } from "@workspace/db";
import {
  GetDashboardSummaryResponse,
  GetDepartmentHeadcountResponse,
  GetPayrollByDepartmentResponse,
  GetAttendanceTodayResponse,
  GetRecentActivityResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const today = new Date().toISOString().split("T")[0];
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  const [totalEmployeesRow] = await db.select({ count: sql<number>`count(*)::int` }).from(employeesTable);
  const [activeEmployeesRow] = await db.select({ count: sql<number>`count(*)::int` }).from(employeesTable).where(eq(employeesTable.status, "active"));
  const [totalDepartmentsRow] = await db.select({ count: sql<number>`count(*)::int` }).from(departmentsTable);
  const [totalBranchesRow] = await db.select({ count: sql<number>`count(*)::int` }).from(branchesTable);
  const [pendingWorkflowsRow] = await db.select({ count: sql<number>`count(*)::int` }).from(workflowsTable).where(sql`status IN ('pending', 'in_progress')`);

  const payrollRows = await db
    .select({ base: payrollTable.baseSalary, bonus: payrollTable.bonus, deductions: payrollTable.deductions })
    .from(payrollTable)
    .where(sql`month = ${currentMonth} AND year = ${currentYear}`);
  const totalPayrollThisMonth = payrollRows.reduce((sum, r) => {
    return sum + parseFloat(String(r.base)) + parseFloat(String(r.bonus)) - parseFloat(String(r.deductions));
  }, 0);

  const [presentRow] = await db.select({ count: sql<number>`count(*)::int` }).from(attendanceTable).where(sql`date = ${today} AND status = 'present'`);
  const [onLeaveRow] = await db.select({ count: sql<number>`count(*)::int` }).from(attendanceTable).where(sql`date = ${today} AND status = 'on_leave'`);

  res.json(GetDashboardSummaryResponse.parse({
    totalEmployees: totalEmployeesRow?.count ?? 0,
    activeEmployees: activeEmployeesRow?.count ?? 0,
    totalDepartments: totalDepartmentsRow?.count ?? 0,
    totalBranches: totalBranchesRow?.count ?? 0,
    totalPayrollThisMonth,
    pendingWorkflows: pendingWorkflowsRow?.count ?? 0,
    presentToday: presentRow?.count ?? 0,
    onLeaveToday: onLeaveRow?.count ?? 0,
  }));
});

router.get("/dashboard/department-headcount", async (_req, res): Promise<void> => {
  const headcounts = await db
    .select({
      departmentId: employeesTable.departmentId,
      count: sql<number>`count(*)::int`,
    })
    .from(employeesTable)
    .where(eq(employeesTable.status, "active"))
    .groupBy(employeesTable.departmentId);

  const deptIds = headcounts.map(h => h.departmentId).filter(Boolean) as number[];
  const depts = deptIds.length > 0
    ? await db.select().from(departmentsTable).where(sql`id = ANY(ARRAY[${sql.join(deptIds.map(d => sql`${d}`), sql`, `)}]::int[])`)
    : [];
  const deptMap = Object.fromEntries(depts.map(d => [d.id, d.name]));

  const result = headcounts
    .filter(h => h.departmentId != null)
    .map(h => ({
      departmentId: h.departmentId!,
      departmentName: deptMap[h.departmentId!] ?? "Unknown",
      headCount: h.count,
    }));

  res.json(GetDepartmentHeadcountResponse.parse(result));
});

router.get("/dashboard/payroll-by-department", async (_req, res): Promise<void> => {
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  const payrollRecords = await db
    .select({ employeeId: payrollTable.employeeId, base: payrollTable.baseSalary, bonus: payrollTable.bonus, deductions: payrollTable.deductions })
    .from(payrollTable)
    .where(sql`month = ${currentMonth} AND year = ${currentYear}`);

  const empIds = [...new Set(payrollRecords.map(p => p.employeeId))];
  if (empIds.length === 0) {
    res.json(GetPayrollByDepartmentResponse.parse([]));
    return;
  }

  const emps = await db.select().from(employeesTable).where(sql`id = ANY(ARRAY[${sql.join(empIds.map(id => sql`${id}`), sql`, `)}]::int[])`);
  const deptIds = [...new Set(emps.map(e => e.departmentId).filter(Boolean))] as number[];
  const depts = deptIds.length > 0
    ? await db.select().from(departmentsTable).where(sql`id = ANY(ARRAY[${sql.join(deptIds.map(d => sql`${d}`), sql`, `)}]::int[])`)
    : [];
  const deptMap = Object.fromEntries(depts.map(d => [d.id, d.name]));
  const empDeptMap = Object.fromEntries(emps.map(e => [e.id, e.departmentId]));

  const deptTotals: Record<string, { totalPayroll: number; employeeCount: number }> = {};
  for (const p of payrollRecords) {
    const deptId = empDeptMap[p.employeeId];
    const deptName = deptId ? (deptMap[deptId] ?? "Unknown") : "Unassigned";
    if (!deptTotals[deptName]) deptTotals[deptName] = { totalPayroll: 0, employeeCount: 0 };
    deptTotals[deptName].totalPayroll += parseFloat(String(p.base)) + parseFloat(String(p.bonus)) - parseFloat(String(p.deductions));
    deptTotals[deptName].employeeCount += 1;
  }

  const result = Object.entries(deptTotals).map(([departmentName, data]) => ({ departmentName, ...data }));
  res.json(GetPayrollByDepartmentResponse.parse(result));
});

router.get("/dashboard/attendance-today", async (_req, res): Promise<void> => {
  const today = new Date().toISOString().split("T")[0];
  const [totalRow] = await db.select({ count: sql<number>`count(*)::int` }).from(employeesTable).where(eq(employeesTable.status, "active"));
  const rows = await db
    .select({ status: attendanceTable.status, count: sql<number>`count(*)::int` })
    .from(attendanceTable)
    .where(eq(attendanceTable.date, today))
    .groupBy(attendanceTable.status);
  const statusMap = Object.fromEntries(rows.map(r => [r.status, r.count]));

  res.json(GetAttendanceTodayResponse.parse({
    present: statusMap.present ?? 0,
    absent: statusMap.absent ?? 0,
    late: statusMap.late ?? 0,
    onLeave: statusMap.on_leave ?? 0,
    halfDay: statusMap.half_day ?? 0,
    total: totalRow?.count ?? 0,
  }));
});

router.get("/dashboard/recent-activity", async (_req, res): Promise<void> => {
  const activities = await db.select().from(activityTable).orderBy(sql`created_at DESC`).limit(20);
  const mapped = activities.map(a => ({ ...a, createdAt: a.createdAt.toISOString() }));
  res.json(GetRecentActivityResponse.parse(mapped));
});

export default router;
