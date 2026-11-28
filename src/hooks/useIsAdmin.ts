import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

// Pergunta ao banco se a conta atual está na tabela `admins` (função is_admin_account).
// Isto só decide o que mostrar: o acesso aos dados exige também o código de 6 dígitos (aal2),
// verificado pelas políticas RLS através de is_admin().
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
    supabase.rpc('is_admin_account').then(({ data, error }) => {
      if (!alive) return
      setIsAdmin(!error && data === true)
      setChecked(true)
    })
    return () => { alive = false }
  }, [userId])

  return { isAdmin, checked }
}
