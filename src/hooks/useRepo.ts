import { useEffect, useState, type DependencyList } from 'react'
import { repo, type Repository } from '../data/repository'

/**
 * Exécute une requête sur le repository et la relance automatiquement
 * à chaque modification des données. `undefined` pendant le chargement.
 */
export function useRepoQuery<T>(query: (r: Repository) => Promise<T>, deps: DependencyList = []) {
  const [value, setValue] = useState<T | undefined>(undefined)

  useEffect(() => {
    let alive = true
    const run = () => {
      query(repo).then((v) => {
        if (alive) setValue(v)
      })
    }
    run()
    const unsub = repo.subscribe(run)
    return () => {
      alive = false
      unsub()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return value
}
