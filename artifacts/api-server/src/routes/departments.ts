import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, departmentsTable, employeesTable } from "@workspace/db";
import {
  ListDepartmentsResponse,
  GetDepartmentResponse,
  GetDepartmentParams,
  CreateDepartmentBody,
  UpdateDepartmentParams,
  UpdateDepartmentBody,
  DeleteDepartmentParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/departments", async (_req, res): Promise<void> => {
  const departments = await db.select().from(departmentsTable).orderBy(departmentsTable.name);
  const headcounts = await db
    .select({ deptId: employeesTable.departmentId, count: sql<number>`count(*)::int` })
    .from(employeesTable)
    .where(eq(employeesTable.status, "active"))
    .groupBy(employeesTable.departmentId);

  const countMap = Object.fromEntries(headcounts.map((h) => [h.deptId, h.count]));

  const managers = departments.filter((d) => d.managerId != null).map((d) => d.managerId!);
  let managerMap: Record<number, string> = {};
  if (managers.length > 0) {
    const mgrs = await db.select().from(employeesTable).where(sql`id = ANY(ARRAY[${sql.join(managers.map(m => sql`${m}`), sql`, `)}]::int[])`);
    managerMap = Object.fromEntries(mgrs.map((m) => [m.id, `${m.firstName} ${m.lastName}`]));
  }

  const result = departments.map((d) => ({
    ...d,
    headCount: countMap[d.id] ?? 0,
    managerName: d.managerId ? (managerMap[d.managerId] ?? null) : null,
  }));
  res.json(ListDepartmentsResponse.parse(result));
});

router.post("/departments", async (req, res): Promise<void> => {
  const parsed = CreateDepartmentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [dept] = await db.insert(departmentsTable).values(parsed.data).returning();
  res.status(201).json(GetDepartmentResponse.parse({ ...dept, headCount: 0, managerName: null }));
});

router.get("/departments/:id", async (req, res): Promise<void> => {
  const params = GetDepartmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [dept] = await db.select().from(departmentsTable).where(eq(departmentsTable.id, params.data.id));
  if (!dept) {
    res.status(404).json({ error: "Department not found" });
    return;
  }
  const [headcountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(employeesTable)
    .where(eq(employeesTable.departmentId, dept.id));
  let managerName = null;
  if (dept.managerId) {
    const [mgr] = await db.select().from(employeesTable).where(eq(employeesTable.id, dept.managerId));
    managerName = mgr ? `${mgr.firstName} ${mgr.lastName}` : null;
  }
  res.json(GetDepartmentResponse.parse({ ...dept, headCount: headcountRow?.count ?? 0, managerName }));
});

router.patch("/departments/:id", async (req, res): Promise<void> => {
  const params = UpdateDepartmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateDepartmentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [dept] = await db
    .update(departmentsTable)
    .set(parsed.data)
    .where(eq(departmentsTable.id, params.data.id))
    .returning();
  if (!dept) {
    res.status(404).json({ error: "Department not found" });
    return;
  }
  const [headcountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(employeesTable)
    .where(eq(employeesTable.departmentId, dept.id));
  let managerName = null;
  if (dept.managerId) {
    const [mgr] = await db.select().from(employeesTable).where(eq(employeesTable.id, dept.managerId));
    managerName = mgr ? `${mgr.firstName} ${mgr.lastName}` : null;
  }
  res.json(GetDepartmentResponse.parse({ ...dept, headCount: headcountRow?.count ?? 0, managerName }));
});

router.delete("/departments/:id", async (req, res): Promise<void> => {
  const params = DeleteDepartmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [dept] = await db.delete(departmentsTable).where(eq(departmentsTable.id, params.data.id)).returning();
  if (!dept) {
    res.status(404).json({ error: "Department not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
