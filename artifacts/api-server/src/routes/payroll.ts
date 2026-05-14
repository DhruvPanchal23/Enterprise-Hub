import { Router, type IRouter } from "express";
import { eq, and, sql } from "drizzle-orm";
import { db, payrollTable, employeesTable, departmentsTable, activityTable } from "@workspace/db";
import {
  ListPayrollQueryParams,
  ListPayrollResponse,
  GetPayrollResponse,
  GetPayrollParams,
  CreatePayrollBody,
  UpdatePayrollParams,
  UpdatePayrollBody,
  SubmitPayrollParams,
  ApprovePayrollParams,
  RejectPayrollParams,
  RejectPayrollBody,
  MarkPayrollPaidParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function enrichPayroll(records: typeof payrollTable.$inferSelect[]) {
  const empIds = [...new Set(records.map((r) => r.employeeId))];
  if (empIds.length === 0) return records.map(r => ({
    ...r,
    employeeName: null,
    departmentName: null,
    bonus: parseFloat(String(r.bonus)),
    deductions: parseFloat(String(r.deductions)),
    baseSalary: parseFloat(String(r.baseSalary)),
    netPay: parseFloat(String(r.baseSalary)) + parseFloat(String(r.bonus)) - parseFloat(String(r.deductions)),
  }));

  const emps = await db.select().from(employeesTable).where(sql`id = ANY(ARRAY[${sql.join(empIds.map(id => sql`${id}`), sql`, `)}]::int[])`);
  const deptIds = [...new Set(emps.map(e => e.departmentId).filter(Boolean))] as number[];
  const depts = deptIds.length > 0
    ? await db.select().from(departmentsTable).where(sql`id = ANY(ARRAY[${sql.join(deptIds.map(d => sql`${d}`), sql`, `)}]::int[])`)
    : [];

  const empMap = Object.fromEntries(emps.map(e => [e.id, e]));
  const deptMap = Object.fromEntries(depts.map(d => [d.id, d.name]));

  return records.map(r => {
    const emp = empMap[r.employeeId];
    const base = parseFloat(String(r.baseSalary));
    const bonus = parseFloat(String(r.bonus));
    const deductions = parseFloat(String(r.deductions));
    return {
      ...r,
      baseSalary: base,
      bonus,
      deductions,
      netPay: base + bonus - deductions,
      employeeName: emp ? `${emp.firstName} ${emp.lastName}` : null,
      departmentName: emp?.departmentId ? (deptMap[emp.departmentId] ?? null) : null,
    };
  });
}

router.get("/payroll", async (req, res): Promise<void> => {
  const queryParams = ListPayrollQueryParams.safeParse(req.query);
  if (!queryParams.success) {
    res.status(400).json({ error: queryParams.error.message });
    return;
  }
  const { employeeId, month, year, status } = queryParams.data;
  const { role, departmentId: userDeptId, employeeId: userEmpId } = req.authCtx!;

  if (role === "employee") {
    if (!userEmpId) { res.json([]); return; }
    const conditions = [eq(payrollTable.employeeId, userEmpId)];
    if (month != null) conditions.push(eq(payrollTable.month, month));
    if (year != null) conditions.push(eq(payrollTable.year, year));
    if (status) conditions.push(eq(payrollTable.status, status));
    const records = await db.select().from(payrollTable).where(and(...conditions)).orderBy(payrollTable.year, payrollTable.month);
    res.json(ListPayrollResponse.parse(await enrichPayroll(records)));
    return;
  }

  if (role === "manager" && userDeptId != null) {
    const deptEmps = await db.select({ id: employeesTable.id }).from(employeesTable).where(eq(employeesTable.departmentId, userDeptId));
    const deptEmpIds = deptEmps.map(e => e.id);
    if (deptEmpIds.length === 0) { res.json([]); return; }
    const mgrConditions: ReturnType<typeof eq>[] = [sql`${payrollTable.employeeId} = ANY(ARRAY[${sql.join(deptEmpIds.map(id => sql`${id}`), sql`, `)}]::int[])`];
    if (month != null) mgrConditions.push(eq(payrollTable.month, month));
    if (year != null) mgrConditions.push(eq(payrollTable.year, year));
    if (status) mgrConditions.push(eq(payrollTable.status, status));
    const records = await db.select().from(payrollTable).where(and(...mgrConditions)).orderBy(payrollTable.year, payrollTable.month);
    res.json(ListPayrollResponse.parse(await enrichPayroll(records)));
    return;
  }

  const conditions = [];
  if (employeeId != null) conditions.push(eq(payrollTable.employeeId, employeeId));
  if (month != null) conditions.push(eq(payrollTable.month, month));
  if (year != null) conditions.push(eq(payrollTable.year, year));
  if (status) conditions.push(eq(payrollTable.status, status));

  const records = await db.select().from(payrollTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(payrollTable.year, payrollTable.month);
  res.json(ListPayrollResponse.parse(await enrichPayroll(records)));
});

router.post("/payroll", async (req, res): Promise<void> => {
  const parsed = CreatePayrollBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [record] = await db.insert(payrollTable).values({
    ...parsed.data,
    baseSalary: String(parsed.data.baseSalary),
    bonus: parsed.data.bonus != null ? String(parsed.data.bonus) : undefined,
    deductions: parsed.data.deductions != null ? String(parsed.data.deductions) : undefined,
  }).returning();
  await db.insert(activityTable).values({
    type: "payroll_created",
    description: `Payroll record created for month ${record.month}/${record.year}`,
    entityId: record.id,
    entityType: "payroll",
  });
  const [enriched] = await enrichPayroll([record]);
  res.status(201).json(GetPayrollResponse.parse(enriched));
});

router.get("/payroll/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetPayrollParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [record] = await db.select().from(payrollTable).where(eq(payrollTable.id, params.data.id));
  if (!record) { res.status(404).json({ error: "Payroll record not found" }); return; }
  const [enriched] = await enrichPayroll([record]);
  res.json(GetPayrollResponse.parse(enriched));
});

router.patch("/payroll/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdatePayrollParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdatePayrollBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.status === "paid" && !parsed.data.paidAt) updateData.paidAt = new Date();
  const [record] = await db.update(payrollTable).set(updateData).where(eq(payrollTable.id, params.data.id)).returning();
  if (!record) { res.status(404).json({ error: "Payroll record not found" }); return; }
  await db.insert(activityTable).values({
    type: "payroll_updated",
    description: `Payroll record ${record.id} status changed to ${record.status}`,
    entityId: record.id,
    entityType: "payroll",
  });
  const [enriched] = await enrichPayroll([record]);
  res.json(GetPayrollResponse.parse(enriched));
});

