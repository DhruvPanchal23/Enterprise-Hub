import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, branchesTable, employeesTable } from "@workspace/db";
import {
  ListBranchesResponse,
  GetBranchResponse,
  GetBranchParams,
  CreateBranchBody,
  UpdateBranchParams,
  UpdateBranchBody,
  DeleteBranchParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/branches", async (_req, res): Promise<void> => {
  const branches = await db.select().from(branchesTable).orderBy(branchesTable.name);
  const headcounts = await db
    .select({ branchId: employeesTable.branchId, count: sql<number>`count(*)::int` })
    .from(employeesTable)
    .where(eq(employeesTable.status, "active"))
    .groupBy(employeesTable.branchId);

  const countMap = Object.fromEntries(headcounts.map((h) => [h.branchId, h.count]));
  const result = branches.map((b) => ({ ...b, headCount: countMap[b.id] ?? 0 }));
  res.json(ListBranchesResponse.parse(result));
});

router.post("/branches", async (req, res): Promise<void> => {
  const parsed = CreateBranchBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [branch] = await db.insert(branchesTable).values(parsed.data).returning();
  res.status(201).json(GetBranchResponse.parse({ ...branch, headCount: 0 }));
});

router.get("/branches/:id", async (req, res): Promise<void> => {
  const params = GetBranchParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [branch] = await db.select().from(branchesTable).where(eq(branchesTable.id, params.data.id));
  if (!branch) {
    res.status(404).json({ error: "Branch not found" });
    return;
  }
  const [headcountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(employeesTable)
    .where(eq(employeesTable.branchId, branch.id));
  res.json(GetBranchResponse.parse({ ...branch, headCount: headcountRow?.count ?? 0 }));
});

router.patch("/branches/:id", async (req, res): Promise<void> => {
  const params = UpdateBranchParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateBranchBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [branch] = await db
    .update(branchesTable)
    .set(parsed.data)
    .where(eq(branchesTable.id, params.data.id))
    .returning();
  if (!branch) {
    res.status(404).json({ error: "Branch not found" });
    return;
  }
  const [headcountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(employeesTable)
    .where(eq(employeesTable.branchId, branch.id));
  res.json(GetBranchResponse.parse({ ...branch, headCount: headcountRow?.count ?? 0 }));
});

router.delete("/branches/:id", async (req, res): Promise<void> => {
  const params = DeleteBranchParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [branch] = await db.delete(branchesTable).where(eq(branchesTable.id, params.data.id)).returning();
  if (!branch) {
    res.status(404).json({ error: "Branch not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
