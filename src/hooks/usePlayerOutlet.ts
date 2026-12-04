import { useOutletContext } from 'react-router-dom'
import type { PlayerDataOutlet } from '../types'

/**
 * Access the player snapshot loaded by RequireAuth. Protected pages only render
 * after the profile and progress are available.
 */
export function usePlayerOutlet(): PlayerDataOutlet {
  return useOutletContext<PlayerDataOutlet>()
}
