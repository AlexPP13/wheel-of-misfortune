import { useEffect, useState } from 'react'
import KonamiDogArt from './KonamiDogArt'
import './KonamiDog.css'

const konamiCode = [
  'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
  'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a',
]

function KonamiDog({ onActivate }: { onActivate: () => void }) {
  const [parade, setParade] = useState({ run: 0, visible: false })

  useEffect(() => {
    let recentKeys: string[] = []

    function resetCode() {
      recentKeys = []
    }

    function handleKeyDown(event: KeyboardEvent) {
      const target = event.composedPath()[0]
      if (
        event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey ||
        (target instanceof HTMLElement &&
          (target.isContentEditable || target.matches('input, textarea, select')))
      ) {
        resetCode()
        return
      }

      if (event.repeat) return

      recentKeys.push(event.key.length === 1 ? event.key.toLowerCase() : event.key)
      if (recentKeys.length > konamiCode.length) recentKeys.shift()
      if (!konamiCode.every((key, index) => recentKeys[index] === key)) return

      resetCode()
      setParade((current) => ({ run: current.run + 1, visible: true }))
      onActivate()
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('blur', resetCode)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('blur', resetCode)
    }
  }, [onActivate])

  if (!parade.visible) return null

  return (
    <div className="konami-dog-lane" aria-hidden="true">
      <div
        key={parade.run}
        className="konami-dog-runner"
        onAnimationEnd={(event) => {
          if (event.target !== event.currentTarget) return
          setParade((current) => current.run === parade.run ? { ...current, visible: false } : current)
        }}
      >
        <div className="konami-dog-bounce">
          <KonamiDogArt costumeIndex={parade.run - 1} />
        </div>
      </div>
    </div>
  )
}

export default KonamiDog
