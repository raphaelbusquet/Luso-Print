import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { supabase } from './supabase'

// Voltar ao sítio certo depois do login com Google. Se o Supabase não aceitar o redirectTo pedido, ele
// devolve para a página inicial; a app de filamentos marca antes para onde quer voltar e este hook leva
// lá. O login normal do site não marca nada, por isso continua a voltar para a página inicial.
const KEY = 'lp_auth_return'
const TTL = 15 * 60 * 1000

export function rememberAuthReturn(path: string) {
  try { localStorage.setItem(KEY, JSON.stringify({ path, at: Date.now() })) } catch { /* modo privado */ }
}

function readReturn(): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { path?: string; at?: number } | null
    if (!v?.path || !v.at || Date.now() - v.at > TTL || !v.path.startsWith('/')) { localStorage.removeItem(KEY); return null }
    return v.path
  } catch { return null }
}

export function useAuthReturn() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    const path = readReturn()
    if (!path) return
    if (pathname === path) { localStorage.removeItem(KEY); return }
    if (pathname !== '/') return
    let alive = true
    // getSession espera o Supabase acabar de ler o código do Google no URL.
    supabase.auth.getSession().then(({ data }) => {
      if (!alive || !data.session) return
      localStorage.removeItem(KEY)
      navigate(path, { replace: true })
    })
    return () => { alive = false }
  }, [pathname, navigate])
}
