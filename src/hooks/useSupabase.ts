import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import type { Activity, Project, Todo, Transaction, Invoice, Category, SupplierCategory, FixedCostTemplate, Prospect, Reservation, Domein, CoachingAction, EmailTemplate } from '@/types'

export function useActivities() {
  const [activities, setActivities] = useState<Activity[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.from('activities').select('*').order('name').then(({ data }) => {
      setActivities(data || [])
      setLoading(false)
    })
  }, [])

  return { activities, loading }
}

export function useProjects(activityId?: string | null) {
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    setLoading(true)
    let q = supabase.from('projects').select('*').order('created_at', { ascending: false })
    if (activityId) q = q.eq('activity_id', activityId)
    const { data } = await q
    setProjects(data || [])
    setLoading(false)
  }, [activityId])

  useEffect(() => { fetch() }, [fetch])

  const upsert = async (project: Partial<Project>) => {
    if (project.id) {
      await supabase.from('projects').update(project).eq('id', project.id)
    } else {
      await supabase.from('projects').insert(project)
    }
    fetch()
  }

  const remove = async (id: string) => {
    await supabase.from('projects').delete().eq('id', id)
    fetch()
  }

  return { projects, loading, upsert, remove, refetch: fetch }
}

export function useTodos(activityId?: string | null) {
  const [todos, setTodos] = useState<Todo[]>([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    setLoading(true)
    let q = supabase.from('todos').select('*').order('created_at', { ascending: false })
    if (activityId) q = q.eq('activity_id', activityId)
    const { data } = await q
    setTodos(data || [])
    setLoading(false)
  }, [activityId])

  useEffect(() => { fetch() }, [fetch])

  const upsert = async (todo: Partial<Todo>) => {
    if (todo.id) {
      await supabase.from('todos').update(todo).eq('id', todo.id)
    } else {
      await supabase.from('todos').insert(todo)
    }
    fetch()
  }

  const toggle = async (id: string, done: boolean, isRecurring?: boolean) => {
    if (isRecurring) {
      const today = new Date().toISOString().split('T')[0]
      await supabase.from('todos').update({ last_done_date: done ? today : null }).eq('id', id)
    } else {
      await supabase.from('todos').update({ done }).eq('id', id)
    }
    fetch()
  }

  const remove = async (id: string) => {
    await supabase.from('todos').delete().eq('id', id)
    fetch()
  }

  return { todos, loading, upsert, toggle, remove, refetch: fetch }
}

export function useTransactions(activityId?: string | null) {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    setLoading(true)
    let q = supabase.from('transactions').select('*').order('date', { ascending: false })
    if (activityId) q = q.eq('activity_id', activityId)
    const { data } = await q
    setTransactions(data || [])
    setLoading(false)
  }, [activityId])

  useEffect(() => { fetch() }, [fetch])

  const insert = async (tx: Partial<Transaction>) => {
    await supabase.from('transactions').insert(tx)
    fetch()
  }

  const update = async (id: string, data: Partial<Transaction>) => {
    await supabase.from('transactions').update(data).eq('id', id)
    fetch()
  }

  const remove = async (id: string) => {
    await supabase.from('transactions').delete().eq('id', id)
    fetch()
  }

  return { transactions, loading, insert, update, remove, refetch: fetch }
}

export function useInvoices(activityId?: string | null) {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    setLoading(true)
    let q = supabase.from('invoices').select('*').order('created_at', { ascending: false })
    if (activityId) q = q.eq('activity_id', activityId)
    const { data } = await q
    setInvoices(data || [])
    setLoading(false)
  }, [activityId])

  useEffect(() => { fetch() }, [fetch])

  const upsert = async (invoice: Partial<Invoice>) => {
    if (invoice.id) {
      await supabase.from('invoices').update(invoice).eq('id', invoice.id)
    } else {
      await supabase.from('invoices').insert(invoice)
    }
    fetch()
  }

  const remove = async (id: string) => {
    await supabase.from('invoices').delete().eq('id', id)
    fetch()
  }

  return { invoices, loading, upsert, remove, refetch: fetch }
}

export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([])

  const fetch = useCallback(async () => {
    const { data } = await supabase.from('categories').select('*').order('name')
    setCategories(data || [])
  }, [])

  useEffect(() => { fetch() }, [fetch])

  const upsert = async (cat: Partial<Category>) => {
    if (cat.id) {
      await supabase.from('categories').update(cat).eq('id', cat.id)
    } else {
      await supabase.from('categories').insert(cat)
    }
    fetch()
  }

  const remove = async (id: string) => {
    await supabase.from('categories').delete().eq('id', id)
    fetch()
  }

  return { categories, upsert, remove, refetch: fetch }
}

export function useProspects(tableName: string = 'prospects') {
  const [prospects, setProspects] = useState<Prospect[]>([])

  const fetch = useCallback(async () => {
    const { data } = await supabase.from(tableName).select('*').order('date_envoi', { ascending: false, nullsFirst: false })
    setProspects(data || [])
  }, [tableName])

  useEffect(() => { fetch() }, [fetch])

  const upsert = async (p: Partial<Prospect>) => {
    if (p.id) {
      await supabase.from(tableName).update(p).eq('id', p.id)
    } else {
      await supabase.from(tableName).insert(p)
    }
    fetch()
  }

  const bulkInsert = async (rows: Partial<Prospect>[]): Promise<string | null> => {
    const { error } = await supabase.from(tableName).insert(rows)
    if (error) return error.message
    fetch()
    return null
  }

  const remove = async (id: string) => {
    await supabase.from(tableName).delete().eq('id', id)
    fetch()
  }

  return { prospects, upsert, bulkInsert, remove, refetch: fetch }
}