// Submit for admin approval (pending → submitted). Managers + admins.
router.post("/payroll/:id/submit", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = SubmitPayrollParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const { role } = req.authCtx!;
  if (role === "employee") { res.status(403).json({ error: "Forbidden" }); return; }

  const [existing] = await db.select().from(payrollTable).where(eq(payrollTable.id, params.data.id));
  if (!existing) { res.status(404).json({ error: "Payroll record not found" }); return; }
  if (existing.status !== "pending" && existing.status !== "rejected") {
    res.status(400).json({ error: `Cannot submit a record with status '${existing.status}'` });
    return;
  }

  const [record] = await db.update(payrollTable)
    .set({ status: "submitted", submittedAt: new Date(), rejectionReason: null })
    .where(eq(payrollTable.id, params.data.id))
    .returning();

  await db.insert(activityTable).values({
    type: "payroll_submitted",
    description: `Payroll #${record.id} submitted for approval (${record.month}/${record.year})`,
    entityId: record.id,
    entityType: "payroll",
  });
  const [enriched] = await enrichPayroll([record]);
  res.json(GetPayrollResponse.parse(enriched));
});

// Approve (submitted → approved). Admins only.
router.post("/payroll/:id/approve", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = ApprovePayrollParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const { role } = req.authCtx!;
  if (role !== "admin") { res.status(403).json({ error: "Only admins can approve payroll" }); return; }

  const [existing] = await db.select().from(payrollTable).where(eq(payrollTable.id, params.data.id));
  if (!existing) { res.status(404).json({ error: "Payroll record not found" }); return; }
  if (existing.status !== "submitted") {
    res.status(400).json({ error: `Cannot approve a record with status '${existing.status}'` });
    return;
  }

  const [record] = await db.update(payrollTable)
    .set({ status: "approved", rejectionReason: null })
    .where(eq(payrollTable.id, params.data.id))
    .returning();

  await db.insert(activityTable).values({
    type: "payroll_approved",
    description: `Payroll #${record.id} approved (${record.month}/${record.year})`,
    entityId: record.id,
    entityType: "payroll",
  });
  const [enriched] = await enrichPayroll([record]);
  res.json(GetPayrollResponse.parse(enriched));
});

// Reject (submitted → rejected). Admins only.
router.post("/payroll/:id/reject", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = RejectPayrollParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const { role } = req.authCtx!;
  if (role !== "admin") { res.status(403).json({ error: "Only admins can reject payroll" }); return; }

  const parsed = RejectPayrollBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [existing] = await db.select().from(payrollTable).where(eq(payrollTable.id, params.data.id));
  if (!existing) { res.status(404).json({ error: "Payroll record not found" }); return; }
  if (existing.status !== "submitted") {
    res.status(400).json({ error: `Cannot reject a record with status '${existing.status}'` });
    return;
  }

  const [record] = await db.update(payrollTable)
    .set({ status: "rejected", rejectionReason: parsed.data.reason })
    .where(eq(payrollTable.id, params.data.id))
    .returning();

  await db.insert(activityTable).values({
    type: "payroll_rejected",
    description: `Payroll #${record.id} rejected: ${parsed.data.reason}`,
    entityId: record.id,
    entityType: "payroll",
  });
  const [enriched] = await enrichPayroll([record]);
  res.json(GetPayrollResponse.parse(enriched));
});

// Mark as paid (approved → paid). Admins only.
router.post("/payroll/:id/pay", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = MarkPayrollPaidParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const { role } = req.authCtx!;
  if (role !== "admin") { res.status(403).json({ error: "Only admins can mark payroll as paid" }); return; }

  const [existing] = await db.select().from(payrollTable).where(eq(payrollTable.id, params.data.id));
  if (!existing) { res.status(404).json({ error: "Payroll record not found" }); return; }
  if (existing.status !== "approved") {
    res.status(400).json({ error: `Cannot mark as paid a record with status '${existing.status}'` });
    return;
  }

  const [record] = await db.update(payrollTable)
    .set({ status: "paid", paidAt: new Date() })
    .where(eq(payrollTable.id, params.data.id))
    .returning();

  await db.insert(activityTable).values({
    type: "payroll_paid",
    description: `Payroll #${record.id} marked as paid (${record.month}/${record.year})`,
    entityId: record.id,
    entityType: "payroll",
  });
  const [enriched] = await enrichPayroll([record]);
  res.json(GetPayrollResponse.parse(enriched));
});

export default router;
