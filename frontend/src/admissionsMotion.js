import gsap from 'gsap'
import Lenis from 'lenis'

export function startAdmissionsMotion(root, plate) {
  const scroll = new Lenis({ autoRaf: false, anchors: true })
  const tick = seconds => scroll.raf(seconds * 1000)
  gsap.ticker.add(tick)
  const context = gsap.context(() => {
    gsap.timeline().addLabel('entry').fromTo('.intro em', { color: '#543e30' }, { color: '#854125', duration: .55 }, 'entry')
  }, root)
  let disposed = false
  let scene
  const enhance = async () => {
    if (navigator.connection?.saveData) return
    try {
      const { createPaperLight } = await import('./paperLight')
      if (!disposed) scene = createPaperLight(plate)
    } catch { /* Keep the poster when WebGL is unavailable. */ }
  }
  plate.addEventListener('pointerenter', enhance, { once: true })
  return () => {
    disposed = true
    plate.removeEventListener('pointerenter', enhance)
    scene?.()
    context.revert()
    gsap.ticker.remove(tick)
    scroll.destroy()
  }
}
