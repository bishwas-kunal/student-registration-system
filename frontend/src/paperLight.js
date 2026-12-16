import { WebGLRenderer, Scene, Camera, PlaneGeometry, ShaderMaterial, Mesh, Vector2 } from 'three'

// A transparent highlight follows the pointer across the printed plate.
// Draw only when the pointer changes; the poster stays visible underneath.
export function createPaperLight(plate) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: false })
  const canvas = renderer.domElement
  canvas.className = 'light-layer'
  canvas.setAttribute('aria-hidden', 'true')
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25))
  const geometry = new PlaneGeometry(2, 2)
  const material = new ShaderMaterial({
    transparent: true,
    uniforms: { pointer: { value: new Vector2(.5, .5) } },
    vertexShader: 'varying vec2 coords; void main(){ coords=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: 'varying vec2 coords; uniform vec2 pointer; void main(){ float glow=1.-smoothstep(0.,.54,distance(coords,pointer)); gl_FragColor=vec4(1.,.88,.72,.14*glow); }',
  })
  const scene = new Scene()
  const camera = new Camera()
  scene.add(new Mesh(geometry, material))
  plate.append(canvas)
  const resize = new ResizeObserver(() => renderer.setSize(plate.clientWidth, plate.clientHeight, false))
  resize.observe(plate)
  const move = event => {
    const bounds = plate.getBoundingClientRect()
    material.uniforms.pointer.value.set((event.clientX-bounds.left)/bounds.width, 1-(event.clientY-bounds.top)/bounds.height)
    renderer.render(scene, camera)
  }
  const clear = () => renderer.clear()
  plate.addEventListener('pointermove', move)
  plate.addEventListener('pointerleave', clear)
  return () => {
    resize.disconnect()
    plate.removeEventListener('pointermove', move)
    plate.removeEventListener('pointerleave', clear)
    geometry.dispose()
    material.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }
}
