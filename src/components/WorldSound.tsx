import { useEffect, useRef, useState } from 'react'
import type { WorldScale } from '../world-progress'

type Habitat = 'river' | 'coast' | 'woods' | 'grassland'

function makeAmbience() {
  const context = new AudioContext()
  const output = context.createGain()
  output.gain.value = 0.55
  output.connect(context.destination)
  const noise = context.createBuffer(
    1,
    4 * context.sampleRate,
    context.sampleRate,
  )
  const channel = noise.getChannelData(0)
  for (let i = 0; i < channel.length; i++)
    channel[i] = (Math.random() - 0.5) * 1.35
  function texture(frequency: number, type: BiquadFilterType) {
    const source = context.createBufferSource()
    source.buffer = noise
    source.loop = true
    const filter = context.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    const volume = context.createGain()
    volume.gain.value = 0
    source.connect(filter).connect(volume).connect(output)
    source.start()
    return volume
  }
  const wind = texture(740, 'lowpass')
  const stream = texture(1400, 'bandpass')
  const surf = texture(310, 'lowpass')
  const swells = context.createOscillator()
  const depth = context.createGain()
  swells.frequency.value = 0.17
  depth.gain.value = 0.044
  swells.connect(depth).connect(surf.gain)
  swells.start()
  let birds = false
  const song = window.setInterval(() => {
    if (!birds || context.state !== 'running') return
    for (const [i, pitch] of [1610, 2210, 1800].entries()) {
      const starts = context.currentTime + i * 0.13
      const bird = context.createOscillator()
      const envelope = context.createGain()
      bird.frequency.setValueAtTime(pitch, starts)
      bird.frequency.exponentialRampToValueAtTime(pitch * 1.19, starts + 0.06)
      envelope.gain.setValueAtTime(0, starts)
      envelope.gain.linearRampToValueAtTime(0.028, starts + 0.015)
      envelope.gain.exponentialRampToValueAtTime(0.0001, starts + 0.09)
      bird.connect(envelope).connect(output)
      bird.start(starts)
      bird.stop(starts + 0.1)
    }
  }, 4700)
  return {
    mix(habitat: Habitat, scale: WorldScale) {
      const near =
        scale === 'Garden' || scale === 'Forest' || scale === 'Valley'
      const now = context.currentTime
      birds = near && habitat !== 'coast'
      const volume = {
        Garden: 0.55,
        Forest: 0.5,
        Valley: 0.44,
        Regions: 0.18,
        Orbit: 0.024,
        Space: 0,
      }
      output.gain.setTargetAtTime(volume[scale], now, 0.26)
      wind.gain.setTargetAtTime(scale === 'Orbit' ? 0.08 : 0.19, now, 0.19)
      stream.gain.setTargetAtTime(
        near && habitat === 'river' ? 0.38 : 0.035,
        now,
        0.26,
      )
      surf.gain.setTargetAtTime(
        near && habitat === 'coast' ? 0.42 : 0,
        now,
        0.3,
      )
    },
    async play() {
      await context.resume()
    },
    async pause() {
      await context.suspend()
    },
    dispose() {
      window.clearInterval(song)
      void context.close().catch(() => undefined)
    },
  }
}

export function WorldSound({
  habitat,
  scale,
  suspended,
}: {
  habitat: Habitat
  scale: WorldScale
  suspended: boolean
}) {
  const sound = useRef<ReturnType<typeof makeAmbience> | null>(null)
  const enabled = useRef(false)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    sound.current?.mix(habitat, scale)
  }, [habitat, scale])

  useEffect(() => {
    function visibility() {
      const player = sound.current
      if (!player) return
      void (
        !enabled.current || document.hidden || suspended
          ? player.pause()
          : player.play()
      ).catch(() => undefined)
    }
    visibility()
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [suspended])

  useEffect(
    () => () => {
      enabled.current = false
      sound.current?.dispose()
      sound.current = null
    },
    [],
  )

  async function toggle() {
    setFailed(false)
    try {
      const player = sound.current ?? makeAmbience()
      sound.current = player
      enabled.current = !enabled.current
      if (enabled.current) {
        player.mix(habitat, scale)
        await player.play()
      } else {
        await player.pause()
      }
      setPlaying(enabled.current)
    } catch {
      enabled.current = false
      sound.current?.dispose()
      sound.current = null
      setPlaying(false)
      setFailed(true)
    }
  }

  return (
    <>
      <button
        type="button"
        className="button secondary sound-toggle"
        aria-label="Ambient sound"
        aria-pressed={playing}
        onClick={() => void toggle()}
      >
        {playing ? 'Mute' : 'Sound'}
      </button>
      {failed && (
        <span className="sound-error" role="status">
          Couldn’t start sound.
        </span>
      )}
    </>
  )
}
