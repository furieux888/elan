import { Check, ChevronLeft } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, cx, IconButton, SafetyNote } from '../components/ui'
import { replaceProgram, saveProfile } from '../lib/db'
import { generateProgram } from '../lib/generator'
import { ALL_EQUIPMENT, EQUIPMENT, equipmentText, GOALS, isGym, LEVELS, WEEKDAYS } from '../lib/labels'
import { DAY_PATTERNS } from '../lib/generator'
import { useApp } from '../store/AppContext'
import type { Equipment, Goal, Level, Profile } from '../types'

const STEPS = ['Prénom', 'Objectif', 'Niveau', 'Matériel', 'Jours', 'C’est parti'] as const

function OptionCard({ selected, onClick, emoji, title, desc }: { selected: boolean; onClick: () => void; emoji?: string; title: string; desc?: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cx(
        'flex w-full items-center gap-4 rounded-3xl border-2 p-4 text-left transition active:scale-[0.98]',
        selected ? 'border-primary bg-primary/10' : 'border-transparent bg-surface',
      )}
    >
      {emoji && <span className="text-3xl">{emoji}</span>}
      <span className="flex-1">
        <span className="block text-lg font-extrabold">{title}</span>
        {desc && <span className="block text-sm text-muted">{desc}</span>}
      </span>
      <span className={cx('flex size-7 items-center justify-center rounded-full border-2', selected ? 'border-primary bg-primary text-on-primary' : 'border-line')}>
        {selected && <Check className="size-4" strokeWidth={3} />}
      </span>
    </button>
  )
}

