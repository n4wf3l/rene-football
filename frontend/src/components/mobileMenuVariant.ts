import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

/** Which full-screen mobile menu to show: `?menu=1|2|3`, remembered in localStorage. */
export type MobileMenuVariant = 1 | 2 | 3
const STORAGE_KEY = 'rf_menu_variant'

export function useMobileMenuVariant(): MobileMenuVariant {
  const location = useLocation()
  const [variant, setVariant] = useState<MobileMenuVariant>(() => {
    const asked = Number(new URLSearchParams(location.search).get('menu'))
    if (asked === 1 || asked === 2 || asked === 3) return asked
    try {
      const v = Number(localStorage.getItem(STORAGE_KEY))
      return v === 2 || v === 3 ? v : 1
    } catch {
      return 1
    }
  })
  useEffect(() => {
    const v = Number(new URLSearchParams(location.search).get('menu'))
    if (v === 1 || v === 2 || v === 3) {
      setVariant(v)
      try { localStorage.setItem(STORAGE_KEY, String(v)) } catch { /* private mode */ }
    }
  }, [location.search])
  return variant
}
