import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react'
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

export function AppProvider({ children }: { children: ReactNode }) {
  const data = useDb(loadAll)
  const settings = data?.settings ?? DEFAULT_SETTINGS

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', settings.theme === 'dark')
    root.style.colorScheme = settings.theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', settings.theme === 'dark' ? '#0D0E12' : '#F6F5F2')
  }, [settings.theme])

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