export function Onboarding({ edit }: { edit?: boolean }) {
  const { profile } = useApp()
  const nav = useNavigate()
  const [step, setStep] = useState(0)
  const [name, setName] = useState(edit ? (profile?.name ?? '') : '')
  const [goal, setGoal] = useState<Goal | null>(edit ? (profile?.goal ?? null) : null)
  const [level, setLevel] = useState<Level | null>(edit ? (profile?.level ?? null) : null)
  const [equipment, setEquipment] = useState<Equipment[]>(edit ? (profile?.equipment ?? []) : [])
  const [days, setDays] = useState<number>(edit ? (profile?.daysPerWeek ?? 3) : 3)
  const [ack, setAck] = useState(!!edit)
  const [saving, setSaving] = useState(false)

  const canNext = [name.trim().length > 0, goal !== null, level !== null, true, days >= 1, ack][step]

  const toggleEq = (q: Equipment) => setEquipment((cur) => (cur.includes(q) ? cur.filter((x) => x !== q) : [...cur, q]))

  const finish = async () => {
    if (!goal || !level) return
    setSaving(true)
    const p: Profile = {
      name: name.trim(),
      goal,
      level,
      equipment,
      daysPerWeek: days,
      createdAt: profile?.createdAt ?? Date.now(),
    }
    const programChanged =
      !edit ||
      !profile ||
      profile.goal !== goal ||
      profile.level !== level ||
      profile.daysPerWeek !== days ||
      [...profile.equipment].sort().join() !== [...equipment].sort().join()
    if (programChanged) {
      const { program, templates } = generateProgram(p)
      await replaceProgram(program, templates)
    }
    await saveProfile(p)
    nav(edit ? '/profil' : '/', { replace: true })
  }

  const next = () => (step < STEPS.length - 1 ? setStep(step + 1) : finish())

  const recommended = level === 'debutant' ? '2 ou 3' : level === 'avance' ? '4 ou 5' : '3 ou 4'

  return (
    <div className="pt-safe mx-auto flex min-h-dvh max-w-lg flex-col">
      <div className="flex items-center gap-3 px-4 pt-4">
        {step > 0 || edit ? (
          <IconButton label="Retour" onClick={() => (step > 0 ? setStep(step - 1) : nav(-1))}>
            <ChevronLeft className="size-6" />
          </IconButton>
        ) : (
          <div className="size-12" />
        )}
        <div className="flex flex-1 gap-1.5" aria-label={`Étape ${step + 1} sur ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <div key={s} className={cx('h-2 flex-1 rounded-full transition-colors', i <= step ? 'bg-primary' : 'bg-surface-2')} />
          ))}
        </div>
      </div>

      <div key={step} className="animate-fade-up flex-1 px-5 pt-6 pb-4">
        {step === 0 && (
          <>
            {!edit && (
              <div className="mb-6">
                <div className="text-energy text-5xl font-black tracking-tight">Élan</div>
                <p className="mt-1 text-lg text-muted">Ton coach de poche, sans compte, qui marche même hors connexion.</p>
              </div>
            )}
            <h1 className="text-3xl font-extrabold">Comment tu t’appelles ?</h1>
            <label htmlFor="name" className="mt-2 block text-muted">
              Ton prénom, pour t’encourager.
            </label>
            <input
              id="name"
              autoFocus={!edit}
              value={name}
              maxLength={30}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && canNext && next()}
              placeholder="Ton prénom"
              autoComplete="given-name"
              className="mt-6 w-full rounded-2xl border-2 border-line bg-surface px-5 py-4 text-2xl font-bold outline-none focus:border-primary focus-visible:outline-none"
            />
          </>
        )}

        {step === 1 && (
          <>
            <h1 className="text-3xl font-extrabold">Ton objectif principal</h1>
            <p className="mt-2 text-muted">Ton programme sera construit autour.</p>
            <div className="stagger mt-6 flex flex-col gap-3" role="radiogroup">
              {(Object.keys(GOALS) as Goal[]).map((g) => (
                <OptionCard key={g} selected={goal === g} onClick={() => setGoal(g)} emoji={GOALS[g].emoji} title={GOALS[g].label} desc={GOALS[g].desc} />
              ))}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h1 className="text-3xl font-extrabold">Ton niveau</h1>
            <p className="mt-2 text-muted">Sois honnête : on progresse mieux en partant du bon niveau.</p>
            <div className="stagger mt-6 flex flex-col gap-3" role="radiogroup">
              {(Object.keys(LEVELS) as Level[]).map((l, i) => (
                <OptionCard key={l} selected={level === l} onClick={() => setLevel(l)} emoji={['🌱', '🔥', '🚀'][i]} title={LEVELS[l].label} desc={LEVELS[l].desc} />
              ))}
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1 className="text-3xl font-extrabold">Ton matériel</h1>
            <p className="mt-2 text-muted">Tu vas en salle ? Un seul appui suffit. Sinon, coche ce que tu as. Sans rien, on s’entraîne au poids du corps.</p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                aria-pressed={equipment.length === 0}
                onClick={() => setEquipment([])}
                className={cx(
                  'col-span-2 flex min-h-16 items-center gap-3 rounded-2xl border-2 px-4 text-left font-bold transition active:scale-[0.98]',
                  equipment.length === 0 ? 'border-primary bg-primary/10' : 'border-transparent bg-surface',
                )}
              >
                <span className="text-2xl">🤸</span> Aucun : poids du corps
              </button>
              <button
                type="button"
                aria-pressed={isGym(equipment)}
                onClick={() => setEquipment(isGym(equipment) ? [] : [...ALL_EQUIPMENT])}
                className={cx(
                  'col-span-2 flex min-h-16 items-center gap-3 rounded-2xl border-2 px-4 text-left font-bold transition active:scale-[0.98]',
                  isGym(equipment) ? 'border-primary bg-primary/10' : 'border-transparent bg-surface',
                )}
              >
                <span className="text-2xl">🏟️</span>
                <span>
                  <span className="block">Je vais en salle de sport</span>
                  <span className="block text-sm font-semibold text-muted">Tout le matériel est à disposition</span>
                </span>
              </button>
              {(Object.keys(EQUIPMENT) as Equipment[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  aria-pressed={equipment.includes(q)}
                  onClick={() => toggleEq(q)}
                  className={cx(
                    'flex min-h-16 items-center gap-2 rounded-2xl border-2 px-3 text-left font-bold transition active:scale-[0.98]',
                    equipment.includes(q) ? 'border-primary bg-primary/10' : 'border-transparent bg-surface',
                  )}
                >
                  <span className="text-2xl">{EQUIPMENT[q].emoji}</span>
                  <span className="leading-tight">{EQUIPMENT[q].label}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h1 className="text-3xl font-extrabold">Combien de jours par semaine ?</h1>
            <p className="mt-2 text-muted">Conseillé pour ton niveau : {recommended} jours. Les autres jours sont du repos, et le repos fait partie du progrès.</p>
            <div className="mt-6 grid grid-cols-3 gap-3" role="radiogroup">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={days === n}
                  onClick={() => setDays(n)}
                  className={cx(
                    'flex h-20 flex-col items-center justify-center rounded-2xl border-2 transition active:scale-95',
                    days === n ? 'border-primary bg-primary/10' : 'border-transparent bg-surface',
                  )}
                >
                  <span className="text-3xl font-black">{n}</span>
                  <span className="text-xs font-semibold text-muted">{n > 1 ? 'jours' : 'jour'}</span>
                </button>
              ))}
            </div>
            <div className="mt-6 rounded-2xl bg-surface p-4">
              <div className="mb-2 text-sm font-bold text-muted">Ta semaine type</div>
              <div className="flex gap-1.5">
                {WEEKDAYS.map((d, i) => {
                  const on = DAY_PATTERNS[days].includes(i)
                  return (
                    <div key={d} className="flex flex-1 flex-col items-center gap-1">
                      <div className={cx('flex size-10 items-center justify-center rounded-full text-sm font-black', on ? 'bg-energy text-on-primary' : 'bg-surface-2 text-muted')}>
                        {d.slice(0, 1)}
                      </div>
                      <span className="text-[10px] text-muted">{on ? 'Sport' : 'Repos'}</span>
                    </div>
                  )
                })}
              </div>
              <p className="mt-2 text-xs text-muted">Tu pourras changer les jours plus tard.</p>
            </div>
          </>
        )}

        {step === 5 && (
          <>
            <h1 className="text-3xl font-extrabold">{edit ? 'On enregistre ?' : `On y va, ${name.trim()} ?`}</h1>
            <div className="mt-6 space-y-2 rounded-3xl bg-surface p-4 text-base">
              <p>
                <span className="text-muted">Objectif : </span>
                <strong>{goal && GOALS[goal].label}</strong>
              </p>
              <p>
                <span className="text-muted">Niveau : </span>
                <strong>{level && LEVELS[level].label}</strong>
              </p>
              <p>
                <span className="text-muted">Matériel : </span>
                <strong>{equipmentText(equipment)}</strong>
              </p>
              <p>
                <span className="text-muted">Rythme : </span>
                <strong>{days} séance{days > 1 ? 's' : ''} par semaine</strong>
              </p>
            </div>
            {edit && <p className="mt-3 text-sm text-muted">Si tu as changé l’objectif, le niveau, le matériel ou le rythme, ton programme sera recalculé. Tes séances perso et ton historique sont conservés.</p>}
            <SafetyNote className="mt-5" />
            {!edit && (
              <label className="mt-4 flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl bg-surface p-4">
                <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="size-6 accent-[var(--primary)]" />
                <span className="font-semibold">J’ai compris : je m’arrête en cas de douleur.</span>
              </label>
            )}
          </>
        )}
      </div>

      <div className="pb-safe sticky bottom-0 bg-bg px-5 pt-2 pb-5">
        <Button size="xl" block disabled={!canNext || saving} onClick={next}>
          {step < STEPS.length - 1 ? 'Continuer' : edit ? 'Enregistrer' : 'Créer mon programme 🚀'}
        </Button>
      </div>
    </div>
  )
}
