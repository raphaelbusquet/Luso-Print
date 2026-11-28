import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

// Pergunta ao banco (função is_admin, tabela `admins`) se o utilizador atual é admin.
// O bloqueio real está nas políticas RLS; isto só decide o que mostrar.
export function useIsAdmin(userId: string | null | undefined) {
  const [isAdmin, setIsAdmin] = useState(false)
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    let alive = true
    if (!userId) {
      setIsAdmin(false)
      setChecked(true)
      return
    }
    setChecked(false)
    supabase.rpc('is_admin').then(({ data, error }) => {
      if (!alive) return
      setIsAdmin(!error && data === true)
      setChecked(true)
    })
    return () => { alive = false }
  }, [userId])

  return { isAdmin, checked }
}
