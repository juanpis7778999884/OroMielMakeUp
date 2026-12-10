import { defineConfig, globalIgnores } from "eslint/config"
import nextVitals from "eslint-config-next/core-web-vitals"
import nextTs from "eslint-config-next/typescript"

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Regla nueva del React Compiler: los formularios del admin sincronizan estado
    // desde el resultado de la acción dentro de un efecto. Funciona bien; se deja
    // como aviso para refactorizar con calma sin bloquear el lint.
    rules: { "react-hooks/set-state-in-effect": "warn" },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "node_modules/**"]),
])
