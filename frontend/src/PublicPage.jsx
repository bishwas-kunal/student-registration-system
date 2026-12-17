import { useEffect, useRef } from 'react'

const steps = [
  ['Create your account', 'Register with your name and email.'],
  ['Apply for a course', 'Send one application for review.'],
  ['Read your decision', 'View your status and review remarks.'],
]

export function PublicPage({ page, navigate, submitAuth, busy }) {
  const root = useRef(null)
  const artwork = useRef(null)
  const home = page === 'home'
  const signup = page === 'signup'
  const admin = page === 'admin-login'
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: no-preference) and (pointer: fine)')
    if (!home || !media.matches) return
    let active = true
    let cleanup
    const stop = () => { active = false; cleanup?.() }
    const timer = setTimeout(async () => {
      try {
        const { startAdmissionsMotion } = await import('./admissionsMotion')
        if (active) cleanup = startAdmissionsMotion(root.current, artwork.current)
      } catch { /* The static illustration also works without motion. */ }
    }, 250)
    media.addEventListener('change', stop)
    return () => { clearTimeout(timer); stop(); media.removeEventListener('change', stop) }
  }, [home])
  return <><main ref={root} className="public-page">
    <div className="spread">
      {home ? <section className="intro">

        <h1>Your course<br/>starts <em>here.</em></h1>
        <p className="lede">Choose your course, submit your application and follow the admissions decision in your student portal.</p>
        <div className="actions"><button className="primary" onClick={() => navigate('signup')}>Get started <span aria-hidden="true">↗</span></button><button className="text-button" onClick={() => navigate('courses')}>Explore courses</button></div>
      </section> : <section className="auth-panel">
        <p className="eyebrow">{admin ? 'Admissions office' : 'Student access'}</p>
        <h1>{signup ? 'Create your account' : admin ? 'Admin login' : 'Student login'}</h1>
        <form onSubmit={submitAuth}>
          {signup && <label>Full name<input name="name" autoComplete="name" maxLength={100} required/></label>}
          <label>Email<input name="email" type="email" autoComplete="username" maxLength={150} required/></label>
          <label>Password<input name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 8 : undefined} maxLength={72} required/></label>
          <button className="primary" disabled={busy}>{signup ? 'Create account' : 'Sign in'}</button>
        </form>
        {!admin && <button className="text-button" onClick={() => navigate(signup ? 'login' : 'signup')}>{signup ? 'Already have an account? Sign in' : 'New student? Create an account'}</button>}
      </section>}
      <figure className="plate" ref={artwork}>{home ? <img className="campus-photo" src="/campus.png" width="735" height="980" fetchPriority="high" alt="College building with a garden and pathway"/> : <><img src="/folded-paper.webp" width="900" height="750" fetchPriority="high" alt=""/><figcaption>Study in folded paper</figcaption></>}</figure>
    </div>
    {home && <ol className="steps">{steps.map(([title, detail], i) => <li key={title}><i>0{i+1}</i><div><h2>{title}</h2><p>{detail}</p></div></li>)}</ol>}
  </main>
  {home && <footer className="site-footer"><div><p className="footer-name">EduRegister</p><p>Apply for your course and follow your application.</p></div><nav aria-label="Footer navigation"><button onClick={() => navigate('courses')}>Explore courses</button><button onClick={() => navigate('login')}>Student login</button><button onClick={() => navigate('admin-login')}>Admin login</button></nav></footer>}
  </>
}
