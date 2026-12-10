import { createClient } from "@/lib/supabase/server"

/**
 * Verifica que quien llama sea un administrador (existe en la tabla `admins`).
 * Lanza un error si no hay sesión o si el usuario no es admin.
 */
export async function requireAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  const { data: admin } = await supabase
    .from("admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle()
  if (!admin) throw new Error("No autorizado")

  return { supabase, user }
}
