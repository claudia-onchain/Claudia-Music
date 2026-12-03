import React, { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight, Disc3, Share2 } from 'lucide-react'
import { api } from '../../lib/api.js'
import Logo from '../../components/Logo.jsx'
import { useToast } from '../../components/index.js'
import './smartlink.css'

// Search URLs per store. CMG doesn't receive per-store deep links until the partner reports them,
// so buttons open the store's search for "<artist> <title>".
const SEARCH = {
  spotify: (q) => `https://open.spotify.com/search/${encodeURIComponent(q)}`,
  apple: (q) => `https://music.apple.com/search?term=${encodeURIComponent(q)}`,
  youtube_music: (q) => `https://music.youtube.com/search?q=${encodeURIComponent(q)}`,
  amazon: (q) => `https://music.amazon.com/search/${encodeURIComponent(q)}`,
  deezer: (q) => `https://www.deezer.com/search/${encodeURIComponent(q)}`,
  tidal: (q) => `https://listen.tidal.com/search?q=${encodeURIComponent(q)}`,
  soundcloud: (q) => `https://soundcloud.com/search?q=${encodeURIComponent(q)}`,
  audiomack: (q) => `https://audiomack.com/search?q=${encodeURIComponent(q)}`,
  pandora: (q) => `https://www.pandora.com/search/${encodeURIComponent(q)}/all`,
  anghami: (q) => `https://play.anghami.com/search/${encodeURIComponent(q)}`,
  boomplay: (q) => `https://www.boomplay.com/search/default/${encodeURIComponent(q)}`,
  jiosaavn: (q) => `https://www.jiosaavn.com/search/${encodeURIComponent(q)}`,
  kkbox: (q) => `https://www.kkbox.com/search?q=${encodeURIComponent(q)}`,
}
const ORDER = ['spotify', 'apple', 'youtube_music', 'amazon', 'deezer', 'tidal', 'soundcloud', 'audiomack', 'pandora']

export default function SmartLink() {
  const { slug } = useParams()
  const reduce = useReducedMotion()
  const toast = useToast()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [coverOk, setCoverOk] = useState(true)

  useEffect(() => {
    api.get(`/api/public/r/${encodeURIComponent(slug)}`).then((d) => {
      setData(d)
      document.title = `${d.title} · ${d.artists.join(', ')}`
    }).catch((err) => setError(err))
  }, [slug])

  const stores = useMemo(() => {
    if (!data) return []
    const q = `${data.artists[0] ?? ''} ${data.title}`.trim()
    return [...data.platforms]
      .sort((a, b) => (ORDER.indexOf(a.id) + 1 || 99) - (ORDER.indexOf(b.id) + 1 || 99))
      .map((p) => ({ ...p, href: SEARCH[p.id]?.(q) }))
  }, [data])

  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share) await navigator.share({ title: data.title, url })
      else {
        await navigator.clipboard.writeText(url)
        toast.success('Link copied')
      }
    } catch {}
  }

  const cover = `/api/public/r/${encodeURIComponent(slug)}/cover`

  if (error) {
    return (
      <main className="sl sl--empty">
        <Disc3 className="sl__empty-icon" aria-hidden="true" />
        <h1>{error.status === 404 ? 'This link isn’t live (yet)' : 'Something went wrong'}</h1>
        <p>{error.status === 404 ? 'The release may not be out, or the link was mistyped.' : error.message}</p>
        <div className="sl__home"><Logo inverse /></div>
      </main>
    )
  }

  return (
    <main className="sl">
      {data && coverOk && <div className="sl__bg" style={{ backgroundImage: `url(${cover})` }} aria-hidden="true" />}
      <motion.div
        className="sl__card"
        initial={reduce ? false : { opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
      >
        <div className="sl__art">
          {data && coverOk ? (
            <motion.img src={cover} alt={`${data.title} cover art`} onError={() => setCoverOk(false)} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} />
          ) : (
            <div className="sl__art-fallback"><Disc3 aria-hidden="true" /></div>
          )}
        </div>
        {!data ? (
          <div className="sl__loading" aria-busy="true"><span /><span /><span /></div>
        ) : (
          <>
            <div className="sl__meta">
              <span className="sl__type">{data.type === 'ep' ? 'EP' : data.type}</span>
              <h1>{data.title}{data.version && <span> ({data.version})</span>}</h1>
              <p>{data.artists.join(', ')}</p>
            </div>
            <ul className="sl__stores">
              {stores.map((s, i) => (
                <motion.li key={s.id} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.04 }}>
                  {s.href ? (
                    <a href={s.href} target="_blank" rel="noopener noreferrer" className="sl__store">
                      <span>{s.name}</span>
                      <b>Listen <ArrowUpRight aria-hidden="true" /></b>
                    </a>
                  ) : (
                    <div className="sl__store sl__store--static"><span>{s.name}</span><b>Available</b></div>
                  )}
                </motion.li>
              ))}
            </ul>
            {stores.length === 0 && <p className="sl__soon">Rolling out to stores now. Check back soon.</p>}
            <button type="button" className="sl__share" onClick={share}><Share2 aria-hidden="true" /> Share</button>
          </>
        )}
      </motion.div>
      <div className="sl__footer">Released with <Logo inverse /></div>
    </main>
  )
}
