import { describe, expect, it } from 'vitest'

import { score, TRACKS } from './videoMusic'

describe('video music', () => {
  it('fills the video with every piece and no further', () => {
    for (const track of TRACKS) {
      const notes = score(track, 46)
      expect(Math.max(...notes.map((note) => note.at + note.length))).toBeLessThanOrEqual(46.001)
      expect(notes.some((note) => note.at > 40)).toBe(true)
    }
  })
})
