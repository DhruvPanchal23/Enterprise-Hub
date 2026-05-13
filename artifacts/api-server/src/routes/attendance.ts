import { Router, type IRouter } from "express";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import { db, attendanceTable, employeesTable } from "@workspace/db";
import {
  ListAttendanceQueryParams,
  ListAttendanceResponse,
  UpdateAttendanceResponse,
  CreateAttendanceBody,
  UpdateAttendanceParams,
  UpdateAttendanceBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function enrichAttendance(records: typeof attendanceTable.$inferSelect[]) {
  const empIds = [...new Set(records.map(r => r.employeeId))];
  if (empIds.length === 0) return records.map(r => ({ ...r, employeeName: null, hoursWorked: r.hoursWorked ? parseFloat(String(r.hoursWorked)) : null }));
  const emps = await db.select().from(employeesTable).where(sql`id = ANY(ARRAY[${sql.join(empIds.map(id => sql`${id}`), sql`, `)}]::int[])`);
  const empMap = Object.fromEntries(emps.map(e => [e.id, `${e.firstName} ${e.lastName}`]));
  return records.map(r => ({
    ...r,
    hoursWorked: r.hoursWorked ? parseFloat(String(r.hoursWorked)) : null,
    employeeName: empMap[r.employeeId] ?? null,
  }));
}

router.get("/attendance", async (req, res): Promise<void> => {
  const queryParams = ListAttendanceQueryParams.safeParse(req.query);
  if (!queryParams.success) {
    res.status(400).json({ error: queryParams.error.message });
    return;
  }
  const { employeeId, date, startDate, endDate } = queryParams.data;
  const conditions = [];
  if (employeeId != null) conditions.push(eq(attendanceTable.employeeId, employeeId));
  if (date) conditions.push(eq(attendanceTable.date, date));
  if (startDate) conditions.push(gte(attendanceTable.date, startDate));
  if (endDate) conditions.push(lte(attendanceTable.date, endDate));

  const records = await db.select().from(attendanceTable).where(conditions.length > 0 ? and(...conditions) : undefined).orderBy(attendanceTable.date);
  const enriched = await enrichAttendance(records);
  res.json(ListAttendanceResponse.parse(enriched));
});

router.post("/attendance", async (req, res): Promise<void> => {
  const parsed = CreateAttendanceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [record] = await db.insert(attendanceTable).values(parsed.data).returning();
  const [enriched] = await enrichAttendance([record]);
  res.status(201).json(enriched);
});

router.patch("/attendance/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateAttendanceParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateAttendanceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [record] = await db.update(attendanceTable).set(parsed.data).where(eq(attendanceTable.id, params.data.id)).returning();
  if (!record) {
    res.status(404).json({ error: "Attendance record not found" });
    return;
  }
  const [enriched] = await enrichAttendance([record]);
  res.json(UpdateAttendanceResponse.parse(enriched));
});

export default router;
