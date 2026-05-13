import { type Request, type Response, type NextFunction } from "express";
import { getAuth } from "@clerk/express";
import { db, userRolesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export type Role = "admin" | "manager" | "employee";

export interface AuthContext {
  clerkUserId: string;
  role: Role;
  departmentId: number | null;
  employeeId: number | null;
}

declare global {
  namespace Express {
    interface Request {
      authCtx?: AuthContext;
    }
  }
}

export const requireAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const auth = getAuth(req);
  const clerkUserId = auth?.userId;

  if (!clerkUserId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  let [userRole] = await db.select().from(userRolesTable).where(eq(userRolesTable.clerkUserId, clerkUserId));

  if (!userRole) {
    const [created] = await db.insert(userRolesTable).values({
      clerkUserId,
      role: "employee",
      departmentId: null,
      employeeId: null,
    }).returning();
    userRole = created;
  }

  req.authCtx = {
    clerkUserId,
    role: userRole.role as Role,
    departmentId: userRole.departmentId ?? null,
    employeeId: userRole.employeeId ?? null,
  };

  next();
};

export const requireRole = (...roles: Role[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.authCtx) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    if (!roles.includes(req.authCtx.role)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    next();
  };
};
