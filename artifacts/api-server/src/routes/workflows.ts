import { Router, type IRouter } from "express";
import { eq, and, sql } from "drizzle-orm";
import { db, workflowsTable, employeesTable, activityTable } from "@workspace/db";
import {
  ListWorkflowsQueryParams,
  ListWorkflowsResponse,
  GetWorkflowResponse,
  GetWorkflowParams,
  CreateWorkflowBody,
  UpdateWorkflowParams,
  UpdateWorkflowBody,
  DeleteWorkflowParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function enrichWorkflows(records: typeof workflowsTable.$inferSelect[]) {
  const assigneeIds = [...new Set(records.map(r => r.assignedToId).filter(Boolean))] as number[];
  const empMap: Record<number, string> = {};
  if (assigneeIds.length > 0) {
    const emps = await db.select().from(employeesTable).where(sql`id = ANY(ARRAY[${sql.join(assigneeIds.map(id => sql`${id}`), sql`, `)}]::int[])`);
    for (const e of emps) empMap[e.id] = `${e.firstName} ${e.lastName}`;
  }
  return records.map(r => ({
    ...r,
    assignedToName: r.assignedToId ? (empMap[r.assignedToId] ?? null) : null,
    completedAt: r.completedAt ? r.completedAt.toISOString() : null,
  }));
}

router.get("/workflows", async (req, res): Promise<void> => {
  const queryParams = ListWorkflowsQueryParams.safeParse(req.query);
  if (!queryParams.success) {
    res.status(400).json({ error: queryParams.error.message });
    return;
  }
  const { status, assignedTo } = queryParams.data;
  const conditions = [];
  if (status) conditions.push(eq(workflowsTable.status, status));
  if (assignedTo != null) conditions.push(eq(workflowsTable.assignedToId, assignedTo));

  const records = await db.select().from(workflowsTable).where(conditions.length > 0 ? and(...conditions) : undefined).orderBy(workflowsTable.createdAt);
  const enriched = await enrichWorkflows(records);
  res.json(ListWorkflowsResponse.parse(enriched));
});

router.post("/workflows", async (req, res): Promise<void> => {
  const parsed = CreateWorkflowBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [wf] = await db.insert(workflowsTable).values(parsed.data).returning();
  await db.insert(activityTable).values({
    type: "workflow_created",
    description: `New workflow "${wf.title}" created`,
    entityId: wf.id,
    entityType: "workflow",
  });
  const [enriched] = await enrichWorkflows([wf]);
  res.status(201).json(GetWorkflowResponse.parse(enriched));
});

router.get("/workflows/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetWorkflowParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [wf] = await db.select().from(workflowsTable).where(eq(workflowsTable.id, params.data.id));
  if (!wf) {
    res.status(404).json({ error: "Workflow not found" });
    return;
  }
  const [enriched] = await enrichWorkflows([wf]);
  res.json(GetWorkflowResponse.parse(enriched));
});

router.patch("/workflows/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateWorkflowParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateWorkflowBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.status === "completed" && !parsed.data.completedAt) {
    updateData.completedAt = new Date();
  }
  const [wf] = await db.update(workflowsTable).set(updateData).where(eq(workflowsTable.id, params.data.id)).returning();
  if (!wf) {
    res.status(404).json({ error: "Workflow not found" });
    return;
  }
  await db.insert(activityTable).values({
    type: "workflow_updated",
    description: `Workflow "${wf.title}" updated to ${wf.status}`,
    entityId: wf.id,
    entityType: "workflow",
  });
  const [enriched] = await enrichWorkflows([wf]);
  res.json(GetWorkflowResponse.parse(enriched));
});

router.delete("/workflows/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteWorkflowParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [wf] = await db.delete(workflowsTable).where(eq(workflowsTable.id, params.data.id)).returning();
  if (!wf) {
    res.status(404).json({ error: "Workflow not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
