/** Shop chains recognised by name. Chains without a freely licensed logo are left out. */

const CHAINS: Array<[RegExp, string]> = [
  [/^s-market\b/i, 's-market'],
  [/^prisma\b/i, 'prisma'],
  [/^k-market\b/i, 'k-market'],
  [/^k-supermarket\b/i, 'k-supermarket'],
  [/^k-citymarket\b/i, 'k-citymarket'],
  [/^lidl\b/i, 'lidl'],
]

export function shopLogo(name: string): string | null {
  const chain = CHAINS.find(([pattern]) => pattern.test(name.trim()))?.[1]
  return chain ? `${import.meta.env.BASE_URL}logos/${chain}.png` : null
}
