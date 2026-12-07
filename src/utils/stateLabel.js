import { STATES_LIST } from '../constants/states'

// DB state values vary in case/plural ('Karnatakas', 'karnatakas', 'open_states'); match case-insensitively
// to the readable label ('Karnataka', 'Open States'), falling back to a cleaned-up version of the raw value.
export const stateLabel = (v) => {
  const raw = String(v || '')
  const hit = STATES_LIST.find(s => String(s.value).toLowerCase() === raw.toLowerCase())
  if (hit) return hit.label
  return raw.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}
