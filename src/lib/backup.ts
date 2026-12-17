import type { Backup } from './db'

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Vérifie qu'un fichier est bien une sauvegarde Élan. Renvoie la sauvegarde ou un message d'erreur. */
export function parseBackup(text: string): Backup | string {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return 'Ce fichier n’est pas lisible (JSON invalide).'
  }
  if (!isObj(data) || data.app !== 'elan') return 'Ce fichier n’est pas une sauvegarde Élan.'
  if (data.version !== 1) return 'Cette sauvegarde vient d’une version d’Élan plus récente. Mets l’appli à jour.'
  if (!isObj(data.kv) || !Array.isArray(data.templates) || !Array.isArray(data.logs)) return 'Sauvegarde incomplète ou abîmée.'
  const profile = data.kv.profile
  if (!isObj(profile) || typeof profile.name !== 'string') return 'Sauvegarde sans profil : impossible de l’importer.'
  const okTpl = data.templates.every((t) => isObj(t) && typeof t.id === 'string' && Array.isArray(t.items))
  const okLogs = data.logs.every((l) => isObj(l) && typeof l.id === 'string' && typeof l.startedAt === 'number' && Array.isArray(l.items))
  if (!okTpl || !okLogs) return 'Sauvegarde incomplète ou abîmée.'
  return data as unknown as Backup
}

export function backupFileName(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `elan-sauvegarde-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`
}

export function downloadJson(data: unknown, name: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
