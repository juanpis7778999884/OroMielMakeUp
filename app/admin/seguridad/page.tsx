import { Shield, Users, LockKeyhole } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { AdminMemberRoleForm } from "@/components/admin/admin-member-role-form"

export const revalidate = 0

const roles:Record<string,string>={owner:"Propietario",manager:"Gerente",orders:"Pedidos y clientes",inventory:"Inventario",catalog:"Catálogo",viewer:"Solo lectura"}

export default async function AdminSecurityPage() {
  const supabase=await createClient()
  const [{data:members,error},{data:isOwner}] = await Promise.all([
    supabase.from("admin_access").select("user_id,role,created_at,updated_at").order("created_at",{ascending:true}),
    supabase.rpc("admin_is_owner"),
  ])
  return <div className="space-y-7">
    <div><p className="text-[0.65rem] uppercase tracking-[0.2em] text-muted-foreground">Administración de acceso</p><h1 className="mt-1 font-serif text-3xl font-light">Seguridad y permisos</h1><p className="mt-2 text-sm text-muted-foreground">Asigna roles para limitar qué puede modificar cada administrador.</p></div>
    <div className="grid gap-3 sm:grid-cols-2"><div className="border border-border/50 p-4"><div className="flex items-center gap-2 text-xs text-muted-foreground"><Users className="size-4"/> Administradores</div><p className="mt-2 font-serif text-2xl">{members?.length ?? 0}</p></div><div className="border border-border/50 p-4"><div className="flex items-center gap-2 text-xs text-muted-foreground"><LockKeyhole className="size-4"/> Acceso protegido</div><p className="mt-2 text-sm">Los cambios de rol requieren un propietario.</p></div></div>
    <section className="space-y-3"><h2 className="font-serif text-xl">Miembros y roles</h2>{error?<p className="border border-amber-500/30 p-4 text-sm">No se pudo leer la lista completa. Solo los propietarios pueden verla.</p>:<div className="divide-y divide-border/50 border border-border/50">{(members??[]).map((member:any)=><div key={member.user_id} className="flex flex-col gap-3 p-4"><div><p className="break-all text-sm font-medium">{member.user_id}</p><p className="mt-1 text-xs text-muted-foreground">Rol actual: {roles[member.role]??member.role}</p></div>{isOwner&&<AdminMemberRoleForm userId={member.user_id} role={member.role}/>}</div>)}</div>}</section>
    {isOwner&&<section className="space-y-3 border border-border/50 p-4"><h2 className="font-serif text-xl">Agregar administrador</h2><p className="text-xs text-muted-foreground">Primero crea el usuario en Supabase → Authentication → Users. Después copia su UUID y asígnale un rol aquí.</p><AdminMemberRoleForm/></section>}
    <section className="space-y-3"><h2 className="font-serif text-xl">Permisos por rol</h2><div className="overflow-x-auto border border-border/50"><table className="w-full min-w-[620px] text-left text-xs"><thead className="bg-secondary/50"><tr><th className="p-3">Rol</th><th className="p-3">Pedidos</th><th className="p-3">Inventario</th><th className="p-3">Catálogo</th><th className="p-3">Clientes</th><th className="p-3">Auditoría</th><th className="p-3">Roles</th></tr></thead><tbody className="divide-y divide-border/40">{[
      ["Propietario","Todo","Todo","Todo","Todo","Sí","Sí"],["Gerente","Sí","Sí","Sí","Sí","Sí","No"],["Pedidos y clientes","Sí","No","No","Sí","No","No"],["Inventario","No","Sí","No","No","No","No"],["Catálogo","No","No","Sí","No","No","No"],["Solo lectura","Lectura","Lectura","Lectura","Lectura","Sí","No"]
    ].map(row=><tr key={row[0]}>{row.map(cell=><td key={cell} className="p-3">{cell}</td>)}</tr>)}</tbody></table></div></section>
    <p className="text-xs text-muted-foreground">La auditoría registra identificador del usuario y cambios de negocio. Los propietarios deben conservar sus credenciales seguras y asignar el menor privilegio necesario.</p>
  </div>
}
