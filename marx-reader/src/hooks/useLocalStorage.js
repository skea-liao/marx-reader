import { useState, useEffect, useRef } from 'react'

export function useLocalStorage(key, initialValue) {
  const initial = useRef(initialValue)
  const [value, setValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key)
      if (!item) return initial.current
      const parsed = JSON.parse(item)
      if (Array.isArray(initial.current) && !Array.isArray(parsed)) return initial.current
      return parsed
    } catch {
      return initial.current
    }
  })

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // ignore storage errors
    }
  }, [key, value])

  return [value, setValue]
}
