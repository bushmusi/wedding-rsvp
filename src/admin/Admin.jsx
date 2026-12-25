import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { adminLogin, adminRequest, adminToken } from '../api'
import { config, dates, weddingDate, KINDS, eventFor } from '../config'
import { inviteLink, shareTargets } from './share'
import { downloadTemplate, MAX_ROWS, normalizePhone, parseDelimited, readGuestFile, validateGuests } from './guestImport'

// ── small UI pieces ──────────────────────────────────────────
const btn = 'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors disabled:opacity-50'
const btnPrimary = `${btn} bg-[#1F4D3F] text-white hover:bg-[#183E33]`
const btnGhost = `${btn} border border-stone-300 bg-white text-stone-700 hover:bg-stone-50`
const input = 'w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-[#1F4D3F] focus:ring-1 focus:ring-[#1F4D3F]'

// Status colours: validated categorical slots 1–3, always shown with a text label
// The three kinds of invitation (private: guests never see this)
const KIND_LABEL = Object.fromEntries(KINDS.map((k) => [k, config.guestKinds[k].label.en]))
const KIND_STYLE = { full: 'bg-emerald-50 text-emerald-800', ceremony: 'bg-sky-50 text-sky-800', lunch: 'bg-amber-50 text-amber-900' }
function KindTag({ kind }) {
  const k = KIND_LABEL[kind] ? kind : 'full'
  return <span className={`inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium ${KIND_STYLE[k]}`}>{KIND_LABEL[k]}</span>
}
function KindSelect({ value, onChange, className, ...rest }) {
  return (
    <select className={className} value={value} onChange={onChange} {...rest}>
      {KINDS.map((k) => (
        <option key={k} value={k}>
          {KIND_LABEL[k]}
        </option>
      ))}
    </select>
  )
}

const STATUS = {
  yes: { color: '#257de0', label: 'Attending' },
  no: { color: '#f47230', label: 'Declined' },
  pending: { color: '#00b894', label: 'Awaiting reply' },
}

const fmtWhen = (s) => {
  if (!s) return '—'
  const d = new Date(s.replace(' ', 'T') + 'Z')
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}
const statusOf = (inv) => (inv.response_id == null ? 'pending' : inv.attending === 1 ? 'yes' : 'no')

function Badge({ status }) {
  const s = STATUS[status]
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-800">
      <span className="h-2 w-2 rounded-full" style={{ background: s.color }} aria-hidden="true" />
      {s.label}
    </span>
  )
}

