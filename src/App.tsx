import { useEffect, type ReactNode } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Cardio } from './pages/Cardio'
import { ChallengePage } from './pages/ChallengePage'
import { Celebration } from './pages/Celebration'
import { IntervalRunner } from './pages/IntervalRunner'
import { ExerciseDetail } from './pages/ExerciseDetail'
import { Exercises } from './pages/Exercises'
import { Home } from './pages/Home'
import { LogDetail } from './pages/LogDetail'
import { Onboarding } from './pages/Onboarding'
import { ProfilePage } from './pages/ProfilePage'
import { Progress } from './pages/Progress'
import { Rewards } from './pages/Rewards'
import { SettingsPage } from './pages/SettingsPage'
import { Sessions } from './pages/Sessions'
import { TemplateDetail } from './pages/TemplateDetail'
import { TemplateEditor } from './pages/TemplateEditor'
import { Workout } from './pages/Workout'
import { AppProvider, useApp } from './store/AppContext'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function RequireProfile({ children }: { children: ReactNode }) {
  const { profile } = useApp()
  if (!profile) return <Navigate to="/bienvenue" replace />
  return children
}

function AppRoutes() {
  const { ready, profile } = useApp()
  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="text-energy animate-pulse-soft text-5xl font-black">Élan</div>
      </div>
    )
  }
  return (
    <Routes>
      <Route path="/bienvenue" element={profile ? <Navigate to="/" replace /> : <Onboarding />} />
      <Route
        path="/profil/modifier"
        element={
          <RequireProfile>
            <Onboarding edit />
          </RequireProfile>
        }
      />
      <Route
        path="/entrainement"
        element={
          <RequireProfile>
            <Workout />
          </RequireProfile>
        }
      />
      <Route
        path="/cardio/intervalles"
        element={
          <RequireProfile>
            <IntervalRunner />
          </RequireProfile>
        }
      />
      <Route
        path="/bravo/:id"
        element={
          <RequireProfile>
            <Celebration />
          </RequireProfile>
        }
      />
      <Route
        element={
          <RequireProfile>
            <Layout />
          </RequireProfile>
        }
      >
        <Route index element={<Home />} />
        <Route path="seances" element={<Sessions />} />
        <Route path="seances/nouvelle" element={<TemplateEditor />} />
        <Route path="seances/:id" element={<TemplateDetail />} />
        <Route path="seances/:id/modifier" element={<TemplateEditor />} />
        <Route path="cardio" element={<Cardio />} />
        <Route path="exercices" element={<Exercises />} />
        <Route path="exercices/:id" element={<ExerciseDetail />} />
        <Route path="progres" element={<Progress />} />
        <Route path="historique/:id" element={<LogDetail />} />
        <Route path="profil" element={<ProfilePage />} />
        <Route path="recompenses" element={<Rewards />} />
        <Route path="reglages" element={<SettingsPage />} />
        <Route path="defis/:id" element={<ChallengePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AppProvider>
      <HashRouter>
        <ScrollToTop />
        <AppRoutes />
      </HashRouter>
    </AppProvider>
  )
}
