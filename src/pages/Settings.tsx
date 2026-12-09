import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { repo } from '../data/repository'
import { validateBackup } from '../data/backup'
import { useRepoQuery } from '../hooks/useRepo'
import { Button, Card, PageHeader } from '../components/ui'
import { Icon } from '../components/Icon'
import { useConfirm, useToast } from '../components/feedback'
import { useBadges } from '../components/BadgeCelebration'
import { formatDate, todayIso } from '../lib/format'
import { initPersistentStorage } from '../lib/storage'
import { canPromptInstall, isStandalone, onInstallAvailabilityChange, promptInstall } from '../lib/pwa'
import { t } from '../i18n/fr'

export function Settings() {
  const confirm = useConfirm()
  const toast = useToast()
  const { syncSilently } = useBadges()
  const fileRef = useRef<HTMLInputElement>(null)
  const [importError, setImportError] = useState<string | null>(null)

  const meta = useRepoQuery(async (r) => ({
    lastBackupAt: await r.getMeta<string>('lastBackupAt'),
    persisted: await r.getMeta<boolean | null>('persistGranted'),
  }))

  const onExport = async () => {
    const data = await repo.exportAll()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `golf-sauvegarde-${todayIso()}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    await repo.setMeta('lastBackupAt', new Date().toISOString())
    toast(t.settings.exported)
  }

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    setImportError(null)
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    let parsed: unknown
    try {
      parsed = JSON.parse(await file.text())
    } catch {
      setImportError(t.backupErrors.badJson)
      return
    }
    const res = validateBackup(parsed)
    if (!res.ok) {
      setImportError(res.error)
      return
    }
    const ok = await confirm({
      title: t.settings.importConfirmTitle,
      text: t.settings.importConfirmText(res.data.courses.length, res.data.rounds.length),
      confirmLabel: t.settings.importConfirmButton,
      danger: true,
    })
    if (!ok) return
    await repo.replaceAll(res.data)
    await syncSilently()
    toast(t.settings.imported)
  }

  const onLoadDemo = async () => {
    const ok = await confirm({ title: t.dev.loadDemoConfirm, confirmLabel: t.dev.loadDemo, danger: true })
    if (!ok) return
    const { buildDemoData } = await import('../data/demo')
    // Bouton de développement : la date du jour sert d'ancrage (les tests utilisent une date fixe).
    await repo.replaceAll(buildDemoData({ anchor: todayIso() }))
    await syncSilently()
    toast(t.dev.demoLoaded)
  }

  const persisted = meta?.persisted

  return (
    <>
      <PageHeader title={t.settings.title} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-2 flex items-center gap-2 text-xl font-bold">
            <Icon name="download" className="text-green" />
            {t.settings.backupTitle}
          </h2>
          <p className="text-ink-2">{t.settings.backupText}</p>
          <p className="mt-4">
            <span className="font-semibold">{t.settings.lastBackup} : </span>
            {meta?.lastBackupAt ? formatDate(meta.lastBackupAt.slice(0, 10)) : t.settings.neverBackedUp}
          </p>
          <Button variant="primary" size="lg" icon="download" className="mt-5" onClick={onExport}>
            {t.settings.export}
          </Button>
        </Card>

        <Card>
          <h2 className="mb-2 flex items-center gap-2 text-xl font-bold">
            <Icon name="upload" className="text-green" />
            {t.settings.importTitle}
          </h2>
          <p className="text-ink-2">{t.settings.importText}</p>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={onFile}
          />
          <Button variant="secondary" size="lg" icon="upload" className="mt-5" onClick={() => fileRef.current?.click()}>
            {t.settings.importButton}
          </Button>
          {importError && (
            <p role="alert" className="mt-3 flex items-start gap-2 font-semibold text-danger">
              <Icon name="alert" className="mt-0.5 shrink-0" />
              {importError}
            </p>
          )}
        </Card>

        <Card>
          <h2 className="mb-2 flex items-center gap-2 text-xl font-bold">
            <Icon name="shield" className="text-green" />
            {t.settings.storageTitle}
          </h2>
          <p className={persisted ? 'text-green font-semibold' : 'text-ink-2'}>
            {persisted === true
              ? t.settings.storagePersisted
              : persisted === false
                ? t.settings.storageNotPersisted
                : t.settings.storageUnknown}
          </p>
          {persisted !== true && (
            <>
              {!isStandalone() && <p className="mt-3 text-ink-2">{t.settings.storageStandaloneHint}</p>}
              <Button variant="secondary" icon="shield" className="mt-4" onClick={() => void initPersistentStorage()}>
                {t.settings.storageRetry}
              </Button>
            </>
          )}
        </Card>

        <InstallCard />

        <Card>
          <h2 className="mb-2 flex items-center gap-2 text-xl font-bold">
            <Icon name="info" className="text-green" />
            {t.settings.aboutTitle}
          </h2>
          <p className="text-ink-2">{t.settings.aboutText}</p>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="font-semibold">{t.settings.aboutVersion}</dt>
            <dd>{__APP_VERSION__}</dd>
            <dt className="font-semibold">{t.settings.aboutBuilt}</dt>
            <dd>{formatDate(__BUILD_DATE__)}</dd>
          </dl>
        </Card>

        {import.meta.env.DEV && (
          <Card className="border-dashed">
            <h2 className="mb-2 flex items-center gap-2 text-xl font-bold">
              <Icon name="sparkle" className="text-green" />
              {t.dev.title}
            </h2>
            <Button variant="secondary" icon="sparkle" onClick={onLoadDemo}>
              {t.dev.loadDemo}
            </Button>
          </Card>
        )}
      </div>
    </>
  )
}

/** Aide à l'installation : déjà installée, vrai bouton (Chrome/Edge) ou instructions. */
function InstallCard() {
  const [standalone, setStandalone] = useState(isStandalone)
  const [canInstall, setCanInstall] = useState(canPromptInstall)

  useEffect(() => {
    const m = window.matchMedia?.('(display-mode: standalone)')
    const onMode = () => setStandalone(isStandalone())
    m?.addEventListener('change', onMode)
    const off = onInstallAvailabilityChange(() => setCanInstall(canPromptInstall()))
    return () => {
      m?.removeEventListener('change', onMode)
      off()
    }
  }, [])

  return (
    <Card>
      <h2 className="mb-2 flex items-center gap-2 text-xl font-bold">
        <Icon name="download" className="text-green" />
        {t.settings.installTitle}
      </h2>
      {standalone ? (
        <>
          <p className="font-semibold text-green">{t.settings.installDone}</p>
          <p className="mt-1 text-ink-2">{t.settings.installDoneText}</p>
        </>
      ) : (
        <>
          <p className="text-ink-2">{t.settings.installIntro}</p>
          {canInstall && (
            <Button variant="primary" size="lg" icon="download" className="mt-4" onClick={() => void promptInstall()}>
              {t.settings.installButton}
            </Button>
          )}
          <dl className="mt-4 flex flex-col gap-3">
            <div>
              <dt className="font-semibold">{t.settings.installChromeTitle}</dt>
              <dd className="text-ink-2">{t.settings.installChrome}</dd>
            </div>
            <div>
              <dt className="font-semibold">{t.settings.installSafariTitle}</dt>
              <dd className="text-ink-2">{t.settings.installSafari}</dd>
            </div>
          </dl>
        </>
      )}
    </Card>
  )
}
