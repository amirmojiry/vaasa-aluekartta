/**
 * Five short pieces for the address video, written for it and played by the browser's own
 * synthesiser, so there are no recordings to license.
 */
export const TRACKS = ['folk', 'news', 'calm', 'bright', 'winter'] as const
export type Track = (typeof TRACKS)[number]

export interface Note {
  /** Seconds from the start. */
  at: number
  length: number
  /** MIDI number; 69 is the A above middle C. */
  pitch: number
  wave: OscillatorType
  gain: number
  /** Seconds to reach full loudness; short for plucked notes, long for pads. */
  attack: number
}

interface Style {
  /** Seconds per beat. */
  beat: number
  beatsPerBar: number
  /** Chords as MIDI numbers, one per bar, repeated. */
  chords: number[][]
  /** Melody as [beat of the phrase, pitch, beats]; the phrase is four bars. */
  melody: Array<[number, number, number]>
  lead: OscillatorType
  /** What the chord does in a bar, as [beat, index in chord or -1 for all, beats]. */
  backing: Array<[number, number, number]>
  backingWave: OscillatorType
  backingAttack: number
  bass: number[]
}

const STYLES: Record<Track, Style> = {
  // A slow waltz in D minor with plucked strings.
  folk: {
    beat: 0.42,
    beatsPerBar: 3,
    chords: [
      [62, 65, 69],
      [58, 62, 65],
      [55, 58, 62],
      [57, 61, 64],
    ],
    melody: [
      [0, 74, 2],
      [2, 77, 1],
      [3, 76, 1],
      [4, 74, 1],
      [5, 70, 1],
      [6, 67, 2],
      [8, 70, 1],
      [9, 69, 3],
    ],
    lead: 'triangle',
    backing: [
      [1, -1, 0.8],
      [2, -1, 0.8],
    ],
    backingWave: 'triangle',
    backingAttack: 0.01,
    bass: [0],
  },
  // Urgent repeated notes, as before a news broadcast.
  news: {
    beat: 0.25,
    beatsPerBar: 4,
    chords: [
      [57, 60, 64],
      [57, 60, 64],
      [53, 57, 60],
      [55, 59, 62],
    ],
    melody: [
      [0, 76, 1],
      [1.5, 76, 0.5],
      [2, 81, 2],
      [8, 72, 1],
      [9.5, 72, 0.5],
      [10, 79, 2],
      [14, 74, 2],
    ],
    lead: 'square',
    backing: [
      [0, 0, 0.4],
      [0.5, 2, 0.4],
      [1, 1, 0.4],
      [1.5, 2, 0.4],
      [2, 0, 0.4],
      [2.5, 2, 0.4],
      [3, 1, 0.4],
      [3.5, 2, 0.4],
    ],
    backingWave: 'sawtooth',
    backingAttack: 0.005,
    bass: [0, 2],
  },
  // Long soft chords with a few high notes.
  calm: {
    beat: 1,
    beatsPerBar: 4,
    chords: [
      [60, 64, 67, 71],
      [57, 60, 64, 67],
      [53, 57, 60, 64],
      [55, 59, 62, 64],
    ],
    melody: [
      [2, 79, 2],
      [6, 76, 2],
      [9, 72, 1],
      [10, 76, 2],
      [13, 74, 3],
    ],
    lead: 'sine',
    backing: [[0, -1, 4.2]],
    backingWave: 'sine',
    backingAttack: 1.2,
    bass: [0],
  },
  // A quick major arpeggio.
  bright: {
    beat: 0.3,
    beatsPerBar: 4,
    chords: [
      [60, 64, 67],
      [55, 59, 62],
      [57, 60, 64],
      [53, 57, 60],
    ],
    melody: [
      [0, 72, 1],
      [1, 76, 1],
      [2, 79, 2],
      [4, 74, 1],
      [6, 79, 2],
      [8, 76, 1],
      [9, 81, 1],
      [10, 79, 2],
      [12, 77, 1],
      [13, 76, 1],
      [14, 74, 2],
    ],
    lead: 'triangle',
    backing: [
      [0, 0, 0.6],
      [1, 1, 0.6],
      [2, 2, 0.6],
      [3, 1, 0.6],
    ],
    backingWave: 'triangle',
    backingAttack: 0.01,
    bass: [0, 2],
  },
  // Small bells over a quiet minor pad.
  winter: {
    beat: 0.55,
    beatsPerBar: 4,
    chords: [
      [52, 55, 59],
      [48, 52, 55],
      [55, 59, 62],
      [50, 54, 57],
    ],
    melody: [
      [0, 88, 1],
      [1, 83, 1],
      [2.5, 86, 1],
      [4, 84, 2],
      [7, 79, 1],
      [8, 86, 1],
      [9, 83, 1],
      [10.5, 79, 1],
      [12, 81, 3],
    ],
    lead: 'sine',
    backing: [[0, -1, 4]],
    backingWave: 'triangle',
    backingAttack: 0.8,
    bass: [0],
  },
}

/** Every note of a piece, repeated to fill the video. */
export function score(track: Track, seconds: number): Note[] {
  const style = STYLES[track]
  const bar = style.beat * style.beatsPerBar
  const notes: Note[] = []
  const add = (note: Note) => {
    if (note.at < seconds) notes.push({ ...note, length: Math.min(note.length, seconds - note.at) })
  }
  for (let index = 0; index * bar < seconds; index += 1) {
    const start = index * bar
    const chord = style.chords[index % style.chords.length]!
    for (const [beat, which, beats] of style.backing)
      for (const pitch of which < 0 ? chord : [chord[which]!])
        add({
          at: start + beat * style.beat,
          length: beats * style.beat,
          pitch,
          wave: style.backingWave,
          gain: style.backingWave === 'sawtooth' ? 0.025 : 0.06,
          attack: style.backingAttack,
        })
    for (const beat of style.bass)
      add({
        at: start + beat * style.beat,
        length: style.beat * 1.5,
        pitch: chord[0]! - 12,
        wave: 'sine',
        gain: 0.16,
        attack: 0.02,
      })
    // The melody starts over every four bars.
    if (index % 4 === 0)
      for (const [beat, pitch, beats] of style.melody)
        add({
          at: start + beat * style.beat,
          length: beats * style.beat,
          pitch,
          wave: style.lead,
          gain: style.lead === 'square' ? 0.04 : 0.13,
          attack: 0.02,
        })
  }
  return notes
}

/** Schedules a piece into `output`, fading out at the end. */
export function playTrack(
  context: AudioContext,
  output: AudioNode,
  track: Track,
  seconds: number,
): void {
  const start = context.currentTime + 0.05
  const master = context.createGain()
  master.gain.setValueAtTime(1, start)
  master.gain.setValueAtTime(1, start + Math.max(0, seconds - 2))
  master.gain.linearRampToValueAtTime(0.0001, start + seconds)
  master.connect(output)
  for (const note of score(track, seconds)) {
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    const from = start + note.at
    const attack = Math.min(note.attack, note.length / 2)
    oscillator.type = note.wave
    oscillator.frequency.value = 440 * 2 ** ((note.pitch - 69) / 12)
    envelope.gain.setValueAtTime(0.0001, from)
    envelope.gain.linearRampToValueAtTime(note.gain, from + attack)
    envelope.gain.exponentialRampToValueAtTime(0.0001, from + note.length)
    oscillator.connect(envelope).connect(master)
    oscillator.start(from)
    oscillator.stop(from + note.length + 0.02)
  }
}
