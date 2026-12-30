import type { ReactNode } from "react";
import { type Access, can, getAdmin } from "@/lib/auth";

/**
 * Shows controls only to logins that can change this area. An overseer sees
 * nothing, or with `locked` the filled-in form with every control turned off
 * and its buttons hidden, for forms that are also where the details are read.
 * This only tidies the page: each server action checks for itself.
 */
export async function CanEdit({ area, locked = false, children }: { area: Access; locked?: boolean; children: ReactNode }) {
  const admin = await getAdmin();
  if (admin && can(admin, area)) return <>{children}</>;
  return locked ? (
    <fieldset className="read-only" disabled>
      {children}
    </fieldset>
  ) : null;
}
