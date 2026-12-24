/** Party codes and logos. Logos come from `scripts/update-logos.py`; see public/logos/manifest.json. */

/** Statistics Finland's codes that differ from the ones the party pages use. */
const CODE_ALIASES: Record<string, string> = {
  LIIKE: 'LIIK',
  LIBE: 'LIB',
  'Pirate Pty': 'PIR',
  KaL: 'KAL',
}

export function partyCode(code: string): string {
  return CODE_ALIASES[code] ?? code
}

export function withPartyCodes<T extends { parties: Array<{ code: string }> }>(result: T): T {
  return {
    ...result,
    parties: result.parties.map((party) => ({ ...party, code: partyCode(party.code) })),
  }
}

const WITH_LOGO = new Set('RKP SDP KOK PS VIHR VAS KESK KD LIIK LIB VKK'.split(' '))

export function partyLogo(code: string): string | null {
  return WITH_LOGO.has(code) ? `${import.meta.env.BASE_URL}logos/${code.toLowerCase()}.png` : null
}
