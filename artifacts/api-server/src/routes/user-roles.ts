import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, userRolesTable, roleChangeLogTable } from "@workspace/db";
import { getAuth, clerkClient } from "@clerk/express";
import { requireAuth, requireRole } from "../middlewares/requireAuth";
import { sendRoleChangeEmail } from "../lib/email";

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

  const roleChanged = current.role !== role;
  const deptChanged = current.departmentId !== (departmentId ?? null);

  if (adminClerkUserId && (roleChanged || deptChanged)) {
    await db.insert(roleChangeLogTable).values({
      changedByClerkUserId: adminClerkUserId,
      targetClerkUserId: clerkUserId as string,
      fromRole: current.role,
      toRole: role as string,
      fromDepartmentId: current.departmentId ?? null,
      toDepartmentId: departmentId ?? null,
    });

    if (roleChanged) {
      try {
        const clerkUser = await clerkClient.users.getUser(clerkUserId as string);
        const primaryEmail = clerkUser.emailAddresses.find(
          (e) => e.id === clerkUser.primaryEmailAddressId
        );
        if (primaryEmail) {
          const firstName = clerkUser.firstName ?? clerkUser.username ?? "there";
          await sendRoleChangeEmail({
            toEmail: primaryEmail.emailAddress,
            toName: firstName,
            fromRole: current.role,
            toRole: role as string,
            departmentId: departmentId ?? null,
          });
        }
      } catch (err) {
        req.log.warn({ err }, "Failed to send role change email — continuing");
      }
    }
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
