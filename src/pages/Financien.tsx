import { useState, useMemo } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { Search, Trash2, Plus, X } from 'lucide-react'
import { useTransactions, useCategories, useActivities } from '@/hooks/useSupabase'
import { useActivityFilter } from '@/hooks/useActivityFilter'
import { useLanguage } from '@/hooks/useLanguage'
import { formatCurrency, formatDate } from '@/lib/utils'
import { startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear, subMonths, format } from 'date-fns'
import { nl, fr } from 'date-fns/locale'

type Tab = 'overzicht' | 'transacties'
type Period = 'week' | 'maand' | 'jaar'
type TxType = 'uitgave' | 'inkomst'

const PIE_COLORS = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444', '#06B6D4', '#EC4899', '#84CC16', '#F97316', '#6B7280']

const emptyForm = {
  date: new Date().toISOString().split('T')[0],
  description: '',
  amount: '',
  category: '',
  activity_id: '',
  cost_type: 'variabel' as 'variabel' | 'vast',
  txType: 'uitgave' as TxType,
}

export function Financien() {
  const [tab, setTab] = useState<Tab>('overzicht')
  const { selectedActivityId } = useActivityFilter()
  const { transactions, update, remove, insert } = useTransactions(selectedActivityId)
  const { categories } = useCategories()
  const { activities } = useActivities()
  const { t, lang } = useLanguage()
  const locale = lang === 'fr' ? fr : nl
  const [period, setPeriod] = useState<Period>('maand')
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [selectedIncomeCat, setSelectedIncomeCat] = useState<string | null>(null)
  const [filterCategory, setFilterCategory] = useState<string>('')
  const [filterCostType, setFilterCostType] = useState<string>('')
  const [filterMonth, setFilterMonth] = useState<string>('')

  const expenseCategories = useMemo(() => categories.filter(c => c.type === 'expense'), [categories])
  const incomeCategories = useMemo(() => categories.filter(c => c.type === 'income'), [categories])

  const incomeCatFilters = ['Freelance', 'E-commerce', 'Websites', 'Applicaties']

  const now = new Date()
  const dateRange = useMemo(() => {
    if (period === 'week') return { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) }
    if (period === 'maand') return { start: startOfMonth(now), end: endOfMonth(now) }
    return { start: startOfYear(now), end: endOfYear(now) }
  }, [period])

  const catFiltered = useMemo(() => {
    if (!selectedIncomeCat) return transactions
    return transactions.filter(tx => tx.category === selectedIncomeCat)
  }, [transactions, selectedIncomeCat])

  const filtered = useMemo(() => {
    return catFiltered.filter(tx => {
      const d = new Date(tx.date)
      return d >= dateRange.start && d <= dateRange.end
    })
  }, [catFiltered, dateRange])

  const searchFiltered = useMemo(() => {
    let result = catFiltered
    if (search) {
      const s = search.toLowerCase()
      result = result.filter(tx =>
        tx.description?.toLowerCase().includes(s) ||
        tx.category?.toLowerCase().includes(s) ||
        tx.supplier?.toLowerCase().includes(s)
      )
    }
    if (filterCategory) result = result.filter(tx => tx.category === filterCategory)
    if (filterCostType) result = result.filter(tx => tx.cost_type === filterCostType)
    if (filterMonth) result = result.filter(tx => tx.date.startsWith(filterMonth))
    return result
  }, [catFiltered, search, filterCategory, filterCostType, filterMonth])

  const chartData = useMemo(() => {
    const months = period === 'jaar' ? 12 : 6
    return Array.from({ length: months }, (_, i) => {
      const month = subMonths(now, months - 1 - i)
      const ms = startOfMonth(month)
      const me = endOfMonth(month)
      const txs = catFiltered.filter(tx => { const d = new Date(tx.date); return d >= ms && d <= me })
      return {
        period: format(month, 'MMM', { locale }),
        [t('income')]: txs.filter(tx => tx.amount > 0).reduce((s, tx) => s + tx.amount, 0),
        [t('expenses')]: txs.filter(tx => tx.amount < 0).reduce((s, tx) => s + Math.abs(tx.amount), 0),
      }
    })
  }, [transactions, period, lang])

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>()
    filtered.filter(tx => tx.amount < 0).forEach(tx => {
      const cat = tx.category || 'Andere'
      map.set(cat, (map.get(cat) || 0) + Math.abs(tx.amount))
    })
    return Array.from(map, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  }, [filtered])

  const incomeCategoryTotals = useMemo(() => {
    const map = new Map<string, number>()
    filtered.filter(tx => tx.amount > 0).forEach(tx => {
      const cat = tx.category || 'Andere'
      map.set(cat, (map.get(cat) || 0) + tx.amount)
    })
    return Array.from(map, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  }, [filtered])

  const [breakdownMonth, setBreakdownMonth] = useState(() => format(now, 'yyyy-MM'))

  const breakdownMonths = useMemo(() =>
    Array.from({ length: 12 }, (_, i) => {
      const m = subMonths(now, 6 - i) // 6 maanden terug t/m 5 maanden vooruit
      return { value: format(m, 'yyyy-MM'), label: format(m, 'MMM yy', { locale }) }
    }), [lang])

  const categoryMonthlyData = useMemo(() => {
    const ms = startOfMonth(new Date(breakdownMonth + '-01'))
    const me = endOfMonth(ms)
    const txsInMonth = catFiltered.filter(tx => { const d = new Date(tx.date); return d >= ms && d <= me })

    const buildRows = (isIncome: boolean) => {
      const map = new Map<string, number>()
      txsInMonth.filter(tx => isIncome ? tx.amount > 0 : tx.amount < 0).forEach(tx => {
        const cat = tx.category || 'Andere'
        map.set(cat, (map.get(cat) || 0) + Math.abs(tx.amount))
      })
      return Array.from(map, ([category, total]) => ({ category, total }))
        .sort((a, b) => b.total - a.total)
    }
    return { income: buildRows(true), expenses: buildRows(false) }
  }, [catFiltered, breakdownMonth])

  const handleSubmit = async () => {
    const amt = parseFloat(form.amount.replace(',', '.'))
    if (!form.date || isNaN(amt)) return
    const signedAmount = form.txType === 'uitgave' ? -Math.abs(amt) : Math.abs(amt)
    await insert({
      date: form.date,
      description: form.description || null,
      amount: signedAmount,
      category: form.category || null,
      activity_id: form.activity_id || null,
      cost_type: form.txType === 'uitgave' ? form.cost_type : 'variabel',
    })
    setForm(emptyForm)
    setShowForm(false)
  }

  const periodLabel = (p: Period) => p === 'week' ? t('week') : p === 'maand' ? t('month') : t('year')

  const tabs: { key: Tab; label: string }[] = [
    { key: 'overzicht', label: t('overview') },
    { key: 'transacties', label: t('transactions') },
  ]

  const currentYear = now.getFullYear()
  const nextYear = currentYear + 1
  const months = [
    [`${currentYear}-01`, `${t('jan')} ${currentYear}`], [`${currentYear}-02`, `${t('feb')} ${currentYear}`], [`${currentYear}-03`, `${t('mar')} ${currentYear}`], [`${currentYear}-04`, `${t('apr')} ${currentYear}`],
    [`${currentYear}-05`, `${t('may')} ${currentYear}`], [`${currentYear}-06`, `${t('jun')} ${currentYear}`], [`${currentYear}-07`, `${t('jul')} ${currentYear}`], [`${currentYear}-08`, `${t('aug')} ${currentYear}`],
    [`${currentYear}-09`, `${t('sep')} ${currentYear}`], [`${currentYear}-10`, `${t('oct')} ${currentYear}`], [`${currentYear}-11`, `${t('nov')} ${currentYear}`], [`${currentYear}-12`, `${t('dec')} ${currentYear}`],
    [`${nextYear}-01`, `${t('jan')} ${nextYear}`], [`${nextYear}-02`, `${t('feb')} ${nextYear}`], [`${nextYear}-03`, `${t('mar')} ${nextYear}`], [`${nextYear}-04`, `${t('apr')} ${nextYear}`],
    [`${nextYear}-05`, `${t('may')} ${nextYear}`], [`${nextYear}-06`, `${t('jun')} ${nextYear}`], [`${nextYear}-07`, `${t('jul')} ${nextYear}`], [`${nextYear}-08`, `${t('aug')} ${nextYear}`],
    [`${nextYear}-09`, `${t('sep')} ${nextYear}`], [`${nextYear}-10`, `${t('oct')} ${nextYear}`], [`${nextYear}-11`, `${t('nov')} ${nextYear}`], [`${nextYear}-12`, `${t('dec')} ${nextYear}`],
  ]

  const currentCategories = form.txType === 'uitgave' ? expenseCategories : incomeCategories

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('financien')}</h1>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg text-sm">
          <Plus size={16} /> {t('newTransaction')}
        </button>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto">
        <button
          onClick={() => setSelectedIncomeCat(null)}
          className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${!selectedIncomeCat ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}
        >
          {t('all')}
        </button>
        {incomeCatFilters.map(cat => (
          <button
            key={cat}
            onClick={() => setSelectedIncomeCat(cat)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${selectedIncomeCat === cat ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-lg p-1 w-fit">
        {tabs.map(tb => (
          <button
            key={tb.key}
            onClick={() => setTab(tb.key)}
            className={`px-4 py-2 text-sm rounded-md transition-colors ${tab === tb.key ? 'bg-white dark:bg-slate-700 shadow-sm font-medium' : 'text-slate-500'}`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 w-full max-w-md space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{t('newTransaction')}</h2>
              <button onClick={() => setShowForm(false)}><X size={18} /></button>
            </div>
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-lg p-1">
              <button
                onClick={() => setForm({ ...form, txType: 'uitgave', category: '' })}
                className={`flex-1 px-3 py-2 text-sm rounded-md transition-colors ${form.txType === 'uitgave' ? 'bg-red-500 text-white shadow-sm' : 'text-slate-500'}`}
              >
                {t('expense')}
              </button>
              <button
                onClick={() => setForm({ ...form, txType: 'inkomst', category: '', cost_type: 'variabel' })}
                className={`flex-1 px-3 py-2 text-sm rounded-md transition-colors ${form.txType === 'inkomst' ? 'bg-emerald-500 text-white shadow-sm' : 'text-slate-500'}`}
              >
                {t('incomeLabel')}
              </button>
            </div>
            <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-transparent text-sm" />
            <input placeholder={t('description')} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-transparent text-sm" />
            <input placeholder={`${t('amount')} (€)`} value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-transparent text-sm" inputMode="decimal" />
            <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-transparent text-sm">
              <option value="">{t('chooseCategory')}</option>
              {currentCategories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
            {form.txType === 'uitgave' && (
              <select value={form.activity_id} onChange={e => setForm({ ...form, activity_id: e.target.value })} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-transparent text-sm">
                <option value="">{t('noActivity')}</option>
                {activities.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            )}
            {form.txType === 'uitgave' && (
              <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-lg p-1">
                <button onClick={() => setForm({ ...form, cost_type: 'variabel' })} className={`flex-1 px-3 py-2 text-sm rounded-md transition-colors ${form.cost_type === 'variabel' ? 'bg-white dark:bg-slate-700 shadow-sm font-medium' : 'text-slate-500'}`}>{t('variable')}</button>
                <button onClick={() => setForm({ ...form, cost_type: 'vast' })} className={`flex-1 px-3 py-2 text-sm rounded-md transition-colors ${form.cost_type === 'vast' ? 'bg-white dark:bg-slate-700 shadow-sm font-medium' : 'text-slate-500'}`}>{t('fixed')}</button>
              </div>
            )}
            <button onClick={handleSubmit} className={`w-full py-2.5 text-white rounded-lg text-sm font-medium ${form.txType === 'uitgave' ? 'bg-red-500' : 'bg-emerald-500'}`}>
              {form.txType === 'uitgave' ? t('addExpense') : t('addIncome')}
            </button>
          </div>
        </div>
      )}

      {tab === 'overzicht' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            {(['week', 'maand', 'jaar'] as Period[]).map(p => (
              <button key={p} onClick={() => setPeriod(p)} className={`px-3 py-1.5 text-xs rounded-full ${period === p ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                {periodLabel(p)}
              </button>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
              <h3 className="text-sm font-semibold mb-3">{t('incomeVsExpensesChart')}</h3>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={chartData}>
                  <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                  <Bar dataKey={t('income')} fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey={t('expenses')} fill="#EF4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
              <h3 className="text-sm font-semibold mb-3">{t('expensesByCategory')}</h3>
              {categoryTotals.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie data={categoryTotals} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}>
                      {categoryTotals.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
              ) : <p className="text-sm text-slate-400 py-20 text-center">{t('noData')}</p>}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
              <h3 className="text-sm font-semibold mb-3">{t('incomeByCategory')}</h3>
              {incomeCategoryTotals.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie data={incomeCategoryTotals} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}>
                      {incomeCategoryTotals.map((_, i) => <Cell key={i} fill={['#10B981', '#34D399', '#8B5CF6', '#3B82F6', '#F59E0B', '#06B6D4'][i % 6]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
              ) : <p className="text-sm text-slate-400 py-20 text-center">{t('noData')}</p>}
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
              <h3 className="text-sm font-semibold mb-3">{t('incomeByCategory')}</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-slate-500 border-b dark:border-slate-700">
                      <th className="pb-2">{t('category')}</th>
                      <th className="pb-2 text-right">{t('amount')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {incomeCategoryTotals.map(c => (
                      <tr key={c.name} className="border-b dark:border-slate-700/50">
                        <td className="py-2">{c.name}</td>
                        <td className="py-2 text-right text-emerald-500">{formatCurrency(c.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
            <h3 className="text-sm font-semibold mb-3">{t('expensesByCategory')}</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-500 border-b dark:border-slate-700">
                    <th className="pb-2">{t('category')}</th>
                    <th className="pb-2 text-right">{t('amount')}</th>
                  </tr>
                </thead>
                <tbody>
                  {categoryTotals.map(c => (
                    <tr key={c.name} className="border-b dark:border-slate-700/50">
                      <td className="py-2">{c.name}</td>
                      <td className="py-2 text-right text-red-500">{formatCurrency(-c.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Monthly breakdown per category */}
          <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-700 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <h3 className="text-sm font-semibold">Overzicht per categorie</h3>
            <div className="flex gap-1 flex-wrap">
              {breakdownMonths.map(m => (
                <button
                  key={m.value}
                  onClick={() => setBreakdownMonth(m.value)}
                  className={`px-3 py-1 text-xs rounded-full transition-colors ${breakdownMonth === m.value ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-slate-500 mb-2 font-medium">Inkomsten</p>
              {categoryMonthlyData.income.length > 0 ? (
                <table className="w-full text-sm">
                  <tbody>
                    {categoryMonthlyData.income.map(row => (
                      <tr key={row.category} className="border-b dark:border-slate-700/50">
                        <td className="py-1.5">{row.category}</td>
                        <td className="py-1.5 text-right text-emerald-500 font-medium">{formatCurrency(row.total)}</td>
                      </tr>
                    ))}
                    <tr className="font-semibold">
                      <td className="pt-2">Totaal</td>
                      <td className="pt-2 text-right text-emerald-600">{formatCurrency(categoryMonthlyData.income.reduce((s, r) => s + r.total, 0))}</td>
                    </tr>
                  </tbody>
                </table>
              ) : <p className="text-sm text-slate-400 py-4">{t('noData')}</p>}
            </div>

            <div>
              <p className="text-xs text-slate-500 mb-2 font-medium">Uitgaven</p>
              {categoryMonthlyData.expenses.length > 0 ? (
                <table className="w-full text-sm">
                  <tbody>
                    {categoryMonthlyData.expenses.map(row => (
                      <tr key={row.category} className="border-b dark:border-slate-700/50">
                        <td className="py-1.5">{row.category}</td>
                        <td className="py-1.5 text-right text-red-500 font-medium">{formatCurrency(-row.total)}</td>
                      </tr>
                    ))}
                    <tr className="font-semibold">
                      <td className="pt-2">Totaal</td>
                      <td className="pt-2 text-right text-red-600">{formatCurrency(-categoryMonthlyData.expenses.reduce((s, r) => s + r.total, 0))}</td>
                    </tr>
                  </tbody>
                </table>
              ) : <p className="text-sm text-slate-400 py-4">{t('noData')}</p>}
            </div>
          </div>
        </div>
      </div>
      )}

      {tab === 'transacties' && (

        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type="text" placeholder={t('searchTransactions')} value={search} onChange={e => setSearch(e.target.value)} className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
            </div>
            <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              <option value="">{t('allCategories')}</option>
              {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
            <select value={filterCostType} onChange={e => setFilterCostType(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              <option value="">{t('allTypes')}</option>
              <option value="vast">{t('fixed')}</option>
              <option value="variabel">{t('variable')}</option>
            </select>
            <select value={filterMonth} onChange={e => setFilterMonth(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              <option value="">{t('allMonths')}</option>
              {months.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
            </select>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b dark:border-slate-700">
                  <th className="p-3">{t('colDate')}</th>
                  <th className="p-3">{t('colDescription')}</th>
                  <th className="p-3">{t('colAmount')}</th>
                  <th className="p-3">{t('colCategory')}</th>
                  <th className="p-3">{t('colActivity')}</th>
                  <th className="p-3">{t('colType')}</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {searchFiltered.map(tx => (
                  <tr key={tx.id} className="border-b dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="p-3 whitespace-nowrap">{formatDate(tx.date)}</td>
                    <td className="p-3 max-w-xs truncate">{tx.description || '-'}</td>
                    <td className={`p-3 whitespace-nowrap font-medium ${tx.amount >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>{formatCurrency(tx.amount)}</td>
                    <td className="p-3">
                      <select value={tx.category || ''} onChange={e => update(tx.id, { category: e.target.value })} className="text-xs bg-transparent border border-slate-200 dark:border-slate-600 rounded px-2 py-1">
                        <option value="">-</option>
                        {(tx.amount >= 0 ? incomeCategories : expenseCategories).map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                      </select>
                    </td>
                    <td className="p-3">
                      <select value={tx.activity_id || ''} onChange={e => update(tx.id, { activity_id: e.target.value || null })} className="text-xs bg-transparent border border-slate-200 dark:border-slate-600 rounded px-2 py-1">
                        <option value="">-</option>
                        {activities.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                    </td>
                    <td className="p-3">
                      {tx.amount < 0 && (
                        <select value={tx.cost_type || 'variabel'} onChange={e => update(tx.id, { cost_type: e.target.value as 'variabel' | 'vast' })} className="text-xs bg-transparent border border-slate-200 dark:border-slate-600 rounded px-2 py-1">
                          <option value="variabel">{t('variable')}</option>
                          <option value="vast">{t('fixed')}</option>
                        </select>
                      )}
                    </td>
                    <td className="p-3">
                      <button onClick={() => remove(tx.id)} className="text-slate-400 hover:text-red-500"><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {searchFiltered.length === 0 && <p className="text-center text-slate-400 py-8 text-sm">{t('noResults')}</p>}
          </div>

          {searchFiltered.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-4 flex flex-wrap gap-6 text-sm">
              <div><span className="text-slate-500">{t('txCount')}: </span><span className="font-medium">{searchFiltered.length}</span></div>
              <div><span className="text-slate-500">{t('income')}: </span><span className="font-medium text-emerald-500">{formatCurrency(searchFiltered.filter(tx => tx.amount > 0).reduce((s, tx) => s + tx.amount, 0))}</span></div>
              <div><span className="text-slate-500">{t('expenses')}: </span><span className="font-medium text-red-500">{formatCurrency(searchFiltered.filter(tx => tx.amount < 0).reduce((s, tx) => s + tx.amount, 0))}</span></div>
              <div><span className="text-slate-500">{t('net')}: </span><span className={`font-bold ${searchFiltered.reduce((s, tx) => s + tx.amount, 0) >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>{formatCurrency(searchFiltered.reduce((s, tx) => s + tx.amount, 0))}</span></div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
