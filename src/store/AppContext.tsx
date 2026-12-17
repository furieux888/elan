import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { DEFAULT_SETTINGS, getProfile, getProgram, getSettings, saveSettings } from '../lib/db'
import { useDb } from '../lib/hooks'
import type { Profile, Program, Settings } from '../types'

interface AppState {
  ready: boolean
  profile: Profile | undefined
  settings: Settings
  program: Program | undefined
  updateSettings: (patch: Partial<Settings>) => Promise<void>
}

const Ctx = createContext<AppState | null>(null)

const loadAll = async () => {
  const [profile, settings, program] = await Promise.all([getProfile(), getSettings(), getProgram()])
  return { profile, settings, program }
}

function usePrefersDark(): boolean {
  const query = '(prefers-color-scheme: dark)'
  const [dark, setDark] = useState(() => window.matchMedia?.(query).matches ?? true)
  useEffect(() => {
    const mq = window.matchMedia?.(query)
    if (!mq) return
    const on = () => setDark(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return dark
}

export function AppProvider({ children }: { children: ReactNode }) {
  const data = useDb(loadAll)
  const settings = data?.settings ?? DEFAULT_SETTINGS

  const prefersDark = usePrefersDark()
  const resolved = settings.theme === 'system' ? (prefersDark ? 'dark' : 'light') : settings.theme

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', resolved === 'dark')
    root.style.colorScheme = resolved
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#0D0E12' : '#F6F5F2')
    try {
      localStorage.setItem('elan-theme', resolved) // lu au démarrage pour éviter un flash de la mauvaise couleur
    } catch {
      /* stockage indisponible */
    }
  }, [resolved])

  const value = useMemo<AppState>(
    () => ({
      ready: data !== undefined,
      profile: data?.profile,
      settings,
      program: data?.program,
      updateSettings: async (patch) => saveSettings({ ...settings, ...patch }),
    }),
    [data, settings],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp(): AppState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp hors AppProvider')
  return v
}
