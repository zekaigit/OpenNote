import { readFile } from 'node:fs/promises'

const packageJson = JSON.parse(
  await readFile(new URL('../package.json', import.meta.url), 'utf8')
)
const tag = process.env.GITHUB_REF_NAME ?? process.argv[2]
const expectedTag = `v${packageJson.version}`

if (!tag) throw new Error('Release tag is required (GITHUB_REF_NAME or CLI argument)')
if (tag !== expectedTag) {
  throw new Error(`Release tag ${tag} does not match package version ${expectedTag}`)
}

console.log(`Release tag verified: ${tag}`)
