import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, userRolesTable, roleChangeLogTable } from "@workspace/db";
import { getAuth } from "@clerk/express";
import { requireAuth, requireRole } from "../middlewares/requireAuth";

const router: IRouter = Router();

router.get("/me/role", requireAuth, async (req, res): Promise<void> => {
  res.json(req.authCtx);
});

router.get("/user-roles", requireAuth, requireRole("admin"), async (_req, res): Promise<void> => {
  const roles = await db.select().from(userRolesTable).orderBy(userRolesTable.createdAt);
  res.json(roles);
});

router.patch("/user-roles/:clerkUserId", requireAuth, requireRole("admin"), async (req, res): Promise<void> => {
  const { clerkUserId } = req.params;
  const { userId: adminClerkUserId } = getAuth(req);
  const { role, departmentId, employeeId } = req.body;

  const [current] = await db
    .select()
    .from(userRolesTable)
    .where(eq(userRolesTable.clerkUserId, clerkUserId as string));

  if (!current) {
    res.status(404).json({ error: "User role not found" });
    return;
  }

  const [updated] = await db
    .update(userRolesTable)
    .set({ role, departmentId: departmentId ?? null, employeeId: employeeId ?? null })
    .where(eq(userRolesTable.clerkUserId, clerkUserId as string))
    .returning();

  if (
    adminClerkUserId &&
    (current.role !== role || current.departmentId !== (departmentId ?? null))
  ) {
    await db.insert(roleChangeLogTable).values({
      changedByClerkUserId: adminClerkUserId,
      targetClerkUserId: clerkUserId as string,
      fromRole: current.role,
      toRole: role as string,
      fromDepartmentId: current.departmentId ?? null,
      toDepartmentId: departmentId ?? null,
    });
  }

  res.json(updated);
});

router.get("/role-change-log", requireAuth, requireRole("admin"), async (_req, res): Promise<void> => {
  const log = await db
    .select()
    .from(roleChangeLogTable)
    .orderBy(desc(roleChangeLogTable.changedAt))
    .limit(100);
  res.json(log);
});

export default router;
