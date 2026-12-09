import { useRef, useState, type ChangeEvent } from 'react'
import { repo } from '../data/repository'
import { validateBackup } from '../data/backup'
import { useRepoQuery } from '../hooks/useRepo'
import { Button, Card, PageHeader } from '../components/ui'
import { Icon } from '../components/Icon'
import { useConfirm, useToast } from '../components/feedback'
import { useBadges } from '../components/BadgeCelebration'
import { formatDate, todayIso } from '../lib/format'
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
    const ok = await confirm({ title: t.settings.loadDemoConfirm, confirmLabel: t.settings.loadDemo, danger: true })
    if (!ok) return
    const { buildDemoData } = await import('../data/demo')
    await repo.replaceAll(buildDemoData())
    await syncSilently()
    toast(t.settings.demoLoaded)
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
          <p className="mt-3 text-ink-2">{t.settings.aboutText}</p>
        </Card>

        {import.meta.env.DEV && (
          <Card className="border-dashed">
            <h2 className="mb-2 flex items-center gap-2 text-xl font-bold">
              <Icon name="sparkle" className="text-green" />
              {t.settings.devTitle}
            </h2>
            <Button variant="secondary" icon="sparkle" onClick={onLoadDemo}>
              {t.settings.loadDemo}
            </Button>
          </Card>
        )}
      </div>
    </>
  )
}
