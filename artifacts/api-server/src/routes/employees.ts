import { Router, type IRouter } from "express";
import { eq, and, ilike, sql } from "drizzle-orm";
import { db, employeesTable, departmentsTable, branchesTable, activityTable } from "@workspace/db";
import {
  ListEmployeesQueryParams,
  ListEmployeesResponse,
  GetEmployeeResponse,
  GetEmployeeParams,
  CreateEmployeeBody,
  UpdateEmployeeParams,
  UpdateEmployeeBody,
  DeleteEmployeeParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/employees", async (req, res): Promise<void> => {
  const queryParams = ListEmployeesQueryParams.safeParse(req.query);
  if (!queryParams.success) {
    res.status(400).json({ error: queryParams.error.message });
    return;
  }

  const { departmentId, branchId, status, search } = queryParams.data;
  const { role, departmentId: userDeptId, employeeId: userEmpId } = req.authCtx!;

  // Employees can only see themselves
  if (role === "employee") {
    if (!userEmpId) {
      res.json([]);
      return;
    }
    const [emp] = await db.select().from(employeesTable).where(eq(employeesTable.id, userEmpId));
    if (!emp) { res.json([]); return; }
    let departmentName = null, branchName = null;
    if (emp.departmentId) {
      const [d] = await db.select().from(departmentsTable).where(eq(departmentsTable.id, emp.departmentId));
      departmentName = d?.name ?? null;
    }
    if (emp.branchId) {
      const [b] = await db.select().from(branchesTable).where(eq(branchesTable.id, emp.branchId));
      branchName = b?.name ?? null;
    }
    res.json(ListEmployeesResponse.parse([{ ...emp, salary: emp.salary ? parseFloat(emp.salary) : null, departmentName, branchName }]));
    return;
  }

  const conditions = [];
  // Managers see only their department
  if (role === "manager" && userDeptId != null) {
    conditions.push(eq(employeesTable.departmentId, userDeptId));
  }
  if (departmentId != null && role === "admin") conditions.push(eq(employeesTable.departmentId, departmentId));
  if (branchId != null) conditions.push(eq(employeesTable.branchId, branchId));
  if (status) conditions.push(eq(employeesTable.status, status));
  if (search) {
    conditions.push(
      sql`(${employeesTable.firstName} || ' ' || ${employeesTable.lastName} ILIKE ${"%" + search + "%"} OR ${employeesTable.email} ILIKE ${"%" + search + "%"} OR ${employeesTable.jobTitle} ILIKE ${"%" + search + "%"})`
    );
  }

  const employees = await db
    .select()
    .from(employeesTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(employeesTable.lastName);

  const deptIds = [...new Set(employees.map((e) => e.departmentId).filter(Boolean))] as number[];
  const branchIds = [...new Set(employees.map((e) => e.branchId).filter(Boolean))] as number[];

  const depts = deptIds.length > 0
    ? await db.select().from(departmentsTable).where(sql`id = ANY(ARRAY[${sql.join(deptIds.map(d => sql`${d}`), sql`, `)}]::int[])`)
    : [];
  const brnches = branchIds.length > 0
    ? await db.select().from(branchesTable).where(sql`id = ANY(ARRAY[${sql.join(branchIds.map(b => sql`${b}`), sql`, `)}]::int[])`)
    : [];

  const deptMap = Object.fromEntries(depts.map((d) => [d.id, d.name]));
  const branchMap = Object.fromEntries(brnches.map((b) => [b.id, b.name]));

  const result = employees.map((e) => ({
    ...e,
    salary: e.salary ? parseFloat(e.salary) : null,
    departmentName: e.departmentId ? (deptMap[e.departmentId] ?? null) : null,
    branchName: e.branchId ? (branchMap[e.branchId] ?? null) : null,
  }));

  res.json(ListEmployeesResponse.parse(result));
});

router.post("/employees", async (req, res): Promise<void> => {
  const parsed = CreateEmployeeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [emp] = await db.insert(employeesTable).values({
    ...parsed.data,
    salary: parsed.data.salary != null ? String(parsed.data.salary) : null,
  }).returning();
  await db.insert(activityTable).values({
    type: "employee_created",
    description: `New employee ${emp.firstName} ${emp.lastName} added`,
    entityId: emp.id,
    entityType: "employee",
  });
  const result = {
    ...emp,
    salary: emp.salary ? parseFloat(emp.salary) : null,
    departmentName: null,
    branchName: null,
  };
  res.status(201).json(GetEmployeeResponse.parse(result));
});

router.get("/employees/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetEmployeeParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [emp] = await db.select().from(employeesTable).where(eq(employeesTable.id, params.data.id));
  if (!emp) {
    res.status(404).json({ error: "Employee not found" });
    return;
  }
  let departmentName = null;
  let branchName = null;
  if (emp.departmentId) {
    const [d] = await db.select().from(departmentsTable).where(eq(departmentsTable.id, emp.departmentId));
    departmentName = d?.name ?? null;
  }
  if (emp.branchId) {
    const [b] = await db.select().from(branchesTable).where(eq(branchesTable.id, emp.branchId));
    branchName = b?.name ?? null;
  }
  res.json(GetEmployeeResponse.parse({ ...emp, salary: emp.salary ? parseFloat(emp.salary) : null, departmentName, branchName }));
});

router.patch("/employees/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateEmployeeParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateEmployeeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [emp] = await db
    .update(employeesTable)
    .set({
      ...parsed.data,
      salary: parsed.data.salary != null ? String(parsed.data.salary) : undefined,
    })
    .where(eq(employeesTable.id, params.data.id))
    .returning();
  if (!emp) {
    res.status(404).json({ error: "Employee not found" });
    return;
  }
  await db.insert(activityTable).values({
    type: "employee_updated",
    description: `Employee ${emp.firstName} ${emp.lastName} updated`,
    entityId: emp.id,
    entityType: "employee",
  });
  let departmentName = null;
  let branchName = null;
  if (emp.departmentId) {
    const [d] = await db.select().from(departmentsTable).where(eq(departmentsTable.id, emp.departmentId));
    departmentName = d?.name ?? null;
  }
  if (emp.branchId) {
    const [b] = await db.select().from(branchesTable).where(eq(branchesTable.id, emp.branchId));
    branchName = b?.name ?? null;
  }
  res.json(GetEmployeeResponse.parse({ ...emp, salary: emp.salary ? parseFloat(emp.salary) : null, departmentName, branchName }));
});

router.delete("/employees/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteEmployeeParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [emp] = await db.delete(employeesTable).where(eq(employeesTable.id, params.data.id)).returning();
  if (!emp) {
    res.status(404).json({ error: "Employee not found" });
    return;
  }
  await db.insert(activityTable).values({
    type: "employee_deleted",
    description: `Employee ${emp.firstName} ${emp.lastName} removed`,
    entityId: emp.id,
    entityType: "employee",
  });
  res.sendStatus(204);
});

export default router;
