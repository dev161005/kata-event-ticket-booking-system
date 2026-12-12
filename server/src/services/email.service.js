import nodemailer from "nodemailer";
import { env } from "../config/env.js";

export function createEmailTransport() {
  if (!env.emailEnabled) return null;
  if (!env.emailHost || !env.emailUser || !env.emailPassword) return null;
  try {
    const appPassword = env.emailPassword.replace(/\s+/g, "");
    return nodemailer.createTransport({
      host: env.emailHost,
      port: env.emailPort,
      secure: env.emailSecure,
      auth: {
        user: env.emailUser,
        pass: appPassword,
      },
    });
  } catch (error) {
    const safeMessage = error instanceof Error ? error.message : "SMTP transporter creation failed";
    console.error(`[Email] SMTP transporter creation failed: ${safeMessage}`);
    return null;
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderEmailTemplate({
  heading,
  intro,
  details = [],
  actionLabel,
  actionUrl,
  accent = "#6d28d9",
}) {
  const detailRows = details
    .map(
      ({ label, value }) =>
        `<tr><td style="padding:6px 0;color:#64748b;width:38%">${escapeHtml(label)}</td><td style="padding:6px 0;color:#0f172a;font-weight:700">${escapeHtml(value)}</td></tr>`
    )
    .join("");
  const action = actionUrl
    ? `<p style="margin:24px 0 0"><a href="${escapeHtml(actionUrl)}" style="display:inline-block;background:${accent};color:#fff;text-decoration:none;padding:12px 18px;border-radius:10px;font-weight:700">${escapeHtml(actionLabel || "View booking")}</a></p>`
    : "";
  const html = `<!doctype html><html><body style="margin:0;background:#f8fafc;font-family:Arial,sans-serif;color:#0f172a"><table role="presentation" width="100%" style="background:#f8fafc;padding:24px"><tr><td align="center"><table role="presentation" width="600" style="max-width:600px;width:100%;background:#fff;border-radius:18px;border:1px solid #ddd6fe"><tr><td style="padding:28px"><div style="color:${accent};font-weight:800;font-size:20px">EventBook</div><h1 style="margin:20px 0 8px;font-size:26px">${escapeHtml(heading)}</h1><p style="color:#475569;line-height:1.6">${escapeHtml(intro)}</p><table role="presentation" width="100%" style="margin-top:18px;border-top:1px solid #e2e8f0">${detailRows}</table>${action}<p style="margin-top:28px;color:#94a3b8;font-size:12px">EventBook · Booking communication</p></td></tr></table></td></tr></table></body></html>`;
  const textDetails = details
    .map(({ label, value }) => `${label}: ${value}`)
    .join("\n");
  const text = `EventBook\n\n${heading}\n\n${intro}\n\n${textDetails}${actionUrl ? `\n\n${actionLabel || "View booking"}: ${actionUrl}` : ""}`;
  return { html, text };
}