function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white p-5 shadow-xl ${wide ? 'sm:max-w-5xl' : 'sm:max-w-lg'}`} onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-stone-900">{title}</h2>
          <button onClick={onClose} className="rounded-full p-1 text-2xl leading-none text-stone-400 hover:text-stone-700" aria-label="Close">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function useToast() {
  const [msg, setMsg] = useState('')
  useEffect(() => {
    if (!msg) return
    const id = setTimeout(() => setMsg(''), 2200)
    return () => clearTimeout(id)
  }, [msg])
  const el = msg ? (
    <div role="status" className="fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-stone-900 px-4 py-2 text-sm text-white shadow-lg">
      {msg}
    </div>
  ) : null
  return [setMsg, el]
}

async function copy(text, toast, label = 'Copied') {
  try {
    await navigator.clipboard.writeText(text)
    toast(label)
  } catch {
    window.prompt('Copy this:', text)
  }
}

// ── login ────────────────────────────────────────────────────
function Login({ onDone }) {
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      const { token } = await adminLogin(pw)
      adminToken.set(token)
      onDone()
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#10261F] p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-white p-7 shadow-2xl">
        <p className="text-center font-script text-4xl text-[#1F4D3F]">{config.initials.en}</p>
        <h1 className="mt-2 text-center text-lg font-semibold text-stone-900">Wedding dashboard</h1>
        <p className="mb-5 text-center text-sm text-stone-500">Sign in to manage guests and RSVPs</p>
        <label htmlFor="pw" className="mb-1 block text-sm text-stone-700">
          Password
        </label>
        <input id="pw" type="password" autoFocus autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} className={input} />
        {err && (
          <p role="alert" className="mt-2 text-sm text-red-600">
            {err}
          </p>
        )}
        <button disabled={busy || !pw} className={`${btnPrimary} mt-4 w-full py-2.5`}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  )
}

// ── overview ─────────────────────────────────────────────────
function Tile({ label, value, sub }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums text-stone-900">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-stone-500">{sub}</p>}
    </div>
  )
}

function Card({ title, children, action }) {
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-stone-900">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

function StatusBar({ counts }) {
  const total = counts.yes + counts.no + counts.pending
  return (
    <div>
      <div className="flex h-4 w-full gap-[2px] overflow-hidden rounded-[4px] bg-stone-100" role="img" aria-label={`Attending ${counts.yes}, declined ${counts.no}, awaiting ${counts.pending}`}>
        {total > 0 &&
          ['yes', 'no', 'pending'].map((k) =>
            counts[k] ? <span key={k} title={`${STATUS[k].label}: ${counts[k]}`} style={{ width: `${(counts[k] / total) * 100}%`, background: STATUS[k].color }} /> : null,
          )}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {['yes', 'no', 'pending'].map((k) => (
          <li key={k} className="flex items-center gap-2 text-stone-700">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: STATUS[k].color }} aria-hidden="true" />
            {STATUS[k].label} <span className="font-semibold tabular-nums text-stone-900">{counts[k]}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function DailyChart({ timeline }) {
  const [hover, setHover] = useState(null)
  if (!timeline.length) return <p className="text-sm text-stone-500">No replies yet.</p>
  const days = timeline.slice(-30)
  const max = Math.max(1, ...days.map((d) => d.n))
  return (
    <div className="relative">
      <div className="flex h-36 items-end gap-[2px] border-b border-stone-200" onMouseLeave={() => setHover(null)}>
        {days.map((d, i) => (
          <button
            key={d.day}
            type="button"
            className="group flex h-full max-w-[40px] flex-1 items-end focus:outline-none"
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            aria-label={`${d.day}: ${d.n} replies, ${d.yes} coming`}
          >
            <span className={`block w-full rounded-t-[4px] ${hover === i ? 'bg-[#10261F]' : 'bg-[#1F4D3F]'}`} style={{ height: `${(d.n / max) * 100}%`, minHeight: 2 }} />
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-stone-500">
        <span>{days[0].day}</span>
        <span>{days[days.length - 1].day}</span>
      </div>
      {hover != null && (
        <div className="pointer-events-none absolute -top-2 rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs text-white shadow" style={{ left: `${Math.min(80, (hover / days.length) * 100)}%` }}>
          <p className="font-semibold">{days[hover].day}</p>
          <p>
            {days[hover].n} replies · {days[hover].yes} coming
          </p>
        </div>
      )}
    </div>
  )
}

function Overview({ summary, goto }) {
  if (!summary) return <p className="text-stone-500">Loading…</p>
  const { invites, responses: r, byKind = {}, timeline, recent, config: c } = summary
  const daysLeft = Math.ceil((weddingDate - new Date()) / 86400000)
  const deadlineLeft = c.deadline ? Math.ceil((new Date(`${c.deadline}T23:59:59+03:00`) - new Date()) / 86400000) : null
  const pctReplied = invites.total ? Math.round((invites.responded / invites.total) * 100) : 0
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Coming" value={r.yes} sub={`${r.no} can't come`} />
        <Tile label="Invitations" value={invites.total} sub={`${invites.shared} sent · ${invites.opened} opened`} />
        <Tile label="Replied" value={`${pctReplied}%`} sub={`${invites.responded} of ${invites.total} invitations`} />
        <Tile label="Wedding in" value={daysLeft > 0 ? `${daysLeft} days` : 'Today 🎉'} sub={dates.enLong} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card
            title="Invitation status"
            action={
              invites.pending > 0 && (
                <button className="text-sm font-medium text-[#1F4D3F] hover:underline" onClick={() => goto('guests', 'pending')}>
                  Remind {invites.pending} pending →
                </button>
              )
            }
          >
            <StatusBar counts={{ yes: r.yes, no: r.no, pending: invites.pending }} />
            <p className="mt-3 text-xs text-stone-500">
              {r.openResponses > 0 ? `${r.openResponses} replies came from guests without a personal link.` : 'Each invitation counts once.'}
            </p>
          </Card>
        </div>
        <Card title="RSVP deadline">
          {c.deadline ? (
            <>
              <p className="text-2xl font-semibold text-stone-900">{new Date(`${c.deadline}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
              <p className="mt-1 text-sm text-stone-600">{!c.rsvpOpen ? '🔒 RSVPs are closed' : deadlineLeft > 0 ? `✅ Open · ${deadlineLeft} days left` : '✅ Open · last day'}</p>
            </>
          ) : (
            <p className="text-sm text-stone-600">{c.rsvpOpen ? '✅ Open, no deadline set' : '🔒 RSVPs are closed'}</p>
          )}
          <button className="mt-3 text-sm font-medium text-[#1F4D3F] hover:underline" onClick={() => goto('settings')}>
            Change →
          </button>
        </Card>
      </div>

      <Card title="By invitation">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="py-2 pr-3 font-medium">Invited to</th>
                <th className="px-3 py-2 text-right font-medium">Invitations</th>
                <th className="px-3 py-2 text-right font-medium">Awaiting reply</th>
                <th className="px-3 py-2 text-right font-medium">Coming</th>
                <th className="py-2 pl-3 text-right font-medium">Can't come</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {KINDS.map((k) => {
                const x = byKind[k] || {}
                return (
                  <tr key={k}>
                    <td className="py-2 pr-3">
                      <KindTag kind={k} />
                      <span className="ml-2 text-xs text-stone-500">{new Date(config.guestKinds[k].date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{x.invites ?? 0}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{x.pending ?? 0}</td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-stone-900">{x.yes ?? 0}</td>
                    <td className="py-2 pl-3 text-right tabular-nums">{x.no ?? 0}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-stone-500">Replies from the general link (no personal link) count under Full program.</p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card title="Replies per day">
            <DailyChart timeline={timeline} />
          </Card>
        </div>
        <Card title="Replies">
          <dl className="space-y-2 text-sm">
            {[
              ['Coming', r.yes],
              ["Can't come", r.no],
              ['Voice notes', r.voiceNotes],
              ['Written wishes', r.messages],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between border-b border-stone-100 pb-2 last:border-0">
                <dt className="text-stone-600">{k}</dt>
                <dd className="font-semibold tabular-nums text-stone-900">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      <div>
        <Card
          title="Latest activity"
          action={
            <button className="text-sm font-medium text-[#1F4D3F] hover:underline" onClick={() => goto('responses')}>
              All replies →
            </button>
          }
        >
          {recent.length ? (
            <ul className="divide-y divide-stone-100">
              {recent.map((x) => (
                <li key={x.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-stone-900">{x.name}</p>
                    {x.message && <p className="truncate text-stone-500">“{x.message}”</p>}
                  </div>
                  <div className="shrink-0 text-right">
                    <Badge status={x.attending ? 'yes' : 'no'} />
                    <p className="mt-0.5 text-[11px] text-stone-400">{fmtWhen(x.updated_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-stone-500">No replies yet. Add guests and send their personal links.</p>
          )}
        </Card>
      </div>
    </div>
  )
}

// ── guests (invites) ─────────────────────────────────────────
const EMPTY_INVITE = { name: '', phone: '', lang: 'am', notes: '', kind: 'full' }

function InviteForm({ initial, onSave, onCancel }) {
  const [f, setF] = useState({ ...EMPTY_INVITE, ...initial })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      await onSave(f)
    } catch (e) {
      setErr(e.message)
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label className="mb-1 block text-sm text-stone-700">Name on invitation *</label>
        <input className={input} value={f.name} onChange={set('name')} placeholder="e.g. Abebe & Family" autoFocus required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-sm text-stone-700">Phone</label>
          <input className={input} value={f.phone} onChange={set('phone')} placeholder="09…" inputMode="tel" />
        </div>
        <div className="col-span-2">
          <label className="mb-1 block text-sm text-stone-700">Invited to</label>
          <KindSelect className={input} value={f.kind || 'full'} onChange={set('kind')} />
        </div>
        <div>
          <label className="mb-1 block text-sm text-stone-700">Message language</label>
          <select className={input} value={f.lang} onChange={set('lang')}>
            <option value="am">Amharic</option>
            <option value="en">English</option>
          </select>
        </div>
      </div>
      <div>
        <label className="mb-1 block text-sm text-stone-700">Private notes</label>
        <input className={input} value={f.notes} onChange={set('notes')} placeholder="Only visible here" />
      </div>
      {initial?.code && (
        <div>
          <label htmlFor="inv-link" className="mb-1 block text-sm text-stone-700">
            Personal link
          </label>
          <div className="flex items-center overflow-hidden rounded-lg border border-stone-300 focus-within:border-[#1F4D3F] focus-within:ring-1 focus-within:ring-[#1F4D3F]">
            <span className="shrink-0 bg-stone-50 px-2.5 py-2 text-sm text-stone-500">{window.location.host}/</span>
            <input
              id="inv-link"
              className="w-full min-w-0 px-2 py-2 text-sm outline-none"
              value={f.code}
              onChange={(e) => setF((x) => ({ ...x, code: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-{2,}/g, '-') }))}
              maxLength={40}
            />
          </div>
          {initial.shared_at && f.code !== initial.code && <p className="mt-1 text-xs text-amber-700">This guest was already sent their link. The old link will stop working.</p>}
        </div>
      )}
      {err && <p className="text-sm text-red-600">{err}</p>}
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className={btnGhost} onClick={onCancel}>
          Cancel
        </button>
        <button className={btnPrimary} disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  )
}

function ImportGuests({ invites, onDone, onCancel, defaultKind = 'full' }) {
  const [kind, setKind] = useState(defaultKind)
  const [step, setStep] = useState('choose') // choose | preview
  const [mode, setMode] = useState('file') // file | paste
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState('')
  const [result, setResult] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [skipDuplicates, setSkipDuplicates] = useState(true)
  const [problemsOnly, setProblemsOnly] = useState(false)
  const fileRef = useRef(null)

  const check = (rows, name) => {
    const r = validateGuests(rows, invites, kind)
    if (!r.rows.length) return setErr('No guests found. Is the list on the first sheet, with one guest per row?')
    setResult(r)
    setFileName(name)
    setProblemsOnly(r.summary.errors > 0)
    setStep('preview')
  }
  const onFile = async (file) => {
    if (!file) return
    setErr('')
    setBusy(true)
    try {
      check(await readGuestFile(file), file.name)
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  const importable = result ? result.rows.filter((r) => !r.errors.length && !(skipDuplicates && r.duplicate)) : []
  const submit = async () => {
    setBusy(true)
    setErr('')
    try {
      const { added } = await adminRequest('/invites/bulk', { method: 'POST', body: JSON.stringify({ rows: importable.map((r) => r.data) }) })
      onDone(added)
    } catch (e) {
      setErr(e.message)
      setBusy(false)
    }
  }

  if (step === 'choose') {
    return (
      <div className="space-y-4">
        <label className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm">
          <span className="font-medium text-stone-800">These guests are invited to</span>
          <KindSelect className={`${input} w-auto py-1.5`} value={kind} onChange={(e) => setKind(e.target.value)} />
        </label>
        <div className="flex gap-1 rounded-lg bg-stone-100 p-1 text-sm" role="tablist">
          {[
            ['file', 'Upload Excel / CSV'],
            ['paste', 'Paste a list'],
          ].map(([k, l]) => (
            <button key={k} role="tab" aria-selected={mode === k} onClick={() => (setMode(k), setErr(''))} className={`flex-1 rounded-md px-3 py-1.5 ${mode === k ? 'bg-white font-medium shadow-sm' : 'text-stone-600'}`}>
              {l}
            </button>
          ))}
        </div>
        {mode === 'file' ? (
          <>
            <input ref={fileRef} type="file" accept=".xlsx,.csv,.tsv,.txt,.xls" hidden onChange={(e) => (onFile(e.target.files[0]), (e.target.value = ''))} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => (e.preventDefault(), setDragging(true))}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => (e.preventDefault(), setDragging(false), onFile(e.dataTransfer.files[0]))}
              disabled={busy}
              className={`flex w-full flex-col items-center gap-1 rounded-xl border-2 border-dashed px-4 py-10 text-center ${dragging ? 'border-[#1F4D3F] bg-emerald-50' : 'border-stone-300 hover:border-[#1F4D3F] hover:bg-stone-50'}`}
            >
              <span className="text-3xl" aria-hidden="true">
                📄
              </span>
              <span className="font-medium text-stone-900">{busy ? 'Reading…' : 'Choose an Excel or CSV file'}</span>
              <span className="text-sm text-stone-500">or drop it here · .xlsx or .csv</span>
            </button>
            <div className="rounded-xl bg-stone-50 p-3 text-sm text-stone-600">
              <p>
                Columns: <b>Name</b> (required), <b>Phone</b>, <b>Language</b> (Amharic / English), <b>Notes</b>, and optionally <b>Invited to</b> (Full / Church / Lunch) to override the choice above for a row. Amharic headers like ስም and ስልክ work too.
              </p>
              <button type="button" onClick={() => downloadTemplate().catch((e) => setErr(e.message))} className="mt-2 font-medium text-[#1F4D3F] hover:underline">
                ⬇ Download the Excel template
              </button>
            </div>
          </>
        ) : (
          <>
            <textarea className={`${input} h-48 font-mono text-xs`} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Name, Phone, Language\nAbebe Kebede, 0911223344\nTigist & Family, 0922334455, English'} />
            <p className="text-xs text-stone-500">One guest per line, separated by commas or tabs. You can paste straight from Excel or Google Sheets.</p>
          </>
        )}
        {err && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {err}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button className={btnGhost} onClick={onCancel}>
            Cancel
          </button>
          {mode === 'paste' && (
            <button className={btnPrimary} disabled={!text.trim()} onClick={() => (setErr(''), check(parseDelimited(text.trim()), 'Pasted list'))}>
              Check list →
            </button>
          )}
        </div>
      </div>
    )
  }

  const { rows, summary } = result
  const shown = problemsOnly ? rows.filter((r) => r.errors.length || r.warnings.length) : rows
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-stone-500">{fileName}:</span>
        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-800">✓ {summary.total - summary.errors} valid</span>
        {summary.errors > 0 && <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-red-700">✕ {summary.errors} with errors (will be skipped)</span>}
        {summary.duplicates > 0 && <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-800">⚠ {summary.duplicates} possible duplicates</span>}
      </div>
      {summary.tooMany && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">This list has more than {MAX_ROWS} guests. Please split it into smaller files.</p>}
      {!result.hasHeader && <p className="text-xs text-stone-500">No header row found, so columns are read in this order: Name, Phone, Language, Notes.</p>}

      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" className="h-4 w-4 accent-[#1F4D3F]" checked={problemsOnly} onChange={(e) => setProblemsOnly(e.target.checked)} />
          Show only rows with problems
        </label>
        {summary.duplicates > 0 && (
          <label className="flex items-center gap-2">
            <input type="checkbox" className="h-4 w-4 accent-[#1F4D3F]" checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)} />
            Skip possible duplicates
          </label>
        )}
      </div>

      <div className="max-h-[48vh] overflow-auto rounded-xl border border-stone-200">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="sticky top-0 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-3 py-2 font-medium">Row</th>
              <th className="px-3 py-2 font-medium">Name</th>
              <th className="px-3 py-2 font-medium">Phone</th>
              <th className="px-3 py-2 font-medium">Invited to</th>
              <th className="px-3 py-2 font-medium">Lang</th>
              <th className="px-3 py-2 font-medium">Check</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {shown.map((r) => {
              const bad = r.errors.length > 0
              const skipped = bad || (skipDuplicates && r.duplicate)
              return (
                <tr key={r.line} className={`align-top ${bad ? 'bg-red-50/60' : r.warnings.length ? 'bg-amber-50/50' : ''} ${skipped ? 'text-stone-400' : ''}`}>
                  <td className="px-3 py-2 tabular-nums text-stone-500">{r.line}</td>
                  <td className="px-3 py-2 font-medium">{r.data.name || <span className="italic text-red-600">missing</span>}</td>
                  <td className="px-3 py-2 tabular-nums">{r.data.phone || '—'}</td>
                  <td className="px-3 py-2">
                    <KindTag kind={r.data.kind} />
                  </td>
                  <td className="px-3 py-2">{r.data.lang === 'en' ? 'EN' : 'AM'}</td>
                  <td className="px-3 py-2 text-xs">
                    {r.errors.map((m) => (
                      <p key={m} className="text-red-700">
                        ✕ {m}
                      </p>
                    ))}
                    {r.warnings.map((m) => (
                      <p key={m} className="text-amber-800">
                        ⚠ {m}
                      </p>
                    ))}
                    {!bad && !r.warnings.length && <span className="text-emerald-700">✓ OK</span>}
                    {skipped && !bad && <p className="text-stone-500">Will be skipped</p>}
                  </td>
                </tr>
              )
            })}
            {!shown.length && (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-emerald-700">
                  ✓ No problems found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {summary.errors > 0 && <p className="text-xs text-stone-500">Fix the rows marked ✕ in your file and upload it again, or import the valid rows now and add the rest by hand.</p>}
      {err && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {err}
        </p>
      )}
      <div className="flex flex-wrap justify-between gap-2">
        <button className={btnGhost} onClick={() => (setStep('choose'), setResult(null), setErr(''))}>
          ← Choose another file
        </button>
        <button className={btnPrimary} disabled={busy || !importable.length || summary.tooMany} onClick={submit}>
          {busy ? 'Importing…' : `Import ${importable.length} guest${importable.length === 1 ? '' : 's'}`}
        </button>
      </div>
    </div>
  )
}

function ShareDialog({ invite, kind, deadline, onSent, onClose, toast }) {
  const s = shareTargets(invite, kind, deadline)
  const mark = () => onSent(invite, kind)
  const link = (href, label, color) =>
    href && (
      <a href={href} target="_blank" rel="noreferrer" onClick={mark} className={`${btn} py-3 text-white`} style={{ background: color }}>
        {label}
      </a>
    )
  return (
    <Modal title={kind === 'invite' ? `Send invitation to ${invite.name}` : `Remind ${invite.name}`} onClose={onClose}>
      <p className="whitespace-pre-wrap rounded-xl bg-stone-50 p-3 text-sm text-stone-800">{s.text}</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {link(s.whatsapp, 'WhatsApp', '#1F8F4E')}
        {link(s.telegram, 'Telegram', '#2A7FBF')}
        {link(s.sms, 'SMS', '#4B5563')}
        <button
          className={btnGhost}
          onClick={() => {
            copy(s.text, toast, 'Message copied')
            mark()
          }}
        >
          Copy message
        </button>
      </div>
      {!invite.phone && <p className="mt-3 text-xs text-stone-500">No phone number saved: WhatsApp and Telegram will ask you to choose the contact.</p>}
    </Modal>
  )
}

/** Always-visible "new guest" row at the top of the guest table. */
function AddGuestRow({ invites, onAdded, toast, kind }) {
  const [f, setF] = useState({ ...EMPTY_INVITE, kind })
  useEffect(() => setF((x) => ({ ...x, kind })), [kind])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const nameRef = useRef(null)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const submit = async (e) => {
    e.preventDefault()
    if (!f.name.trim()) {
      setErr('Enter a name')
      nameRef.current?.focus()
      return
    }
    const ph = normalizePhone(f.phone)
    if (ph.error) return setErr(ph.error)
    const row = { ...f, phone: ph.phone }
    const digits = (p) => String(p || '').replace(/\D/g, '').slice(-9)
    const dup = invites.find(
      (i) => i.name.trim().toLowerCase() === f.name.trim().toLowerCase() || (row.phone && digits(i.phone) && digits(i.phone) === digits(row.phone)),
    )
    if (dup && !window.confirm(`${dup.name}${dup.phone ? ` (${dup.phone})` : ''} is already on the list. Add anyway?`)) return
    setBusy(true)
    setErr('')
    try {
      const { invite } = await adminRequest('/invites', { method: 'POST', body: JSON.stringify(row) })
      toast(`${invite.name} added`)
      // Fresh row; keep the language since guests are usually entered in batches
      setF((x) => ({ ...EMPTY_INVITE, lang: x.lang, kind: x.kind }))
      onAdded(invite)
      nameRef.current?.focus()
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }
  const cell = 'px-2 py-2.5 align-top'
  const field = `${input} py-1.5`
  return (
    <tr className="bg-emerald-50/60">
      <td className={`${cell} pl-4`}>
        <form id="add-guest" onSubmit={submit} />
        <input ref={nameRef} form="add-guest" className={field} value={f.name} onChange={set('name')} placeholder="New guest name *" aria-label="New guest name" autoFocus />
        <input form="add-guest" className={`${field} mt-1.5 text-xs`} value={f.notes} onChange={set('notes')} placeholder="Private note (optional)" aria-label="Private note" />
        {err && (
          <p role="alert" className="mt-1 text-xs text-red-600">
            {err}
          </p>
        )}
      </td>
      <td className={cell}>
        <input form="add-guest" className={field} value={f.phone} onChange={set('phone')} placeholder="09…" inputMode="tel" aria-label="Phone" />
      </td>
      <td className={cell}>
        <KindSelect form="add-guest" className={field} value={f.kind} onChange={set('kind')} aria-label="Invited to" />
      </td>
      <td className={cell}>
        <select form="add-guest" className={field} value={f.lang} onChange={set('lang')} aria-label="Message language">
          <option value="am">Amharic</option>
          <option value="en">English</option>
        </select>
      </td>
      <td className={`${cell} text-xs text-stone-500`}>
        <p className="pt-2">New</p>
      </td>
      <td className={`${cell} pr-4 text-right`}>
        <button form="add-guest" type="submit" disabled={busy} className={`${btnPrimary} whitespace-nowrap px-5 py-1.5`}>
          {busy ? 'Adding…' : '+ Add'}
        </button>
      </td>
    </tr>
  )
}

function Guests({ invites: allInvites, reload, deadline, toast, initialFilter }) {
  const [kindTab, setKindTab] = useState('all')
  const invites = useMemo(() => (kindTab === 'all' ? allInvites : allInvites.filter((i) => (i.kind || 'full') === kindTab)), [allInvites, kindTab])
  const kindCounts = useMemo(() => {
    const c = { all: allInvites.length }
    KINDS.forEach((k) => (c[k] = allInvites.filter((i) => (i.kind || 'full') === k).length))
    return c
  }, [allInvites])
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState(initialFilter || 'all')
  const [modal, setModal] = useState(null) // {type:'edit'|'bulk'|'share', ...}
  const [justAdded, setJustAdded] = useState(null)
  const onAdded = (inv) => {
    // Make sure the new guest is visible under the current filter/search
    if (!['all', 'pending', 'unsent'].includes(filter)) setFilter('all')
    if (kindTab !== 'all' && inv.kind !== kindTab) setKindTab(inv.kind)
    setQ('')
    setJustAdded(inv.id)
    setTimeout(() => setJustAdded((id) => (id === inv.id ? null : id)), 4000)
    reload()
  }
  useEffect(() => setFilter(initialFilter || 'all'), [initialFilter])

  const counts = useMemo(() => {
    const c = { all: invites.length, pending: 0, yes: 0, no: 0, unsent: 0 }
    invites.forEach((i) => {
      c[statusOf(i)]++
      if (!i.shared_at) c.unsent++
    })
    return c
  }, [invites])

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    return invites.filter((i) => {
      if (filter === 'unsent' ? i.shared_at : filter !== 'all' && statusOf(i) !== filter) return false
      return !term || `${i.name} ${i.phone} ${i.notes} ${i.code}`.toLowerCase().includes(term)
    })
  }, [invites, q, filter])

  const save = async (f) => {
    await adminRequest(`/invites/${modal.invite.id}`, { method: 'PUT', body: JSON.stringify(f) })
    setModal(null)
    toast('Saved')
    reload()
  }
  const remove = async (inv) => {
    if (!window.confirm(`Delete the invitation for ${inv.name}? Their personal link will stop working.`)) return
    await adminRequest(`/invites/${inv.id}`, { method: 'DELETE' })
    toast('Deleted')
    reload()
  }
  const onSent = async (inv, kind) => {
    await adminRequest(`/invites/${inv.id}/${kind === 'invite' ? 'shared' : 'reminded'}`, { method: 'POST' })
    reload()
  }
  const copyAllReminders = () => {
    const pending = invites.filter((i) => statusOf(i) === 'pending')
    const text = pending.map((i) => `${i.name}${i.phone ? ` (${i.phone})` : ''}\n${shareTargets(i, 'reminder', deadline).text}`).join('\n\n')
    copy(text, toast, `${pending.length} reminders copied`)
  }

  const FILTERS = [
    ['all', 'All'],
    ['pending', 'Awaiting reply'],
    ['yes', 'Attending'],
    ['no', 'Declined'],
    ['unsent', 'Not sent yet'],
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input className={`${input} max-w-xs`} placeholder="Search name, phone, notes…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search guests" />
        <div className="ml-auto flex flex-wrap gap-2">
          {counts.pending > 0 && (
            <button className={btnGhost} onClick={copyAllReminders}>
              Copy all reminders
            </button>
          )}
          <button className={btnGhost} onClick={() => setModal({ type: 'bulk' })}>
            Import list
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-1 border-b border-stone-200" role="tablist" aria-label="Kind of invitation">
        {[['all', 'All invitations'], ...KINDS.map((k) => [k, KIND_LABEL[k]])].map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={kindTab === k}
            onClick={() => setKindTab(k)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${kindTab === k ? 'border-[#1F4D3F] text-[#1F4D3F]' : 'border-transparent text-stone-500 hover:text-stone-800'}`}
          >
            {label} <span className="tabular-nums opacity-60">{kindCounts[k]}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter guests">
        {FILTERS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className={`rounded-full px-3 py-1 text-sm ${filter === k ? 'bg-[#1F4D3F] text-white' : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-50'}`}>
            {label} <span className="tabular-nums opacity-70">{counts[k]}</span>
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
        <table className="w-full min-w-[1080px] text-left text-sm">
          <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="w-36 px-2 py-3 font-medium">Phone</th>
              <th className="w-48 px-2 py-3 font-medium">Invited to</th>
              <th className="w-32 px-2 py-3 font-medium">Language</th>
              <th className="w-44 px-2 py-3 font-medium">Status</th>
              <th className="w-[340px] px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            <AddGuestRow invites={allInvites} onAdded={onAdded} toast={toast} kind={kindTab === 'all' ? 'full' : kindTab} />
            {list.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-stone-500">
                  {invites.length ? 'No guests match this filter.' : kindTab === 'all' ? 'No guests yet. Type a name in the row above and press Enter, or import a list.' : `No guests invited to “${KIND_LABEL[kindTab]}” yet.`}
                </td>
              </tr>
            )}
            {list.map((inv) => {
              const st = statusOf(inv)
              return (
                <tr key={inv.id} className={`align-top transition-colors duration-700 ${justAdded === inv.id ? 'bg-amber-50' : 'hover:bg-stone-50/60'}`}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-stone-900">{inv.name}</p>
                    <p className="text-xs text-stone-400">/{inv.code}</p>
                    {inv.notes && <p className="mt-0.5 text-xs italic text-stone-400">{inv.notes}</p>}
                  </td>
                  <td className="px-2 py-3 tabular-nums text-stone-700">{inv.phone || <span className="text-stone-300">—</span>}</td>
                  <td className="px-2 py-3">
                    <KindTag kind={inv.kind} />
                  </td>
                  <td className="px-2 py-3 text-stone-700">{inv.lang === 'en' ? 'English' : 'Amharic'}</td>
                  <td className="px-2 py-3">
                    <Badge status={st} />
                    <p className="mt-1 text-[11px] leading-snug text-stone-500">
                      {inv.shared_at ? 'Sent' : 'Not sent'} · {inv.opened_at ? `opened ${inv.open_count}×` : 'not opened'}
                      {inv.reminded_count > 0 && ` · reminded ${inv.reminded_count}×`}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5 whitespace-nowrap">
                      <button className={`${btn} bg-[#1F4D3F] px-2.5 py-1.5 text-xs text-white hover:bg-[#183E33]`} onClick={() => setModal({ type: 'share', invite: inv, kind: 'invite' })}>
                        Send
                      </button>
                      {st === 'pending' && (
                        <button className={`${btnGhost} px-2.5 py-1.5 text-xs`} onClick={() => setModal({ type: 'share', invite: inv, kind: 'reminder' })}>
                          Remind
                        </button>
                      )}
                      <button className={`${btnGhost} px-2.5 py-1.5 text-xs`} onClick={() => copy(inviteLink(inv.code), toast, 'Link copied')}>
                        Copy link
                      </button>
                      <button className={`${btnGhost} px-2.5 py-1.5 text-xs`} onClick={() => setModal({ type: 'edit', invite: inv })}>
                        Edit
                      </button>
                      <button className={`${btnGhost} px-2.5 py-1.5 text-xs text-red-600`} onClick={() => remove(inv)} aria-label={`Delete ${inv.name}`}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {modal?.type === 'edit' && (
        <Modal title="Edit guest" onClose={() => setModal(null)}>
          <InviteForm initial={modal.invite} onSave={save} onCancel={() => setModal(null)} />
        </Modal>
      )}
      {modal?.type === 'bulk' && (
        <Modal title="Import guest list" wide onClose={() => setModal(null)}>
          <ImportGuests
            invites={allInvites}
            defaultKind={kindTab === 'all' ? 'full' : kindTab}
            onCancel={() => setModal(null)}
            onDone={(n) => {
              setModal(null)
              toast(`${n} guests added`)
              reload()
            }}
          />
        </Modal>
      )}
      {modal?.type === 'share' && <ShareDialog invite={modal.invite} kind={modal.kind} deadline={deadline} toast={toast} onSent={onSent} onClose={() => setModal(null)} />}
    </div>
  )
}

// ── responses ────────────────────────────────────────────────
function Responses({ responses, reload, toast }) {
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [editing, setEditing] = useState(null)
  const token = adminToken.get()
  const list = responses.filter((r) => {
    if (filter === 'yes' && !r.attending) return false
    if (filter === 'no' && r.attending) return false
    if (filter === 'voice' && !r.voice_file) return false
    if (filter === 'open' && r.invite_id) return false
    const term = q.trim().toLowerCase()
    return !term || `${r.name} ${r.phone} ${r.message} ${r.invite_name || ''}`.toLowerCase().includes(term)
  })
  const remove = async (r) => {
    if (!window.confirm(`Delete the reply from ${r.name}? This cannot be undone.`)) return
    await adminRequest(`/responses/${r.id}`, { method: 'DELETE' })
    toast('Reply deleted')
    reload()
  }
  const saveEdit = async () => {
    await adminRequest(`/responses/${editing.id}`, { method: 'PUT', body: JSON.stringify({ attending: editing.attending ? 'yes' : 'no' }) })
    setEditing(null)
    toast('Saved')
    reload()
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input className={`${input} max-w-xs`} placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search replies" />
        <div className="flex flex-wrap gap-2">
          {[
            ['all', 'All'],
            ['yes', 'Attending'],
            ['no', 'Declined'],
            ['voice', 'Voice notes'],
            ['open', 'No personal link'],
          ].map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} className={`rounded-full px-3 py-1 text-sm ${filter === k ? 'bg-[#1F4D3F] text-white' : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'}`}>
              {l}
            </button>
          ))}
        </div>
      </div>
      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-stone-500">No replies here yet.</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((r) => (
            <article key={r.id} className="flex flex-col rounded-2xl border border-stone-200 bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-stone-900">{r.name}</p>
                  <p className="text-xs text-stone-500">
                    <a href={`tel:${r.phone}`} className="hover:underline">
                      {r.phone}
                    </a>
                    {r.invite_name ? ` · invite: ${r.invite_name}` : ' · no personal link'}
                  </p>
                  <div className="mt-1">
                    <KindTag kind={r.invite_kind || 'full'} />
                  </div>
                </div>
                <Badge status={r.attending ? 'yes' : 'no'} />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                {r.message_hidden === 1 && <span className="rounded bg-stone-100 px-1.5 py-0.5 text-stone-700">Wish hidden</span>}
              </div>
              {r.message && <p className="mt-2 text-sm text-stone-700">“{r.message}”</p>}
              {r.voice_file && <audio controls preload="none" src={`/api/admin/responses/${r.id}/voice?token=${encodeURIComponent(token)}`} className="mt-2 h-9 w-full" />}
              <div className="mt-auto flex items-center justify-between pt-3 text-xs text-stone-400">
                <span>{fmtWhen(r.updated_at)}</span>
                <span className="flex gap-3">
                  <button className="text-stone-600 hover:underline" onClick={() => setEditing({ ...r })}>
                    Edit
                  </button>
                  <button className="text-red-600 hover:underline" onClick={() => remove(r)}>
                    Delete
                  </button>
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
      {editing && (
        <Modal title={`Edit reply from ${editing.name}`} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={!!editing.attending} onChange={(e) => setEditing((x) => ({ ...x, attending: e.target.checked ? 1 : 0 }))} className="h-4 w-4 accent-[#1F4D3F]" />
              Attending
            </label>
            <div className="flex justify-end gap-2">
              <button className={btnGhost} onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button className={btnPrimary} onClick={saveEdit}>
                Save
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ── wishes moderation ────────────────────────────────────────
function Wishes({ responses, reload, toast }) {
  const list = responses.filter((r) => r.message)
  const toggle = async (r) => {
    await adminRequest(`/responses/${r.id}`, { method: 'PUT', body: JSON.stringify({ message_hidden: !r.message_hidden }) })
    toast(r.message_hidden ? 'Wish shown on the site' : 'Wish hidden from the site')
    reload()
  }
  if (!list.length) return <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-stone-500">No wishes yet.</div>
  return (
    <div className="space-y-3">
      <p className="text-sm text-stone-600">Wishes appear on the public site. Hide any you don’t want guests to see.</p>
      {list.map((r) => (
        <div key={r.id} className={`flex items-start justify-between gap-4 rounded-2xl border bg-white p-4 ${r.message_hidden ? 'border-stone-200 opacity-60' : 'border-stone-200'}`}>
          <div>
            <p className="text-stone-800">“{r.message}”</p>
            <p className="mt-1 text-xs text-stone-500">
              {r.name} · {fmtWhen(r.updated_at)}
            </p>
          </div>
          <button className={`${btnGhost} shrink-0 text-xs`} onClick={() => toggle(r)}>
            {r.message_hidden ? 'Show' : 'Hide'}
          </button>
        </div>
      ))}
    </div>
  )
}

// ── settings ─────────────────────────────────────────────────
// ── places (church, Jan 21 lunch) ───────────────────────────
const VENUE_FORMS = [
  { key: 'church', title: 'Church', shownTo: 'Shown to Full program and Bride\'s home + church guests' },
  { key: 'lunch', title: 'Lunch · Jan 21', shownTo: 'Shown to Lunch guests' },
]
function VenueForm({ vkey, title, shownTo, saved, onSaved, toast }) {
  const base = config.venues[vkey]
  const fromSaved = (v = {}) => ({
    name_en: v.name_en || '',
    name_am: v.name_am || '',
    address_en: v.address_en || '',
    address_am: v.address_am || '',
    map: v.map || '',
    pin: v.lat != null ? `${v.lat}, ${v.lng}` : '',
  })
  const [f, setF] = useState(() => fromSaved(saved))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => setF(fromSaved(saved)), [saved])
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  // What guests see now (saved values, or the defaults from config.js)
  const live = eventFor(vkey === 'lunch' ? 'lunch' : 'ceremony', { [vkey]: saved || {} }).venues.find((v) => v.key === vkey)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      // A new link without a typed pin: let the server find the pin from the link
      const linkChanged = f.map.trim() !== (saved?.map || '')
      const body = { ...f, pin: linkChanged && f.pin === fromSaved(saved).pin ? '' : f.pin }
      const d = await adminRequest('/settings', { method: 'PUT', body: JSON.stringify({ venues: { [vkey]: body } }) })
      const v = d.config.venues[vkey]
      onSaved(d)
      toast(v.map && v.lat == null ? 'Saved. Couldn’t find the map pin in that link: add it under Map pin to show the map.' : 'Place saved')
    } catch (e2) {
      setErr(e2.message)
    } finally {
      setBusy(false)
    }
  }
  const field = (k, label, placeholder, extra = {}) => (
    <div className={extra.wide ? 'sm:col-span-2' : ''}>
      <label className="mb-1 block text-xs font-medium text-stone-700" htmlFor={`v-${vkey}-${k}`}>
        {label}
      </label>
      <input id={`v-${vkey}-${k}`} className={input} value={f[k]} onChange={set(k)} placeholder={placeholder} dir="auto" />
      {extra.hint && <p className="mt-1 text-xs text-stone-500">{extra.hint}</p>}
    </div>
  )
  return (
    <form onSubmit={submit} className="py-4 first:pt-0">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-stone-900">{title}</h3>
        <span className="text-xs text-stone-500">{shownTo}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {field('name_en', 'Name (English)', base.name.en)}
        {field('name_am', 'Name (Amharic)', base.name.am)}
        {field('address_en', 'Address (English)', base.address.en)}
        {field('address_am', 'Address (Amharic)', base.address.am)}
        {field('map', 'Google Maps link', 'https://maps.app.goo.gl/…', {
          wide: true,
          hint: 'In Google Maps, open the place, tap Share and copy the link. The map pin is found from the link.',
        })}
        {field('pin', 'Map pin (optional)', '9.0108, 38.7843', {
          wide: true,
          hint: 'Only if the map doesn’t appear: in Google Maps on a computer, right-click the place and click the numbers at the top to copy them.',
        })}
      </div>
      {err && <p className="mt-2 text-sm text-red-700">{err}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button className={btnPrimary} disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </button>
        <span className="text-xs text-stone-500">
          Guests see: <b className="font-medium text-stone-700">{live.name.en}</b> · {live.address.en} · {live.mapsEmbed ? 'map shown' : live.mapsLink ? 'link only, no map' : '“Map coming soon”'}
        </span>
      </div>
      {live.mapsEmbed && <iframe title={`${title} map`} src={live.mapsEmbed} className="mt-3 h-48 w-full rounded-lg border border-stone-200" loading="lazy" />}
    </form>
  )
}

function Settings({ reload, toast }) {
  const [s, setS] = useState(null)
  const [venues, setVenues] = useState({})
  useEffect(() => {
    adminRequest('/settings').then((d) => {
      setS(d.settings)
      setVenues(d.config.venues || {})
    })
  }, [])
  if (!s) return <p className="text-stone-500">Loading…</p>
  const save = async (patch) => {
    const d = await adminRequest('/settings', { method: 'PUT', body: JSON.stringify(patch) })
    setS(d.settings)
    toast('Settings saved')
    reload()
  }
  const Toggle = ({ k, label, hint }) => (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-3">
      <span>
        <span className="block text-sm font-medium text-stone-900">{label}</span>
        <span className="block text-xs text-stone-500">{hint}</span>
      </span>
      <input type="checkbox" className="mt-1 h-5 w-5 accent-[#1F4D3F]" checked={s[k] === '1'} onChange={(e) => save({ [k]: e.target.checked })} />
    </label>
  )
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="lg:col-span-2">
        <Card title="Places">
          <p className="-mt-1 mb-3 text-xs text-stone-500">Empty fields keep the current wording. The dinner place (22, next to Yohannes Kitfo) is set in the code.</p>
          <div className="divide-y divide-stone-100">
            {VENUE_FORMS.map((v) => (
              <VenueForm
                key={v.key}
                vkey={v.key}
                title={v.title}
                shownTo={v.shownTo}
                saved={venues[v.key]}
                toast={toast}
                onSaved={(d) => {
                  setVenues(d.config.venues)
                  setS(d.settings)
                }}
              />
            ))}
          </div>
        </Card>
      </div>
      <Card title="RSVP rules">
        <div className="divide-y divide-stone-100">
          <div className="py-3">
            <label htmlFor="deadline" className="block text-sm font-medium text-stone-900">
              Reply deadline
            </label>
            <p className="mb-2 text-xs text-stone-500">Shown to guests. The form closes automatically after this day (Addis Ababa time).</p>
            <div className="flex gap-2">
              <input id="deadline" type="date" className={`${input} max-w-[12rem]`} value={s.rsvp_deadline} onChange={(e) => setS((x) => ({ ...x, rsvp_deadline: e.target.value }))} />
              <button className={btnPrimary} onClick={() => save({ rsvp_deadline: s.rsvp_deadline })}>
                Save
              </button>
              {s.rsvp_deadline && (
                <button className={btnGhost} onClick={() => save({ rsvp_deadline: '' })}>
                  Remove
                </button>
              )}
            </div>
          </div>
          <Toggle k="rsvp_open" label="Accept RSVPs" hint="Turn off to close the form immediately, regardless of the deadline." />
          <Toggle k="allow_open_rsvp" label="Allow guests without a personal link" hint="When off, only people with a personal invitation link can reply." />
        </div>
      </Card>
      <Card title="Data">
        <div className="space-y-3 text-sm text-stone-700">
          <p>Download every invitation and reply as a spreadsheet (opens in Excel and Google Sheets, Amharic included).</p>
          <a className={btnPrimary} href={`/api/admin/export.csv?token=${encodeURIComponent(adminToken.get())}`}>
            Download CSV
          </a>
          <p className="pt-3">Print the attending list for the gate or the planner.</p>
          <button className={btnGhost} onClick={() => window.print()}>
            Print current page
          </button>
          <p className="pt-3 text-xs text-stone-500">The database lives in <code>data/wedding.db</code> on the server and voice notes in <code>data/voice/</code>. Back up that folder.</p>
        </div>
      </Card>
    </div>
  )
}

// ── photos (Telegram delivery) ───────────────────────────────
const BATCH_STATUS = {
  queued: ['Waiting', 'bg-stone-100 text-stone-700'],
  sending: ['Sending…', 'bg-sky-50 text-sky-800'],
  sent: ['Delivered', 'bg-emerald-50 text-emerald-800'],
  failed: ['Failed', 'bg-red-50 text-red-700'],
}

function Photos({ toast }) {
  const [d, setD] = useState(null)
  const load = useCallback(() => adminRequest('/photos').then(setD).catch((e) => toast(e.message)), [toast])
  useEffect(() => {
    load()
    const id = setInterval(load, 10000)
    return () => clearInterval(id)
  }, [load])
  if (!d) return <p className="text-stone-500">Loading…</p>
  const { telegram: tgs, stats, batches } = d
  const act = async (path, opts, msg) => {
    try {
      await adminRequest(path, opts)
      toast(msg)
      load()
    } catch (e) {
      toast(e.message)
    }
  }
  const steps = [
    [tgs.hasToken, 'Create the bot with @BotFather and put the token in .env as TELEGRAM_BOT_TOKEN'],
    [tgs.hasToken && !!tgs.bot, tgs.bot ? `Bot is running as @${tgs.bot}` : 'Restart the server so the bot starts'],
    [tgs.chatConfigured, 'Send /chatid to your bot (or to a group it is in) and put the number in .env as TELEGRAM_CHAT_ID, then restart'],
  ]
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Telegram connection">
          <p className={`mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm ${tgs.ready ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
            {tgs.ready ? '✓ Connected: photos sent to the bot reach your group' : 'Not connected yet: photos sent to the bot cannot be delivered'}
          </p>
          <ol className="space-y-2 text-sm">
            {steps.map(([ok, text], i) => (
              <li key={i} className="flex gap-2">
                <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${ok ? 'bg-emerald-700 text-white' : 'bg-stone-200 text-stone-600'}`}>{ok ? '✓' : i + 1}</span>
                <span className={ok ? 'text-stone-500' : 'text-stone-800'}>{text}</span>
              </li>
            ))}
          </ol>
          {tgs.lastError && <p className="mt-3 rounded bg-red-50 px-2 py-1 text-xs text-red-700">Last error: {tgs.lastError}</p>}
          {tgs.ready && (
            <button className={`${btnGhost} mt-4`} onClick={() => act('/photos/test', { method: 'POST' }, 'Test message sent. Check Telegram')}>
              Send test message
            </button>
          )}
        </Card>
        <div className="grid grid-cols-2 gap-3 lg:col-span-2">
          <Tile label="Photos delivered" value={stats.sentPhotos} sub="Removed from the server after delivery" />
          <Tile label="Waiting to send" value={stats.waitingPhotos} sub={stats.diskBytes ? `${(stats.diskBytes / 1048576).toFixed(1)} MB on the server` : 'Nothing stored on the server'} />
          <Tile label="Uploads" value={stats.batches} sub="Times a guest sent a set of photos" />
          <Tile label="Failed" value={stats.failedBatches} sub={stats.failedBatches ? 'Retry below' : 'All good'} />
        </div>
      </div>

      <Card title="Recent uploads">
        {batches.length === 0 ? (
          <p className="text-sm text-stone-500">No photos yet. Guests upload them in the “Share your photos” section of the site, or send them to the bot.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">From</th>
                  <th className="py-2 pr-3 font-medium">Photos</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 font-medium">When</th>
                  <th className="py-2 text-right font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {batches.map((b) => {
                  const [label, cls] = BATCH_STATUS[b.status] || [b.status, 'bg-stone-100']
                  return (
                    <tr key={b.id} className="align-top">
                      <td className="py-2.5 pr-3">
                        <p className="font-medium text-stone-900">{b.name || b.invite_name || 'A guest'}</p>
                        {b.message && <p className="max-w-md truncate text-xs text-stone-500">“{b.message}”</p>}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums">{b.status === 'sent' ? b.files : `${b.delivered} / ${b.files}`}</td>
                      <td className="py-2.5 pr-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs ${cls}`}>{label}</span>
                        {b.last_error && b.status !== 'sent' && <p className="mt-1 max-w-xs text-[11px] text-red-600">{b.last_error}</p>}
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-stone-500">{fmtWhen(b.sent_at || b.created_at)}</td>
                      <td className="py-2.5 text-right">
                        {b.status === 'failed' && (
                          <button className={`${btnGhost} mr-1.5 px-2.5 py-1 text-xs`} onClick={() => act(`/photos/${b.id}/retry`, { method: 'POST' }, 'Retrying')}>
                            Retry
                          </button>
                        )}
                        {b.status !== 'sending' && (
                          <button
                            className={`${btnGhost} px-2.5 py-1 text-xs text-red-600`}
                            onClick={() => (b.status === 'sent' || window.confirm('Delete these photos from the server without sending them?')) && act(`/photos/${b.id}`, { method: 'DELETE' }, 'Removed')}
                          >
                            {b.status === 'sent' ? 'Clear' : 'Delete'}
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}

// ── shell ────────────────────────────────────────────────────
const TABS = [
  ['overview', 'Overview'],
  ['guests', 'Guests'],
  ['responses', 'Replies'],
  ['wishes', 'Wishes'],
  ['photos', 'Photos'],
  ['settings', 'Settings'],
]

export default function Admin() {
  const [authed, setAuthed] = useState(() => !!adminToken.get())
  const [tab, setTab] = useState(() => (TABS.some(([k]) => k === location.hash.slice(1)) ? location.hash.slice(1) : 'overview'))
  const [guestFilter, setGuestFilter] = useState('all')
  const [summary, setSummary] = useState(null)
  const [invites, setInvites] = useState([])
  const [responses, setResponses] = useState([])
  const [toast, toastEl] = useToast()

  useEffect(() => {
    document.title = 'Wedding dashboard'
  }, [])

  const reload = useCallback(async () => {
    try {
      const [s, i, r] = await Promise.all([adminRequest('/summary'), adminRequest('/invites'), adminRequest('/responses')])
      setSummary(s)
      setInvites(i.invites)
      setResponses(r.responses)
    } catch (e) {
      if (e.status === 401) {
        adminToken.clear()
        setAuthed(false)
      } else toast(e.message)
    }
  }, [toast])

  useEffect(() => {
    if (!authed) return
    reload()
    const id = setInterval(reload, 30000)
    const onFocus = () => reload()
    window.addEventListener('focus', onFocus)
    return () => {
      clearInterval(id)
      window.removeEventListener('focus', onFocus)
    }
  }, [authed, reload])

  const goto = (t, filter) => {
    setTab(t)
    if (filter) setGuestFilter(filter)
    history.replaceState(null, '', `#${t}`)
    window.scrollTo(0, 0)
  }

  if (!authed) return <Login onDone={() => setAuthed(true)} />
  const deadline = summary?.config?.deadline

  return (
    <div className="min-h-screen bg-stone-100 font-sans text-stone-900">
      <header className="sticky top-0 z-40 border-b border-[#183E33] bg-[#10261F] text-white print:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <a href="/" className="font-script text-2xl text-[#D8BC86]" title="Open the guest site">
            {config.initials.en}
          </a>
          <nav className="flex flex-1 gap-1 overflow-x-auto" aria-label="Dashboard sections">
            {TABS.map(([k, l]) => (
              <button key={k} onClick={() => goto(k)} aria-current={tab === k ? 'page' : undefined} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${tab === k ? 'bg-white/15 text-white' : 'text-white/70 hover:text-white'}`}>
                {l}
                {k === 'guests' && invites.length > 0 && <span className="ml-1 tabular-nums text-white/50">{invites.length}</span>}
                {k === 'responses' && responses.length > 0 && <span className="ml-1 tabular-nums text-white/50">{responses.length}</span>}
              </button>
            ))}
          </nav>
          <button
            className="text-sm text-white/70 hover:text-white"
            onClick={() => {
              adminToken.clear()
              setAuthed(false)
            }}
          >
            Sign out
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        <h1 className="mb-4 text-xl font-semibold">{TABS.find(([k]) => k === tab)[1]}</h1>
        {tab === 'overview' && <Overview summary={summary} goto={goto} />}
        {tab === 'guests' && <Guests invites={invites} reload={reload} deadline={deadline} toast={toast} initialFilter={guestFilter} />}
        {tab === 'responses' && <Responses responses={responses} reload={reload} toast={toast} />}
        {tab === 'wishes' && <Wishes responses={responses} reload={reload} toast={toast} />}
        {tab === 'photos' && <Photos toast={toast} />}
        {tab === 'settings' && <Settings reload={reload} toast={toast} />}
      </main>
      {toastEl}
    </div>
  )
}