export function useDomeinen() {
  const [domeinen, setDomeinen] = useState<Domein[]>([])

  const fetch = useCallback(async () => {
    const { data } = await supabase.from('domeinen').select('*').order('vervaldatum', { ascending: true })
    setDomeinen(data || [])
  }, [])

  useEffect(() => { fetch() }, [fetch])

  const upsert = async (d: Partial<Domein>) => {
    if (d.id) {
      await supabase.from('domeinen').update(d).eq('id', d.id)
    } else {
      await supabase.from('domeinen').insert(d)
    }
    fetch()
  }

  const remove = async (id: string) => {
    await supabase.from('domeinen').delete().eq('id', id)
    fetch()
  }

  return { domeinen, upsert, remove }
}

export function useReservations() {
  const [reservations, setReservations] = useState<Reservation[]>([])

  const fetch = useCallback(async () => {
    const { data } = await supabase.from('reservations').select('*').order('datum', { ascending: true })
    setReservations(data || [])
  }, [])

  useEffect(() => { fetch() }, [fetch])

  const upsert = async (r: Partial<Reservation>) => {
    if (r.id) {
      await supabase.from('reservations').update(r).eq('id', r.id)
    } else {
      await supabase.from('reservations').insert(r)
    }
    fetch()
  }

  const remove = async (id: string) => {
    await supabase.from('reservations').delete().eq('id', id)
    fetch()
  }

  return { reservations, upsert, remove, refetch: fetch }
}

export function useFixedCostTemplates() {
  const [templates, setTemplates] = useState<FixedCostTemplate[]>([])

  const fetch = useCallback(async () => {
    const { data } = await supabase.from('fixed_cost_templates').select('*').order('description')
    setTemplates(data || [])
  }, [])

  useEffect(() => { fetch() }, [fetch])

  const upsert = async (t: Partial<FixedCostTemplate>) => {
    if (t.id) {
      await supabase.from('fixed_cost_templates').update(t).eq('id', t.id)
    } else {
      await supabase.from('fixed_cost_templates').insert(t)
    }
    fetch()
  }

  const remove = async (id: string) => {
    await supabase.from('fixed_cost_templates').delete().eq('id', id)
    fetch()
  }

  return { templates, upsert, remove, refetch: fetch }
}

export function useSupplierCategories() {
  const [supplierCategories, setSupplierCategories] = useState<SupplierCategory[]>([])

  const fetch = useCallback(async () => {
    const { data } = await supabase.from('supplier_categories').select('*').order('supplier_key')
    setSupplierCategories(data || [])
  }, [])

  useEffect(() => { fetch() }, [fetch])

  const upsert = async (key: string, category: string, activityId?: string | null) => {
    await supabase.from('supplier_categories').upsert({
      supplier_key: key,
      category,
      activity_id: activityId || null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'supplier_key' })
    fetch()
  }

  const remove = async (id: string) => {
    await supabase.from('supplier_categories').delete().eq('id', id)
    fetch()
  }

  return { supplierCategories, upsert, remove, refetch: fetch }
}

export function useCoachingActions() {
  const [actions, setActions] = useState<CoachingAction[]>([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase
      .from('coaching_actions')
      .select('*')
      .order('week', { ascending: false })
      .order('sort_order', { ascending: true })
    setActions(data || [])
    setLoading(false)
  }, [])

  useEffect(() => { fetch() }, [fetch])

  const upsert = async (action: Partial<CoachingAction>) => {
    if (action.id) {
      await supabase.from('coaching_actions').update(action).eq('id', action.id)
    } else {
      await supabase.from('coaching_actions').insert(action)
    }
    fetch()
  }

  const toggle = async (id: string, done: boolean) => {
    await supabase.from('coaching_actions').update({
      done,
      done_at: done ? new Date().toISOString() : null,
    }).eq('id', id)
    fetch()
  }

  const remove = async (id: string) => {
    await supabase.from('coaching_actions').delete().eq('id', id)
    fetch()
  }

  const bulkInsert = async (rows: Partial<CoachingAction>[]) => {
    await supabase.from('coaching_actions').insert(rows)
    fetch()
  }

  return { actions, loading, upsert, toggle, remove, bulkInsert, refetch: fetch }
}

export function useEmailTemplates() {
  const [templates, setTemplates] = useState<EmailTemplate[]>([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase
      .from('email_templates')
      .select('*')
      .order('sort_order', { ascending: true })
    setTemplates(data || [])
    setLoading(false)
  }, [])

  useEffect(() => { fetch() }, [fetch])

  const upsert = async (template: Partial<EmailTemplate>): Promise<EmailTemplate | null> => {
    const now = new Date().toISOString()
    if (template.id) {
      const { data } = await supabase
        .from('email_templates')
        .update({ ...template, updated_at: now })
        .eq('id', template.id)
        .select()
        .single()
      await fetch()
      return data as EmailTemplate | null
    } else {
      const sort_order = templates.length + 1
      const { data } = await supabase
        .from('email_templates')
        .insert({ ...template, sort_order, created_at: now, updated_at: now })
        .select()
        .single()
      await fetch()
      return data as EmailTemplate | null
    }
  }

  const remove = async (id: string) => {
    await supabase.from('email_templates').delete().eq('id', id)
    fetch()
  }

  return { templates, loading, upsert, remove, refetch: fetch }
}
