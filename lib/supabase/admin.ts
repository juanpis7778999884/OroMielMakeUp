import "server-only"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

/**
 * Server-side authorization for the single store administrator.
 * ADMIN_USER_ID must be configured as a private environment variable.
 * Fails closed when the variable is missing or the session is not the owner.
 */
export async function requireAdmin() {
  const adminUserId = process.env.ADMIN_USER_ID
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()

  if (error || !user || !adminUserId || user.id !== adminUserId) {
    redirect("/admin/login?error=unauthorized")
  }

  return supabase
}
