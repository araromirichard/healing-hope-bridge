import type { SignedInAdmin } from "./auth";
import { type Access, can, getAdmin } from "./auth";
import { dashboardOpen } from "./team-access";

export const uploadError = (status: number, error: string) => Response.json({ error }, { status });

/**
 * The checks every upload endpoint shares: signed in, allowed by role, sent
 * from the dashboard itself, and a readable form. Returns the admin and the
 * form, or the response to send back.
 */
export async function readUpload(request: Request, access: Access, what: string): Promise<{ admin: SignedInAdmin; form: FormData } | Response> {
  const admin = await getAdmin();
  if (!admin) return uploadError(401, "Please sign in again.");
  if (!can(admin, access) || admin.tempPasswordExpiresAt || !(await dashboardOpen(admin))) return uploadError(403, `Your login cannot add ${what}.`);

  // Uploads must come from the dashboard itself, not from another site.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return uploadError(403, "Uploads must come from the dashboard.");

  try {
    return { admin, form: await request.formData() };
  } catch {
    return uploadError(400, "The upload did not arrive whole. Please try again.");
  }
}
