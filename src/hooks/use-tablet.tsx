import * as React from "react"

const TABLET_MIN_WIDTH = 768
const TABLET_MAX_WIDTH = 1024

export function useIsTablet() {
  // Initialiser avec false au lieu de undefined pour éviter les erreurs de rendu
  const [isTablet, setIsTablet] = React.useState<boolean>(() => {
    // Vérifier si window existe (SSR safe)
    if (typeof window !== 'undefined') {
      return window.innerWidth >= TABLET_MIN_WIDTH && window.innerWidth <= TABLET_MAX_WIDTH
    }
    return false
  })

  React.useEffect(() => {
    // Double vérification pour la sécurité
    if (typeof window === 'undefined') return

    const mql = window.matchMedia(`(min-width: ${TABLET_MIN_WIDTH}px) and (max-width: ${TABLET_MAX_WIDTH}px)`)
    const onChange = () => {
      setIsTablet(window.innerWidth >= TABLET_MIN_WIDTH && window.innerWidth <= TABLET_MAX_WIDTH)
    }
    
    // Définir l'état initial
    setIsTablet(window.innerWidth >= TABLET_MIN_WIDTH && window.innerWidth <= TABLET_MAX_WIDTH)
    
    // Utiliser la nouvelle API si disponible, sinon fallback
    if (mql.addEventListener) {
      mql.addEventListener("change", onChange)
      return () => mql.removeEventListener("change", onChange)
    } else {
      // Fallback pour anciens navigateurs
      mql.addListener(onChange)
      return () => mql.removeListener(onChange)
    }
  }, [])

  return isTablet
}
