import type { Round } from '../data/db'
import { holesEntered } from '../lib/scoring'
import { Badge } from './ui'
import { t } from '../i18n/fr'

export function RoundBadges({ round }: { round: Round }) {
  return (
    <>
      {round.entryMode === 'total' && <Badge tone="blue">{t.rounds.badgeTotalOnly}</Badge>}
      {round.shortened && (
        <Badge tone="orange">
          {t.rounds.badgeShortened(round.entryMode === 'holes' ? holesEntered(round.scores) : round.parsSnapshot.length)}
        </Badge>
      )}
    </>
  )
}
