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

export default function App() {
  return (
    <HashRouter>
      <FeedbackProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            {/* Phase suivante : statistiques détaillées */}
            <Route path="statistiques" element={<ComingSoon kind="stats" />} />
            <Route path="parties" element={<Rounds />} />
            <Route path="parties/:id" element={<RoundDetail />} />
            <Route path="parties/:id/modifier" element={<RoundEntry />} />
            <Route path="nouvelle-partie" element={<RoundEntry />} />
            <Route path="parcours" element={<Courses />} />
            <Route path="parcours/nouveau" element={<CourseForm />} />
            <Route path="parcours/:id" element={<CourseForm />} />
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
