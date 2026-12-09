import { PageHeader, EmptyState, ButtonLink } from '../components/ui'
import { t } from '../i18n/fr'

/** Pages réservées aux prochaines phases (Statistiques, Bilan de saison). */
export function ComingSoon({ kind }: { kind: 'stats' | 'season' }) {
  // 'stats' n'est plus utilisé depuis la phase 2 (page Statistiques), conservé pour réutilisation.
  const title = kind === 'stats' ? t.nav.stats : t.nav.season
  return (
    <>
      <PageHeader title={title} />
      <EmptyState
        icon={kind === 'stats' ? 'stats' : 'trophy'}
        title={t.comingSoon.title}
        text={kind === 'stats' ? t.comingSoon.statsText : t.comingSoon.seasonText}
        action={
          <ButtonLink to="/" variant="primary" icon="home">
            {t.comingSoon.backHome}
          </ButtonLink>
        }
      />
    </>
  )
}
