import { useEffect, useRef, useState } from 'react'
import axios from 'axios'

const api = axios.create({baseURL:'/api'})
const labels = {course_id:'Course', phone:'Phone', dob:'Date of birth', gender:'Gender', qualification:'Qualification', address:'Address'}
const genders = ['Male','Female','Other','Prefer not to say']
const message = e => e.response?.data?.error || 'Connection failed. Please try again.'
const dateTime = value => value ? new Date(value).toLocaleString() : 'Unavailable'

export function CycleNotice({cycle}) {
  if (!cycle) return <p role="status">Loading admission dates…</p>
  return <div className="cycle-note"><strong>{cycle.name || 'Admissions'} · {cycle.status}</strong><p>{cycle.name ? `Opens ${cycle.opens} · Closes ${cycle.closes} (end of day, ${cycle.timezone})` : 'No deadline has been configured.'}</p></div>
}

export function Catalogue({apply}) {
  const [result,setResult] = useState(null)
  const [error,setError] = useState('')
  const [attempt,retry] = useState(0)
  const [department,filter] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    Promise.all(['/courses','/cycle'].map(path => api.get(path,{signal:controller.signal})))
      .then(([courses,cycle]) => setResult({courses:courses.data,cycle:cycle.data}))
      .catch(e => { if (!controller.signal.aborted) setError(message(e)) })
    return () => controller.abort()
  },[attempt])
  const filtered = result?.courses.filter(c => !department || c.department === department)
  return <main className="public-page catalogue"><p className="eyebrow">University admissions</p><h1>Course catalogue</h1>
    {error ? <div role="alert">{error} <button onClick={()=>{setError('');retry(attempt+1)}}>Try again</button></div> : !result ? <p role="status">Loading courses…</p> : <>
    <CycleNotice cycle={result.cycle}/><label>Department<select aria-label="Department" value={department} onChange={e=>filter(e.target.value)}><option value="">All departments</option>{[...new Set(result.courses.map(c=>c.department))].sort().map(d=><option key={d}>{d}</option>)}</select></label>
    <ul>{filtered.map(c=><li key={c.id}><div><h2>{c.course_name}</h2><p>{c.department}</p></div><button className="primary" aria-label={'Apply for '+c.course_name} onClick={()=>apply(c.id)}>Apply</button></li>)}</ul>
    {!filtered.length && <p>No courses available.</p>}</>}
  </main>
}

export function CycleEditor({cycle,onSave}) {
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  return <section className="cycle-settings"><h2>Admission cycle</h2><CycleNotice cycle={cycle}/>
    <form onSubmit={async e=>{
      e.preventDefault()
      const values=Object.fromEntries(new FormData(e.currentTarget))
      setBusy(true);setError('')
      try {const {data}=await api.put('/admin/cycle',values);onSave(data)} catch(err){setError(message(err))} finally{setBusy(false)}
    }}>
    <label>Cycle name<input name="name" defaultValue={cycle.name || ''} required maxLength={100}/></label>
    <label>Opening date<input type="date" name="opens" defaultValue={cycle.opens} required/></label>
    <label>Closing date<input type="date" name="closes" defaultValue={cycle.closes} required/></label>
    <label>Timezone<input name="timezone" defaultValue={cycle.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone} required/></label>
    <button disabled={busy}>Save admission cycle</button>{error && <p role="alert">{error}</p>}</form></section>
}

export function DecisionHistory({entries}) {
  if (!entries.length) return <p>No recorded decision history.</p>
  return <ol className="history">{entries.map((entry,i)=><li key={i}><strong>{entry.status}</strong> · {dateTime(entry.decided_at)}{entry.admin_name && <> · {entry.admin_name} (#{entry.admin_id})</>}<p>{entry.remarks}</p></li>)}</ol>
}

export function Receipt({record,history,decision}) {
  return <section className="receipt"><p className="eyebrow">Student admissions</p><h1>{decision ? 'Admission decision' : 'Submission receipt'}</h1>
    <dl><dt>Application ID</dt><dd>#{record.id}</dd><dt>Course</dt><dd>{record.course_name}</dd><dt>Submitted</dt><dd>{dateTime(record.created_at)}</dd><dt>Current status</dt><dd>{record.status}</dd></dl>
    {record.remarks && <p>Remarks: {record.remarks}</p>}
    {decision && <><h2>Decision history</h2><DecisionHistory entries={history}/></>}
    <button className="no-print" onClick={()=>window.print()}>Print receipt</button></section>
}

export function ApplicationForm({courses,draft,selected,cycle,onSaved,onSubmitted}) {
  const [values,setValues] = useState(()=>({...draft,course_id:selected || draft?.course_id || ''}))
  const [review,setReview] = useState(false)
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState('')
  const locked = useRef(false)
  function props(name) {
    return {name, 'aria-label':labels[name],required:true,value:values[name] || '',onChange:e=>setValues({...values,[name]:e.target.value})}
  }
  async function persist(final) {
    if (locked.current) return
    locked.current=true;setBusy(true);setNotice('')
    try {
      if (final) {
        try { await api.post('/registration',values) }
        catch(e) {
          if(e.response?.status !== 409) throw e
          const existing=await api.get('/registration')
          if (!existing.data) throw e
        }
        await onSubmitted()
      } else {
        const {data}=await api.put('/draft',values)
        onSaved(data);setNotice('Draft saved.')
      }
    } catch(e){setNotice(message(e))} finally{locked.current=false;setBusy(false)}
  }
  return <section><h1>{review ? 'Review application' : 'Student registration'}</h1><CycleNotice cycle={cycle}/>
    {review ? <><dl>{Object.entries(labels).map(([name,label])=><div key={name}><dt>{label}</dt><dd>{name==='course_id' ? courses.find(c=>String(c.id)===String(values.course_id))?.course_name : values[name]}</dd></div>)}</dl>
    <div className="actions"><button disabled={busy} onClick={()=>setReview(false)}>Edit details</button><button disabled={busy || cycle.status!=='Open'} onClick={()=>persist(true)}>Submit application</button></div></> :
    <form className="application-grid" onSubmit={e=>{e.preventDefault();setReview(true);setNotice('')}}>
    <label>Course<select {...props('course_id')}><option value="">Select a course</option>{courses.map(c=><option key={c.id} value={c.id}>{c.course_name} — {c.department}</option>)}</select></label>
    <label>Phone<input {...props('phone')} type="tel" maxLength={15}/></label>
    <label>Date of birth<input {...props('dob')} type="date"/></label>
    <label>Gender<select {...props('gender')}><option value="">Select</option>{genders.map(g=><option key={g}>{g}</option>)}</select></label>
    <label>Qualification<input {...props('qualification')} maxLength={100}/></label>
    <label>Address<textarea {...props('address')} maxLength={2000}/></label>
    <button type="button" disabled={busy} onClick={()=>persist(false)}>Save draft</button>
    <button disabled={busy || cycle.status!=='Open'}>Review application</button></form>}
    <p role="status" aria-live="polite">{busy ? 'Saving…' : notice}</p></section>
}

