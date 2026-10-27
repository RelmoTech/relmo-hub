import { useState, useMemo } from 'react'
import { Plus, Copy, Mail, Trash2, ArrowLeft, Save, FileText } from 'lucide-react'
import { useEmailTemplates } from '@/hooks/useSupabase'
import type { EmailTemplate } from '@/types'

const PLACEHOLDER_RE = /\[[^\]\n]{1,60}\]/g

const LANG_LABELS: Record<EmailTemplate['language'], string> = { nl: 'NL', fr: 'FR', en: 'EN' }
const LANG_COLORS: Record<EmailTemplate['language'], string> = {
  nl: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  fr: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  en: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
}

const emptyTemplate = (): Partial<EmailTemplate> => ({
  name: '', category: '', language: 'nl', subject: '', body: '',
})

function placeholders(text: string): string[] {
  return [...new Set((text.match(PLACEHOLDER_RE) ?? []))]
}

function hasPlaceholders(t: Partial<EmailTemplate>): boolean {
  return placeholders((t.subject ?? '') + ' ' + (t.body ?? '')).length > 0
}

export function Templates() {
  const { templates, loading, upsert, remove } = useEmailTemplates()

  const [search, setSearch] = useState('')
  const [langFilter, setLangFilter] = useState<EmailTemplate['language'] | 'alle'>('alle')
  const [selected, setSelected] = useState<Partial<EmailTemplate> | null>(null)
  const [saved, setSaved] = useState<Partial<EmailTemplate> | null>(null)
  const [saveMsg, setSaveMsg] = useState('')
  const [showEditor, setShowEditor] = useState(false)

  const isDirty = useMemo(() => {
    if (!selected) return false
    if (!saved) return true
    return (
      selected.name !== saved.name ||
      selected.category !== saved.category ||
      selected.language !== saved.language ||
      selected.subject !== saved.subject ||
      selected.body !== saved.body
    )
  }, [selected, saved])

  const filtered = useMemo(() => {
    let list = [...templates]
    if (langFilter !== 'alle') list = list.filter(t => t.language === langFilter)
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(t =>
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q)
      )
    }
    return list
  }, [templates, langFilter, search])

  const openTemplate = (t: Partial<EmailTemplate>) => {
    if (isDirty && !confirm('Je hebt niet-opgeslagen wijzigingen. Toch wisselen?')) return
    setSelected({ ...t })
    setSaved({ ...t })
    setShowEditor(true)
    setSaveMsg('')
  }

  const openNew = () => {
    if (isDirty && !confirm('Je hebt niet-opgeslagen wijzigingen. Toch doorgaan?')) return
    const t = emptyTemplate()
    setSelected(t)
    setSaved(t)
    setShowEditor(true)
    setSaveMsg('')
  }

  const handleSave = async () => {
    if (!selected?.name?.trim()) return
    const result = await upsert(selected)
    if (result) {
      setSelected({ ...result })
      setSaved({ ...result })
    }
    setSaveMsg('Opgeslagen')
    setTimeout(() => setSaveMsg(''), 2500)
  }

  const handleDelete = async () => {
    if (!selected?.id) return
    if (!confirm(`Template "${selected.name}" verwijderen?`)) return
    await remove(selected.id)
    setSelected(null)
    setSaved(null)
    setShowEditor(false)
  }

  const handleDuplicate = async () => {
    if (!selected) return
    const copy: Partial<EmailTemplate> = {
      ...selected,
      id: undefined,
      name: (selected.name ?? '') + ' (kopie)',
      created_at: undefined,
      updated_at: undefined,
    }
    const result = await upsert(copy)
    if (result) {
      setSelected({ ...result })
      setSaved({ ...result })
    }
    setSaveMsg('Gedupliceerd')
    setTimeout(() => setSaveMsg(''), 2500)
  }

  const copyToClipboard = async (text: string, label: string) => {
    if (hasPlaceholders(selected ?? {})) {
      if (!confirm('Er zijn nog openstaande placeholders (bv. [naam]). Toch kopiëren?')) return
    }
    await navigator.clipboard.writeText(text)
    setSaveMsg(`${label} gekopieerd`)
    setTimeout(() => setSaveMsg(''), 2000)
  }

  const openMailto = () => {
    if (!selected) return
    if (hasPlaceholders(selected)) {
      if (!confirm('Er zijn nog openstaande placeholders. Toch openen in mail?')) return
    }
    const url = `mailto:?subject=${encodeURIComponent(selected.subject ?? '')}&body=${encodeURIComponent(selected.body ?? '')}`
    window.open(url, '_self')
  }

  const allPlaceholders = useMemo(
    () => placeholders((selected?.subject ?? '') + ' ' + (selected?.body ?? '')),
    [selected?.subject, selected?.body]
  )

  const inputCls = 'w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-transparent text-sm'

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <FileText size={20} className="text-blue-500" />
          <h1 className="text-2xl font-bold">Templates</h1>
        </div>
        <button onClick={openNew} className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg text-sm">
          <Plus size={16} /> Nieuw template
        </button>
      </div>

      <div className="flex flex-col md:flex-row gap-4 h-[calc(100vh-180px)] min-h-[500px]">

        {/* Left panel — list */}
        <div className={`md:w-72 shrink-0 flex flex-col gap-2 ${showEditor ? 'hidden md:flex' : 'flex'}`}>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Zoeken..."
            className={inputCls}
          />
          <div className="flex gap-1.5 flex-wrap">
            {(['alle', 'nl', 'fr', 'en'] as const).map(l => (
              <button
                key={l}
                onClick={() => setLangFilter(l)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                  langFilter === l
                    ? l === 'alle' ? 'bg-slate-800 text-white dark:bg-white dark:text-slate-900' : LANG_COLORS[l as EmailTemplate['language']]
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}
              >{l === 'alle' ? 'Alle' : LANG_LABELS[l as EmailTemplate['language']]}</button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
            {loading && <p className="text-sm text-slate-400 py-4 text-center">Laden...</p>}
            {!loading && filtered.length === 0 && (
              <p className="text-sm text-slate-400 py-4 text-center">Geen templates gevonden</p>
            )}
            {filtered.map(t => (
              <button
                key={t.id}
                onClick={() => openTemplate(t)}
                className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors border ${
                  selected?.id === t.id
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                    : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="flex-1 text-sm font-medium truncate">{t.name}</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded ${LANG_COLORS[t.language]}`}>{LANG_LABELS[t.language]}</span>
                </div>
                {t.category && <div className="text-xs text-slate-400 mt-0.5 truncate">{t.category}</div>}
              </button>
            ))}
          </div>
        </div>

        {/* Right panel — editor */}
        <div className={`flex-1 flex flex-col gap-3 min-w-0 ${!showEditor ? 'hidden md:flex' : 'flex'}`}>
          {/* Mobile back */}
          <button onClick={() => setShowEditor(false)} className="md:hidden flex items-center gap-1.5 text-sm text-blue-500">
            <ArrowLeft size={15} /> Terug naar lijst
          </button>

          {selected ? (
            <>
              {/* Toolbar */}
              <div className="flex flex-wrap gap-2 items-center">
                <button
                  onClick={handleSave}
                  disabled={!isDirty || !selected.name?.trim()}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-500 text-white rounded-lg text-xs disabled:opacity-40"
                >
                  <Save size={13} /> Opslaan
                </button>
                <button
                  onClick={() => copyToClipboard(selected.subject ?? '', 'Onderwerp')}
                  disabled={!selected.subject}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs disabled:opacity-40"
                >
                  <Copy size={13} /> Onderwerp
                </button>
                <button
                  onClick={() => copyToClipboard(selected.body ?? '', 'Tekst')}
                  disabled={!selected.body}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs disabled:opacity-40"
                >
                  <Copy size={13} /> Tekst
                </button>
                <button
                  onClick={openMailto}
                  disabled={!selected.subject && !selected.body}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs disabled:opacity-40"
                >
                  <Mail size={13} /> Open in mail
                </button>
                <button
                  onClick={handleDuplicate}
                  disabled={!selected.id}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs disabled:opacity-40"
                >
                  <FileText size={13} /> Dupliceer
                </button>
                {selected.id && (
                  <button
                    onClick={handleDelete}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-xs"
                  >
                    <Trash2 size={13} /> Verwijderen
                  </button>
                )}
                {saveMsg && (
                  <span className="text-xs text-emerald-500 font-medium">{saveMsg}</span>
                )}
                {isDirty && !saveMsg && (
                  <span className="text-xs text-amber-500">Niet opgeslagen</span>
                )}
              </div>

              {/* Fields */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3 flex-1 overflow-y-auto">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-1">
                    <label className="text-xs text-slate-500 block mb-1">Naam *</label>
                    <input
                      value={selected.name ?? ''}
                      onChange={e => setSelected(s => s ? { ...s, name: e.target.value } : s)}
                      className={inputCls}
                      placeholder="Naam template"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 block mb-1">Categorie</label>
                    <input
                      value={selected.category ?? ''}
                      onChange={e => setSelected(s => s ? { ...s, category: e.target.value } : s)}
                      className={inputCls}
                      placeholder="bv. Beurzen"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 block mb-1">Taal</label>
                    <select
                      value={selected.language ?? 'nl'}
                      onChange={e => setSelected(s => s ? { ...s, language: e.target.value as EmailTemplate['language'] } : s)}
                      className={inputCls}
                    >
                      <option value="nl">Nederlands</option>
                      <option value="fr">Français</option>
                      <option value="en">English</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs text-slate-500 block mb-1">Onderwerp</label>
                  <input
                    value={selected.subject ?? ''}
                    onChange={e => setSelected(s => s ? { ...s, subject: e.target.value } : s)}
                    className={inputCls}
                    placeholder="E-mailonderwerp..."
                  />
                </div>

                <div className="flex-1">
                  <label className="text-xs text-slate-500 block mb-1">Tekst</label>
                  <textarea
                    value={selected.body ?? ''}
                    onChange={e => setSelected(s => s ? { ...s, body: e.target.value } : s)}
                    className={`${inputCls} font-mono text-xs leading-relaxed resize-y`}
                    rows={16}
                    placeholder="E-mailtekst..."
                    style={{ whiteSpace: 'pre' }}
                  />
                </div>

                {/* Placeholders */}
                {allPlaceholders.length > 0 && (
                  <div>
                    <div className="text-xs text-slate-500 mb-1.5">Openstaande placeholders:</div>
                    <div className="flex flex-wrap gap-1.5">
                      {allPlaceholders.map(p => (
                        <span key={p} className="text-xs bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 px-2 py-0.5 rounded font-mono">
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 border-dashed">
              <div className="text-center text-slate-400">
                <FileText size={36} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm">Kies een template uit de lijst of maak een nieuw aan</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
