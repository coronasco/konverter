export interface PasswordOptions {
  length: number
  includeUppercase: boolean
  includeLowercase: boolean
  includeNumbers: boolean
  includeSymbols: boolean
  excludeSimilar: boolean
  excludeAmbiguous: boolean
}

export function getPasswordGroups(options: PasswordOptions): string[] {
  return [
    options.includeUppercase ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : '',
    options.includeLowercase ? 'abcdefghijklmnopqrstuvwxyz' : '',
    options.includeNumbers ? '0123456789' : '',
    options.includeSymbols ? '!@#$%^&*()_+-=[]{}|;:,.<>?' : '',
  ].map(group => Array.from(group).filter(char =>
    !(options.excludeSimilar && 'il1Lo0O'.includes(char)) &&
    !(options.excludeAmbiguous && '{}[]()/\\\'"`~,;:.<>'.includes(char))
  ).join('')).filter(Boolean)
}

/** Rejection sampling avoids modulo bias; no Math.random fallback. */
export function secureRandomIndex(size: number): number {
  if (!Number.isSafeInteger(size) || size < 1 || size > 256) throw new Error('Invalid character pool.')
  const limit = 256 - (256 % size)
  const bytes = new Uint8Array(1)
  do { crypto.getRandomValues(bytes) } while (bytes[0] >= limit)
  return bytes[0] % size
}

export function generateSecurePassword(options: PasswordOptions): string {
  const groups = getPasswordGroups(options)
  if (!groups.length) throw new Error('Select at least one character type.')
  if (!Number.isInteger(options.length) || options.length < Math.max(4, groups.length) || options.length > 64) {
    throw new Error('Choose a password length between 4 and 64.')
  }
  const pool = groups.join('')
  const characters = groups.map(group => group[secureRandomIndex(group.length)])
  while (characters.length < options.length) characters.push(pool[secureRandomIndex(pool.length)])
  for (let index = characters.length - 1; index > 0; index--) {
    const target = secureRandomIndex(index + 1)
    ;[characters[index], characters[target]] = [characters[target], characters[index]]
  }
  return characters.join('')
}
