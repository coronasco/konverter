export interface PasswordOptions {
  length: number
  uppercase: boolean
  lowercase: boolean
  numbers: boolean
  symbols: boolean
  excludeSimilar: boolean
  excludeAmbiguous: boolean
  requireEach: boolean
}
export const DEFAULT_PASSWORD_OPTIONS: PasswordOptions = { length: 20, uppercase: true, lowercase: true, numbers: true, symbols: true, excludeSimilar: false, excludeAmbiguous: false, requireEach: true }
export type RandomSource = (buffer: Uint32Array) => Uint32Array
const SOURCES = { uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', lowercase: 'abcdefghijklmnopqrstuvwxyz', numbers: '0123456789', symbols: '!@#$%^&*()_+-=[]{}|;:,.<>?/~' }
export const SIMILAR_CHARACTERS = 'il1Lo0O'
export const AMBIGUOUS_CHARACTERS = '{}[]()/\\\'"`~,;:.<>'

export function passwordGroups(options: PasswordOptions): string[] {
  if (!Number.isInteger(options.length) || options.length < 4 || options.length > 128) throw new Error('Choose a whole password length from 4 to 128 characters.')
  const excluded = (options.excludeSimilar ? SIMILAR_CHARACTERS : '') + (options.excludeAmbiguous ? AMBIGUOUS_CHARACTERS : '')
  const groups = (Object.keys(SOURCES) as (keyof typeof SOURCES)[]).filter(key => options[key]).map(key => [...SOURCES[key]].filter(char => !excluded.includes(char)).join(''))
  if (!groups.length || groups.some(group => !group.length)) throw new Error('Select at least one non-empty character category.')
  if (options.requireEach && options.length < groups.length) throw new Error('The length must accommodate every selected category.')
  return groups
}

/** Rejection sampling avoids modulo bias; every accepted index is equally likely. */
export function randomBelow(bound: number, random: RandomSource = buffer => crypto.getRandomValues(buffer)): number {
  if (!Number.isSafeInteger(bound) || bound < 1 || bound > 0x100000000) throw new Error('Invalid random range.')
  const limit = Math.floor(0x100000000 / bound) * bound
  const buffer = new Uint32Array(1)
  for (let attempts = 0; attempts < 10000; attempts++) {
    random(buffer)
    if (buffer[0] < limit) return buffer[0] % bound
  }
  throw new Error('The random source could not produce a valid sample.')
}

function log2BigInt(value: bigint): number {
  const bits = value.toString(2)
  const prefix = bits.slice(0, 53)
  return Math.log2(Number.parseInt(prefix, 2)) + bits.length - prefix.length
}

export function passwordEntropy(options: PasswordOptions): number {
  const groups = passwordGroups(options)
  const total = groups.reduce((n, group) => n + group.length, 0)
  let count = BigInt(total) ** BigInt(options.length)
  if (options.requireEach) {
    // Inclusion-exclusion counts the uniformly sampled strings that contain every category.
    for (let mask = 1; mask < 1 << groups.length; mask++) {
      let excluded = 0; let selected = 0
      groups.forEach((group, i) => { if (mask & 1 << i) { excluded += group.length; selected++ } })
      const term = BigInt(total - excluded) ** BigInt(options.length)
      count += selected % 2 ? -term : term
    }
  }
  return log2BigInt(count)
}

export function generatePassword(options: PasswordOptions, random?: RandomSource): { password: string; entropy: number; alphabetSize: number } {
  const groups = passwordGroups(options)
  const alphabet = groups.join('')
  for (let attempts = 0; attempts < 10000; attempts++) {
    let password = ''
    for (let i = 0; i < options.length; i++) password += alphabet[randomBelow(alphabet.length, random)]
    // Reject the whole candidate instead of biased insertion/shuffling of required characters.
    if (!options.requireEach || groups.every(group => [...password].some(char => group.includes(char)))) {
      return { password, entropy: passwordEntropy(options), alphabetSize: alphabet.length }
    }
  }
  throw new Error('Unable to satisfy the selected categories. Please generate again.')
}
