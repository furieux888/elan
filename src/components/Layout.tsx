import { ChartNoAxesColumn, Dumbbell, House, ListChecks, UserRound } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { cx } from './ui'

const TABS = [
  { to: '/', label: 'Accueil', icon: House, end: true },
  { to: '/seances', label: 'Séances', icon: ListChecks },
  { to: '/exercices', label: 'Exercices', icon: Dumbbell },
  { to: '/progres', label: 'Progrès', icon: ChartNoAxesColumn },
  { to: '/profil', label: 'Profil', icon: UserRound },
]

export function Layout() {
  return (
    <div className="mx-auto min-h-dvh max-w-lg">
      <main className="pb-28">
        <Outlet />
      </main>
      <nav aria-label="Navigation principale" className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-md">
        <ul className="mx-auto flex max-w-lg">
          {TABS.map(({ to, label, icon: Icon, end }) => (
            <li key={to} className="flex-1">
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cx('flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-bold transition', isActive ? 'text-primary-ink' : 'text-muted')
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={cx('flex h-8 w-14 items-center justify-center rounded-full transition', isActive && 'bg-primary/15')}>
                      <Icon className="size-6" strokeWidth={isActive ? 2.6 : 2} />
                    </span>
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
