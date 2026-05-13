import { pgTable, serial, timestamp, integer, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const roleChangeLogTable = pgTable("role_change_log", {
  id: serial("id").primaryKey(),
  changedByClerkUserId: text("changed_by_clerk_user_id").notNull(),
  targetClerkUserId: text("target_clerk_user_id").notNull(),
  fromRole: text("from_role").notNull(),
  toRole: text("to_role").notNull(),
  fromDepartmentId: integer("from_department_id"),
  toDepartmentId: integer("to_department_id"),
  changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertRoleChangeLogSchema = createInsertSchema(roleChangeLogTable).omit({ id: true, changedAt: true });
export type InsertRoleChangeLog = z.infer<typeof insertRoleChangeLogSchema>;
export type RoleChangeLog = typeof roleChangeLogTable.$inferSelect;
