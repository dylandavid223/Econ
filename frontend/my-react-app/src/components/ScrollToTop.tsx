import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Restores the scroll position on navigation - without this every route
 * change keeps the previous page's scroll offset.
 */
export default function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return null
}
