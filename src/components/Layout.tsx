import { NavLink, Outlet } from 'react-router'
import { Icon, type IconName } from './Icon'
import { UpdateBanner } from './UpdateBanner'
import { t } from '../i18n/fr'

interface NavItem {
  to: string
  label: string
  icon: IconName
  mobile: boolean
}

const items: NavItem[] = [
  { to: '/', label: t.nav.home, icon: 'home', mobile: true },
  { to: '/statistiques', label: t.nav.stats, icon: 'stats', mobile: false },
  { to: '/parties', label: t.nav.rounds, icon: 'rounds', mobile: true },
  { to: '/parcours', label: t.nav.courses, icon: 'flag', mobile: true },
  { to: '/bilan', label: t.nav.season, icon: 'trophy', mobile: false },
  { to: '/reglages', label: t.nav.settings, icon: 'settings', mobile: true },
]

export function Layout() {
  return (
    <div className="min-h-screen md:flex">
      {/* Barre latérale — ordinateur / tablette */}
      <aside className="sticky top-0 hidden h-screen w-[240px] shrink-0 flex-col bg-green-dark text-white md:flex">
        <div className="flex items-center gap-3 px-6 pt-7 pb-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green text-yellow">
            <Icon name="flag" size={24} />
          </div>
          <div className="font-display text-[1.15rem] leading-tight font-bold">{t.app.name}</div>
        </div>
        <nav aria-label={t.nav.mainMenu} className="flex flex-col gap-1 px-3">
          {items.map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              end={it.to === '/'}
              className={({ isActive }) =>
                `flex min-h-12 items-center gap-3 rounded-xl px-4 font-semibold transition-colors ${
                  isActive ? 'bg-green text-white' : 'text-on-green hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon name={it.icon} className={isActive ? 'text-yellow' : ''} />
                  {it.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto px-6 pb-6 text-sm text-on-green">{t.app.tagline}</div>
      </aside>

      {/* Contenu */}
      <main className="min-w-0 flex-1 px-4 pt-6 pb-28 md:px-10 md:pt-10 md:pb-12">
        <div className="mx-auto max-w-[1200px]">
          <Outlet />
        </div>
      </main>

      <UpdateBanner />

      {/* Barre d'onglets — mobile */}
      <nav
        aria-label={t.nav.mainMenu}
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-white/10 bg-green-dark pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {items
          .filter((it) => it.mobile)
          .map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              end={it.to === '/'}
              className={({ isActive }) =>
                `flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-[0.8rem] font-semibold ${
                  isActive ? 'text-yellow' : 'text-on-green'
                }`
              }
            >
              <Icon name={it.icon} size={24} />
              {it.label}
            </NavLink>
          ))}
      </nav>
    </div>
  )
}
