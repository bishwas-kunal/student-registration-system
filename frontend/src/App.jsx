import { Catalogue, CycleNotice, CycleEditor, DecisionHistory, Receipt, ApplicationForm } from './Admissions'
import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import toast, { Toaster } from 'react-hot-toast'
import { PublicPage } from './PublicPage'

async function animateDetails(event) {
  const panel = event.currentTarget
  if (!panel.open || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const { animate } = await import('motion')
  if (panel.isConnected && panel.open) animate(panel.querySelector('summary + div'), { opacity: [0.6, 1], y: [3, 0] }, { duration: .16 })
}

const api = axios.create({ baseURL: '/api' })
function App() {
  const [user, setUser] = useState(null), [page, setPage] = useState('home'), [courses, setCourses] = useState([]), [registration, setRegistration] = useState(null), [applications, setApplications] = useState([]), [loading, setLoading] = useState(true), [search, setSearch] = useState(''), [status, setStatus] = useState(''), [course, setCourse] = useState('')
  const [cycle,setCycle] = useState(null)
  const [draft,setDraft] = useState(null)
  const [historyEntries,setHistoryEntries] = useState([])
  const [selected,setSelected] = useState(() => sessionStorage.getItem('apply-course') || '')
  const [oldest,setOldest] = useState(false)
  const [busy, setBusy] = useState(false)
  const [dataState, setDataState] = useState('loading')
  const requestId = useRef(0)
  const publicRoute = () => ['login', 'admin-login', 'signup','courses'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home'
  const navigate = next => {
    if (location.hash !== '#' + next) history.pushState(null, '', '#' + next)
    setPage(next)
    window.scrollTo(0, 0)
  }
  const error = e => toast.error(e.response?.data?.error || 'Connection failed. Please try again.')
  const refresh = async u => {
    const id = ++requestId.current
    setDataState(previous => previous === 'ready' ? 'ready' : 'loading')
    try {
      const admin = u.role === 'admin'
      const [c,r,cycleResult,historyResult,draftResult] = await Promise.all([
        api.get('/courses'), api.get(admin ? '/admin/registrations' : '/registration'),
        api.get('/cycle'), api.get(admin ? '/admin/history' : '/registration/history'),
        admin ? null : api.get('/draft')
      ])
      if (id !== requestId.current) return
      setCourses(c.data)
      setCycle(cycleResult.data)
      setHistoryEntries(historyResult.data)
      setDraft(draftResult?.data || null)
      if (u.role === 'admin') setApplications(r.data)
      else setRegistration(r.data)
      setDataState('ready')
    } catch (e) {
      if (id !== requestId.current) return
      if (e.response?.status === 401) {
        setUser(null)
        navigate(u.role === 'admin' ? 'admin-login' : 'login')
      } else setDataState('error')
      error(e)
    }
  }
  useEffect(() => {
    let active = true
    api.get('/auth/me').then(({data}) => {
      if (!active) return
      setUser(data)
      const route = location.hash.slice(1)
      setPage(data.role === 'student' && ['register','profile','receipt','decision'].includes(route) ? route : 'dashboard')
      refresh(data)
    }).catch(e => {
      if (!active) return
      if (e.response?.status !== 401) error(e)
      setPage(publicRoute())
    }).finally(() => active && setLoading(false))
    return () => { active = false }
    // Restore the cookie-backed session once when the app starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    const sync = () => {
      const route = location.hash.slice(1)
      setPage(user ? (user.role === 'student' && ['register','profile','receipt','decision'].includes(route) ? route : 'dashboard') : publicRoute())
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [user])
  const submit = async (event, action) => {
    event.preventDefault()
    if (busy) return
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    try { await action(values) } catch (e) { error(e) } finally { setBusy(false) }
  }
  const submitAuth = event => submit(event, async values => {
    if (page === 'signup') {
      await api.post('/auth/signup', values)
      navigate('login')
      toast.success('Account created. Please sign in.')
      return
    }
    const { data } = await api.post('/auth/login', { ...values, role: page === 'admin-login' ? 'admin' : 'student' })
    setUser(data)
    setDataState('loading')
    navigate(data.role === 'student' && selected ? 'register' : 'dashboard')
    await refresh(data)
  })
  const update = async (id, decision) => {
    const remarks = window.prompt(decision === 'rejected' ? 'Enter rejection remarks:' : 'Optional remarks:', '')
    if (remarks === null) return
    if (decision === 'rejected' && !remarks.trim()) return toast.error('Rejection remarks are required')
    if (!window.confirm(`Confirm ${decision} application #${id}?`)) return
    try {
      await api.patch(`/admin/registrations/${id}`, { status: decision, remarks })
      toast.success('Application updated')
      await refresh(user)
    } catch (e) { error(e) }
  }
  const logout = async () => {
    try {
      await api.post('/auth/logout')
      requestId.current++
      setUser(null)
      setRegistration(null)
      setDraft(null);setHistoryEntries([]);setSelected('');sessionStorage.removeItem('apply-course');setOldest(false)
      setApplications([])
      setSearch('')
      setCourse('')
      setStatus('')
      navigate('home')
    } catch (e) { error(e) }
  }
  const visible = applications.filter(a => (!status || a.status === status) && (!course || String(a.course_id) === course) && (/^#?\d+$/.test(search.trim()) ? String(a.id) === search.trim().replace(/^#/, '') : `${a.name} ${a.email}`.toLowerCase().includes(search.trim().toLowerCase())))
  if (oldest) visible.sort((a,b)=>new Date(a.created_at)-new Date(b.created_at) || a.id-b.id)
  const input = 'control'
  function chooseCourse(id) {
    sessionStorage.setItem('apply-course', String(id))
    setSelected(String(id))
    navigate('signup')
  }
  const nextPage = registration ? (registration.status === 'pending' ? 'receipt' : 'decision') : 'register'
  const nextLabel = registration ? (registration.status === 'pending' ? 'View receipt' : 'Read decision') : draft ? 'Continue draft' : 'Start application'
  return <div className="site"><Toaster position="top-right"/><header className="mast"><button className="name" onClick={()=>navigate(user?'dashboard':'home')}>EduRegister</button><nav>{user ? <><span>{user.name}</span><button onClick={logout}>Sign out</button></> : <><button onClick={()=>navigate('login')}>Student login</button><button onClick={()=>navigate('admin-login')}>Admin login</button></>}</nav></header>
  {!user && page === 'courses' && <Catalogue apply={chooseCourse}/>}
  {!user && page !== 'courses' && <PublicPage key={page} page={page} navigate={navigate} submitAuth={submitAuth} busy={busy || loading}/>}
  {user && <div className="portal"><aside className="w-full shrink-0 rounded-xl bg-white p-4 shadow-sm md:w-52"><p className="mb-4 text-xs font-bold uppercase text-slate-500">{user.role} portal</p><button className="block w-full rounded-lg px-3 py-2 text-left hover:bg-blue-50" onClick={()=>navigate('dashboard')}>Dashboard</button>{user.role==='student' && <><button className="block w-full rounded-lg px-3 py-2 text-left hover:bg-blue-50" onClick={()=>navigate('profile')}>My profile</button><button className="block w-full rounded-lg px-3 py-2 text-left hover:bg-blue-50" onClick={()=>navigate('register')}>Registration</button></>}</aside><main className="min-w-0 flex-1">{dataState !== 'ready' && <div role="status">{dataState === 'error' ? <><p>Your dashboard could not be loaded.</p><button onClick={()=>refresh(user)}>Try again</button></> : <p>Loading your dashboard…</p>}</div>}
  {dataState==='ready' && user.role==='student' && page==='profile' && <section className="rounded-xl bg-white p-6 shadow-sm"><h1 className="text-2xl font-bold">My profile</h1><p className="mt-5">{user.name}</p><p className="text-slate-500">{user.email}</p></section>}
  {dataState==='ready' && user.role==='student' && page==='dashboard' && <section>
    <h1>Welcome, {user.name}</h1><CycleNotice cycle={cycle}/>
    {registration && <p>Application #{registration.id} · {registration.course_name} · <span>{registration.status}</span></p>}
    <button onClick={()=>navigate(nextPage)}>{nextLabel}</button>
    {registration && registration.status!=='pending' && <button onClick={()=>navigate('receipt')}>View receipt</button>}
  </section>}
  {dataState==='ready' && user.role==='student' && ['register','receipt','decision'].includes(page) && (registration
    ? <Receipt record={registration} history={historyEntries} decision={page==='decision'}/>
    : <ApplicationForm key={user.id} courses={courses} cycle={cycle} draft={draft} selected={selected}
      onSaved={data=>{setDraft(data);setSelected('');sessionStorage.removeItem('apply-course')}}
      onSubmitted={async()=>{setSelected('');sessionStorage.removeItem('apply-course');await refresh(user);navigate('receipt')}}/>)}
  {dataState==='ready' && user.role==='admin' && <section><h1 className="text-3xl font-bold">Admin dashboard</h1><div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">{['total','pending','approved','rejected'].map(s=><div key={s} className="rounded-xl bg-white p-5 shadow-sm"><p className="capitalize text-slate-500">{s}</p><p className="mt-2 text-3xl font-bold">{s==='total'?applications.length:applications.filter(a=>a.status===s).length}</p></div>)}</div><div className="mt-6 rounded-xl bg-white p-5 shadow-sm"><h2 className="text-xl font-bold">Applications</h2><label><input type="checkbox" className="sort-toggle" checked={oldest} onChange={e=>{setOldest(e.target.checked);if(e.target.checked)setStatus('pending')}}/> Oldest pending first</label><div className="my-4 grid gap-3 md:grid-cols-3"><input className={input} aria-label="Search applications" placeholder="Search name, email or ID" value={search} onChange={e=>setSearch(e.target.value)}/><select className={input} aria-label="Filter by status" value={status} onChange={e=>{setStatus(e.target.value);if(e.target.value!=='pending')setOldest(false)}}><option value="">All statuses</option>{['pending','approved','rejected'].map(x=><option key={x}>{x}</option>)}</select><select className={input} aria-label="Filter by course" value={course} onChange={e=>setCourse(e.target.value)}><option value="">All courses</option>{courses.map(c=><option value={c.id} key={c.id}>{c.course_name}</option>)}</select></div>{visible.length===0 ? <p className="py-6 text-slate-500">No applications found.</p> : <div className="space-y-4">{visible.map(a=><details onToggle={animateDetails} className="rounded-lg border border-slate-200 p-4" key={a.id}><summary className="cursor-pointer font-semibold">#{a.id} · {a.name} · {a.course_name} · <span className="capitalize text-blue-700">{a.status}</span></summary><div className="mt-4 grid gap-2 text-sm md:grid-cols-2"><p>Email: {a.email}</p><p>Phone: {a.phone}</p><p>Date of birth: {String(a.dob).slice(0,10)}</p><p>Gender: {a.gender}</p><p>Qualification: {a.qualification}</p><p>Department: {a.department}</p><p>Address: {a.address}</p><p>Remarks: {a.remarks || '—'}</p></div><h3>Decision history</h3><DecisionHistory entries={historyEntries.filter(h=>h.registration_id===a.id)}/><div className="mt-4 flex gap-3"><button className="rounded bg-green-700 px-3 py-2 text-white" onClick={()=>update(a.id,'approved')}>Approve</button><button className="rounded bg-red-700 px-3 py-2 text-white" onClick={()=>update(a.id,'rejected')}>Reject</button></div></details>)}</div>}</div></section>}
  {dataState==='ready' && user.role==='admin' && <CycleEditor cycle={cycle} onSave={value=>{setCycle(value);toast.success('Admission cycle saved')}}/>}
  </main></div>}</div>
}
export default App







