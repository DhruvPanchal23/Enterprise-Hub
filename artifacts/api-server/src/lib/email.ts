import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = process.env.RESEND_FROM_EMAIL ?? "onboarding@resend.dev";

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrator",
  manager: "Manager",
  employee: "Employee",
};

const ROLE_DESCRIPTIONS: Record<string, string> = {
  admin: "You now have full access to all NexusERP features and data.",
  manager: "You can view and manage your assigned department's employees, payroll, and attendance.",
  employee: "You can view your own payroll records and attendance history.",
};

export async function sendRoleChangeEmail({
  toEmail,
  toName,
  fromRole,
  toRole,
  departmentId,
}: {
  toEmail: string;
  toName: string;
  fromRole: string;
  toRole: string;
  departmentId?: number | null;
}) {
  const fromLabel = ROLE_LABELS[fromRole] ?? fromRole;
  const toLabel = ROLE_LABELS[toRole] ?? toRole;
  const description = ROLE_DESCRIPTIONS[toRole] ?? "";
  const deptNote = toRole === "manager" && departmentId != null
    ? `<p style="margin:0 0 12px;color:#64748b;font-size:14px;">You have been assigned to department #${departmentId}.</p>`
    : "";

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:Inter,system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:40px 16px;">
    <tr><td align="center">
      <table width="480" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;">
        <tr>
          <td style="background:#1d4ed8;padding:24px 32px;">
            <table cellpadding="0" cellspacing="0">
              <tr>
                <td style="width:24px;height:24px;background:#ffffff;border-radius:4px;display:inline-block;margin-right:10px;vertical-align:middle;"></td>
                <td style="color:#ffffff;font-size:18px;font-weight:700;vertical-align:middle;letter-spacing:-0.3px;">NexusERP</td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:32px;">
            <h1 style="margin:0 0 8px;font-size:20px;font-weight:600;color:#0f172a;">Your role has been updated</h1>
            <p style="margin:0 0 24px;color:#64748b;font-size:14px;">Hi ${toName},</p>

            <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;border-radius:8px;padding:16px;margin-bottom:20px;">
              <tr>
                <td align="center">
                  <span style="display:inline-block;padding:4px 12px;border-radius:9999px;border:1px solid #e2e8f0;background:#ffffff;color:#64748b;font-size:12px;font-weight:500;">${fromLabel}</span>
                  <span style="margin:0 10px;color:#94a3b8;font-size:16px;">→</span>
                  <span style="display:inline-block;padding:4px 12px;border-radius:9999px;border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;font-size:12px;font-weight:600;">${toLabel}</span>
                </td>
              </tr>
            </table>

            <p style="margin:0 0 12px;color:#334155;font-size:14px;line-height:1.6;">${description}</p>
            ${deptNote}
            <p style="margin:0 0 24px;color:#64748b;font-size:13px;">If you have questions about your access level, please contact your administrator.</p>

            <a href="#" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;padding:10px 20px;border-radius:6px;font-size:14px;font-weight:500;">Open NexusERP</a>
          </td>
        </tr>
        <tr>
          <td style="border-top:1px solid #f1f5f9;padding:16px 32px;">
            <p style="margin:0;color:#94a3b8;font-size:12px;">NexusERP Enterprise Management Platform</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  await resend.emails.send({
    from: FROM,
    to: toEmail,
    subject: `Your NexusERP role has changed: ${fromLabel} → ${toLabel}`,
    html,
  });
}
