import type { ChallengeState } from './motivation'
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { ActiveSession, Profile, Program, Settings, WorkoutLog, WorkoutTemplate } from '../types'

interface ElanDB extends DBSchema {
  kv: { key: string; value: unknown }
  templates: { key: string; value: WorkoutTemplate }
  logs: { key: string; value: WorkoutLog; indexes: { startedAt: number } }
}

let dbPromise: Promise<IDBPDatabase<ElanDB>> | null = null

export function getDB(): Promise<IDBPDatabase<ElanDB>> {
  dbPromise ??= openDB<ElanDB>('elan', 1, {
    upgrade(db) {
      db.createObjectStore('kv')
      db.createObjectStore('templates', { keyPath: 'id' })
      const logs = db.createObjectStore('logs', { keyPath: 'id' })
      logs.createIndex('startedAt', 'startedAt')
    },
  })
  return dbPromise
}

// ── Notification des changements (pour rafraîchir l'interface) ──
const listeners = new Set<() => void>()
export function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
function notify() {
  listeners.forEach((fn) => fn())
}

// ── Clé / valeur ──
async function kvGet<T>(key: string): Promise<T | undefined> {
  return (await (await getDB()).get('kv', key)) as T | undefined
}
async function kvSet(key: string, value: unknown, silent = false) {
  await (await getDB()).put('kv', value, key)
  if (!silent) notify()
}
async function kvDelete(key: string) {
  await (await getDB()).delete('kv', key)
  notify()
}

/** Accès générique aux petites données (chronomètre cardio, défis…). */
export const getValue = kvGet
export const setValue = (key: string, value: unknown) => kvSet(key, value)
export const deleteValue = kvDelete

export const DEFAULT_SETTINGS: Settings = { theme: 'dark', unit: 'kg', sound: true, vibration: true }

export const getProfile = () => kvGet<Profile>('profile')
export const saveProfile = (p: Profile) => kvSet('profile', p)

export async function getSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...((await kvGet<Partial<Settings>>('settings')) ?? {}) }
}
export const saveSettings = (s: Settings) => kvSet('settings', s)

export const getProgram = () => kvGet<Program>('program')
export const saveProgram = (p: Program) => kvSet('program', p)
export const getChallenges = async () => (await kvGet<ChallengeState[]>('challenges')) ?? []
export const saveChallenges = (list: ChallengeState[]) => kvSet('challenges', list)

export const getActive = () => kvGet<ActiveSession>('active')
/** Sauvegarde silencieuse : appelée à chaque action pendant une séance. */
export const saveActive = (s: ActiveSession) => kvSet('active', s, true)
export const clearActive = () => kvDelete('active')

// ── Séances (modèles) ──
export async function listTemplates(): Promise<WorkoutTemplate[]> {
  const all = await (await getDB()).getAll('templates')
  return all.sort((a, b) => a.createdAt - b.createdAt)
}
export async function getTemplate(id: string) {
  return (await getDB()).get('templates', id)
}
export async function saveTemplate(t: WorkoutTemplate) {
  await (await getDB()).put('templates', t)
  notify()
}
export async function deleteTemplate(id: string) {
  await (await getDB()).delete('templates', id)
  notify()
}

/** Remplace le programme et ses séances générées (les séances perso sont conservées). */
export async function replaceProgram(program: Program, templates: WorkoutTemplate[]) {
  const db = await getDB()
  const tx = db.transaction(['templates', 'kv'], 'readwrite')
  const store = tx.objectStore('templates')
  const old = await store.getAll()
  for (const t of old) if (t.source === 'program') await store.delete(t.id)
  for (const t of templates) await store.put(t)
  await tx.objectStore('kv').put(program, 'program')
  await tx.done
  notify()
}

// ── Historique ──
export async function listLogs(): Promise<WorkoutLog[]> {
  const all = await (await getDB()).getAllFromIndex('logs', 'startedAt')
  return all.reverse()
}
export async function getLog(id: string) {
  return (await getDB()).get('logs', id)
}
export async function saveLog(l: WorkoutLog) {
  await (await getDB()).put('logs', l)
  notify()
}
export async function deleteLog(id: string) {
  await (await getDB()).delete('logs', id)
  notify()
}

// ── Sauvegarde complète ──

/** Données en cours (séance, chronos) : non exportées. */
const TRANSIENT_KEYS = ['active', 'stopwatch', 'interval']

export interface Backup {
  app: 'elan'
  version: 1
  exportedAt: number
  kv: Record<string, unknown>
  templates: WorkoutTemplate[]
  logs: WorkoutLog[]
}

export async function dumpAll(): Promise<Backup> {
  const db = await getDB()
  const keys = (await db.getAllKeys('kv')).filter((k) => !TRANSIENT_KEYS.includes(k))
  const kv: Record<string, unknown> = {}
  for (const k of keys) kv[k] = await db.get('kv', k)
  return { app: 'elan', version: 1, exportedAt: Date.now(), kv, templates: await db.getAll('templates'), logs: await db.getAll('logs') }
}

/** Remplace toutes les données par celles de la sauvegarde. */
export async function restoreAll(b: Backup) {
  const db = await getDB()
  const tx = db.transaction(['kv', 'templates', 'logs'], 'readwrite')
  await Promise.all([tx.objectStore('kv').clear(), tx.objectStore('templates').clear(), tx.objectStore('logs').clear()])
  for (const [k, v] of Object.entries(b.kv)) await tx.objectStore('kv').put(v, k)
  for (const t of b.templates) await tx.objectStore('templates').put(t)
  for (const l of b.logs) await tx.objectStore('logs').put(l)
  await tx.done
  notify()
}

export async function clearAll() {
  const db = await getDB()
  const tx = db.transaction(['kv', 'templates', 'logs'], 'readwrite')
  await Promise.all([tx.objectStore('kv').clear(), tx.objectStore('templates').clear(), tx.objectStore('logs').clear()])
  await tx.done
  notify()
}
