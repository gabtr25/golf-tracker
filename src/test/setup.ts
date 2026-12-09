/**
 * Configuration commune des tests : même fuseau horaire partout (Mac en America/Toronto, CI en UTC).
 * Node relit process.env.TZ à chaud : toutes les dates locales des tests sont alors calculées en UTC.
 * Les tests qui ont besoin d'« aujourd'hui » le fixent eux-mêmes avec vi.setSystemTime.
 */
// Déclaration locale : les types Node ne sont pas exposés au code de l'application.
declare const process: { env: Record<string, string | undefined> }

process.env.TZ = 'UTC'
