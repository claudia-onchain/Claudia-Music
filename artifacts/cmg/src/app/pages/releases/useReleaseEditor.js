import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../../lib/api.js'
import { EDITABLE, indexIssues } from './shared.jsx'

const SAVE_DELAY = 650
const VALIDATE_DELAY = 500

function issuesText(err) {
  const list = err?.data?.issues
  if (!Array.isArray(list) || !list.length) return err?.message || 'Could not save'
  return list.slice(0, 3).map((i) => `${i.path}: ${i.message}`).join(' · ')
}

// Holds a release (with tracks/files) and saves edits with a debounce. Edits are applied
// optimistically; pending patches are merged per entity and flushed in order.
export function useReleaseEditor(id, { onError } = {}) {
  const [release, setRelease] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [report, setReport] = useState(null)
  const [save, setSave] = useState('idle') // idle | saving | saved | error
  const [lockedReason, setLockedReason] = useState(null)
  const pending = useRef({ release: {}, tracks: {} })
  const timer = useRef(null)
  const vTimer = useRef(null)
  const chain = useRef(Promise.resolve())
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError

  const validate = useCallback(async () => {
    try {
      const { report: r } = await api.post(`/api/releases/${id}/validate`)
      setReport(r)
      return r
    } catch {
      return null
    }
  }, [id])

  const scheduleValidate = useCallback(() => {
    clearTimeout(vTimer.current)
    vTimer.current = setTimeout(validate, VALIDATE_DELAY)
  }, [validate])

  const load = useCallback(async () => {
    try {
      const { release: r } = await api.get(`/api/releases/${id}`)
      setRelease(r)
      setLockedReason(EDITABLE.has(r.status) ? null : r.status)
      setLoadError(null)
      validate()
      return r
    } catch (err) {
      setLoadError(err)
      return null
    }
  }, [id, validate])

  useEffect(() => {
    load()
    return () => {
      clearTimeout(timer.current)
      clearTimeout(vTimer.current)
    }
  }, [load])

  const handleError = useCallback((err) => {
    if (err?.status === 409) {
      setLockedReason('locked')
      setSave('idle')
    } else {
      setSave('error')
    }
    onErrorRef.current?.(err?.status === 400 ? new Error(issuesText(err)) : err)
  }, [])

  const flush = useCallback(() => {
    clearTimeout(timer.current)
    const work = pending.current
    pending.current = { release: {}, tracks: {} }
    const hasRelease = Object.keys(work.release).length > 0
    const trackIds = Object.keys(work.tracks).filter((t) => Object.keys(work.tracks[t]).length)
    if (!hasRelease && !trackIds.length) return chain.current
    setSave('saving')
    chain.current = chain.current
      .then(async () => {
        if (hasRelease) {
          const { release: r } = await api.patch(`/api/releases/${id}`, work.release)
          // keep nested objects (tracks, cover, deliveries) from local state
          setRelease((cur) => (cur ? { ...cur, ...r, tracks: cur.tracks, cover: cur.cover, deliveries: cur.deliveries } : cur))
        }
        for (const tid of trackIds) {
          const { track } = await api.patch(`/api/tracks/${tid}`, work.tracks[tid])
          setRelease((cur) => cur && { ...cur, tracks: cur.tracks.map((t) => (t.id === tid ? { ...t, ...track, audio: t.audio } : t)) })
        }
        setSave('saved')
        scheduleValidate()
      })
      .catch(handleError)
    return chain.current
  }, [id, handleError, scheduleValidate])

  const schedule = useCallback(() => {
    setSave('saving')
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, SAVE_DELAY)
  }, [flush])

  const updateRelease = useCallback((patch, { now = false } = {}) => {
    setRelease((cur) => (cur ? { ...cur, ...patch } : cur))
    Object.assign(pending.current.release, patch)
    if (now) return flush()
    schedule()
    return undefined
  }, [flush, schedule])

  const updateTrack = useCallback((tid, patch, { now = false, local = {} } = {}) => {
    setRelease((cur) => cur && { ...cur, tracks: cur.tracks.map((t) => (t.id === tid ? { ...t, ...patch, ...local } : t)) })
    pending.current.tracks[tid] = { ...(pending.current.tracks[tid] || {}), ...patch }
    if (now) return flush()
    schedule()
    return undefined
  }, [flush, schedule])

  // Structural track operations go straight to the server (after flushing edits).
  const addTrack = useCallback(async () => {
    await flush()
    const { track } = await api.post(`/api/releases/${id}/tracks`)
    setRelease((cur) => cur && { ...cur, multi: true, tracks: [...cur.tracks, { ...track, audio: null }] })
    scheduleValidate()
    return track
  }, [id, flush, scheduleValidate])

  const removeTrack = useCallback(async (tid) => {
    await flush()
    await api.del(`/api/tracks/${tid}`)
    setRelease((cur) => cur && { ...cur, tracks: cur.tracks.filter((t) => t.id !== tid).map((t, i) => ({ ...t, position: i + 1 })) })
    scheduleValidate()
  }, [flush, scheduleValidate])

  const reorderTracks = useCallback(async (orderIds) => {
    setRelease((cur) => {
      if (!cur) return cur
      const byId = Object.fromEntries(cur.tracks.map((t) => [t.id, t]))
      return { ...cur, tracks: orderIds.map((tid, i) => ({ ...byId[tid], position: i + 1 })) }
    })
    await flush()
    await api.post(`/api/releases/${id}/tracks/reorder`, { order: orderIds })
  }, [id, flush])

  const setLocal = useCallback((fn) => setRelease((cur) => (cur ? fn(cur) : cur)), [])

  const issues = useMemo(() => indexIssues(report), [report])
  const locked = Boolean(lockedReason)

  return {
    release, loadError, report, issues, save, locked, lockedReason,
    reload: load, validate, flush, updateRelease, updateTrack, addTrack, removeTrack, reorderTracks, setLocal, setReport,
  }
}
