import { describe, expect, it } from 'vitest'
import { parseBackup } from './backup'
import { clearAll, dumpAll, getProfile, listLogs, restoreAll, saveLog, saveProfile, saveTemplate, setValue } from './db'
import type { WorkoutLog } from '../types'

const log: WorkoutLog = { id: 'b1', kind: 'seance', name: 'x', startedAt: 1, endedAt: 2, durationSec: 60, items: [], volume: 0, setsDone: 1 }

describe('sauvegarde', () => {
  it('exporte puis réimporte toutes les données', async () => {
    await clearAll()
    await saveProfile({ name: 'Alex', goal: 'forme', level: 'debutant', equipment: [], daysPerWeek: 3, createdAt: 1 })
    await saveTemplate({ id: 't1', name: 'Ma séance', items: [], source: 'custom', createdAt: 1 } as never)
    await saveLog(log)
    await setValue('active', { en: 'cours' })
    const dump = await dumpAll()
    expect(dump.kv.active).toBeUndefined()
    const text = JSON.stringify(dump)
    await clearAll()
    expect(await getProfile()).toBeUndefined()
    const parsed = parseBackup(text)
    expect(typeof parsed).not.toBe('string')
    await restoreAll(parsed as Exclude<typeof parsed, string>)
    expect((await getProfile())?.name).toBe('Alex')
    expect((await listLogs()).map((l) => l.id)).toEqual(['b1'])
  })

  it('refuse les fichiers invalides', () => {
    expect(parseBackup('pas du json')).toMatch(/JSON/)
    expect(parseBackup('{"app":"autre"}')).toMatch(/pas une sauvegarde/)
    expect(parseBackup('{"app":"elan","version":2}')).toMatch(/plus récente/)
    expect(parseBackup('{"app":"elan","version":1,"kv":{},"templates":[],"logs":[]}')).toMatch(/profil/)
    expect(parseBackup('{"app":"elan","version":1,"kv":{"profile":{"name":"A"}},"templates":[],"logs":[{"id":3}]}')).toMatch(/abîmée/)
  })
})
