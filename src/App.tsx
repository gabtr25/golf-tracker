import { lazy, Suspense, type ReactNode } from 'react'
import { HashRouter, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { FeedbackProvider } from './components/feedback'
import { Home } from './pages/Home'
import { ComingSoon } from './pages/ComingSoon'
import { Courses } from './pages/Courses'
import { CourseForm } from './pages/CourseForm'
import { RoundEntry } from './pages/RoundEntry'
import { Rounds } from './pages/Rounds'
import { RoundDetail } from './pages/RoundDetail'
import { Settings } from './pages/Settings'
import { t } from './i18n/fr'

// Statistiques : chargées à la demande (avec Recharts) pour garder l'Accueil léger.
const Stats = lazy(() => import('./pages/Stats').then((m) => ({ default: m.Stats })))
const CourseStats = lazy(() => import('./pages/CourseStats').then((m) => ({ default: m.CourseStats })))

const Lazy = ({ children }: { children: ReactNode }) => (
  <Suspense fallback={<p className="text-ink-2">{t.common.loading}</p>}>{children}</Suspense>
)

export default function App() {
  return (
    <HashRouter>
      <FeedbackProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route
              path="statistiques"
              element={
                <Lazy>
                  <Stats />
                </Lazy>
              }
            />
            <Route path="parties" element={<Rounds />} />
            <Route path="parties/:id" element={<RoundDetail />} />
            <Route path="parties/:id/modifier" element={<RoundEntry />} />
            <Route path="nouvelle-partie" element={<RoundEntry />} />
            <Route path="parcours" element={<Courses />} />
            <Route path="parcours/nouveau" element={<CourseForm />} />
            <Route path="parcours/:id" element={<CourseForm />} />
            <Route
              path="parcours/:id/stats"
              element={
                <Lazy>
                  <CourseStats />
                </Lazy>
              }
            />
            {/* Phase suivante : bilan de saison */}
            <Route path="bilan" element={<ComingSoon kind="season" />} />
            <Route path="reglages" element={<Settings />} />
            <Route path="*" element={<Home />} />
          </Route>
        </Routes>
      </FeedbackProvider>
    </HashRouter>
  )
}
