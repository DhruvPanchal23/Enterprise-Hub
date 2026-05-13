import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, userRolesTable } from "@workspace/db";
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
  const { role, departmentId, employeeId } = req.body;

  const [updated] = await db
    .update(userRolesTable)
    .set({ role, departmentId: departmentId ?? null, employeeId: employeeId ?? null })
    .where(eq(userRolesTable.clerkUserId, clerkUserId as string))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "User role not found" });
    return;
  }

  res.json(updated);
});

export default router;
