import { existsSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

export function findFileArgument(
  commandLine: readonly string[],
  workingDirectory = process.cwd()
): string | null {
  for (const argument of commandLine.slice(1)) {
    if (!argument || argument.startsWith('-')) continue
    const candidate = resolve(workingDirectory, argument)
    try {
      if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
    } catch {
      // Ignore arguments that are not valid filesystem paths.
    }
  }
  return null
}
