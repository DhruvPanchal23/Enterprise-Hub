import { useState } from "react";
import { useListUserRoles, useUpdateUserRole, useListDepartments } from "@workspace/api-client-react";
import type { UserRole, UserRoleUpdate } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListUserRolesQueryKey } from "@workspace/api-client-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Pencil, ShieldCheck, Users, UserCircle } from "lucide-react";

const roleBadgeClass: Record<string, string> = {
  admin: "bg-red-100 text-red-700 border-red-200",
  manager: "bg-blue-100 text-blue-700 border-blue-200",
  employee: "bg-slate-100 text-slate-600 border-slate-200",
};

const roleIcons: Record<string, React.ReactNode> = {
  admin: <ShieldCheck className="w-3.5 h-3.5 mr-1" />,
  manager: <Users className="w-3.5 h-3.5 mr-1" />,
  employee: <UserCircle className="w-3.5 h-3.5 mr-1" />,
};

function RoleBadge({ role }: { role: string }) {
  return (
    <span
      className={`inline-flex items-center text-xs font-medium capitalize px-2 py-0.5 rounded border ${roleBadgeClass[role] ?? ""}`}
    >
      {roleIcons[role]}
      {role}
    </span>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function truncateId(id: string) {
  return id.length > 20 ? `${id.slice(0, 8)}…${id.slice(-6)}` : id;
}

interface EditDialogProps {
  userRole: UserRole;
  open: boolean;
  onClose: () => void;
}

function EditDialog({ userRole, open, onClose }: EditDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: departments } = useListDepartments();

  const [role, setRole] = useState<string>(userRole.role);
  const [departmentId, setDepartmentId] = useState<string>(
    userRole.departmentId != null ? String(userRole.departmentId) : "none"
  );

  const { mutate: updateRole, isPending } = useUpdateUserRole({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListUserRolesQueryKey() });
        toast({ title: "Role updated", description: "User role has been saved." });
        onClose();
      },
      onError: () => {
        toast({
          title: "Update failed",
          description: "Could not update user role. Please try again.",
          variant: "destructive",
        });
      },
    },
  });

  const handleSave = () => {
    const body: UserRoleUpdate = {
      role: role as UserRoleUpdate["role"],
      departmentId: departmentId !== "none" ? parseInt(departmentId) : null,
      employeeId: userRole.employeeId ?? null,
    };
    updateRole({ clerkUserId: userRole.clerkUserId, data: body });
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit User Role</DialogTitle>
          <p className="text-sm text-muted-foreground font-mono mt-1">
            {truncateId(userRole.clerkUserId)}
          </p>
        </DialogHeader>

        <div className="space-y-5 py-2">
          <div className="space-y-1.5">
            <Label>Role</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="manager">Manager</SelectItem>
                <SelectItem value="employee">Employee</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {role === "admin" && "Full access to all features and data."}
              {role === "manager" && "Scoped to their assigned department."}
              {role === "employee" && "Can only view their own records."}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label>Department (for managers)</Label>
            <Select value={departmentId} onValueChange={setDepartmentId}>
              <SelectTrigger>
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {departments?.map((d) => (
                  <SelectItem key={d.id} value={String(d.id)}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Required for managers — limits their view to this department.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isPending}>
            {isPending ? "Saving…" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Settings() {
  const { data: userRoles, isLoading } = useListUserRoles();
  const [editing, setEditing] = useState<UserRole | null>(null);

  const sorted = userRoles
    ? [...userRoles].sort((a, b) => {
        const order = { admin: 0, manager: 1, employee: 2 };
        return (order[a.role as keyof typeof order] ?? 3) - (order[b.role as keyof typeof order] ?? 3);
      })
    : [];

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-base font-semibold">User Roles</h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Manage access levels for everyone who has signed in to NexusHR.
        </p>
      </div>

      <div className="border rounded-md bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Clerk User ID</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Member Since</TableHead>
              <TableHead className="w-16" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell />
                  </TableRow>
                ))
              : sorted.length
              ? sorted.map((ur) => (
                  <TableRow key={ur.clerkUserId}>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {truncateId(ur.clerkUserId)}
                    </TableCell>
                    <TableCell>
                      <RoleBadge role={ur.role} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {ur.departmentId != null ? `Dept #${ur.departmentId}` : "—"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(ur.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setEditing(ur)}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              : (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                    No users have signed in yet.
                  </TableCell>
                </TableRow>
              )}
          </TableBody>
        </Table>
      </div>

      {editing && (
        <EditDialog
          userRole={editing}
          open={!!editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
