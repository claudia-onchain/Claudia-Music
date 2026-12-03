import React, { useEffect, useState } from 'react'
import { Disc3 } from 'lucide-react'
import { api } from '../../../lib/api.js'

// Admin-signed cover preview (short-lived URL from the storage origin).
export default function CoverThumb({ fileId, size = 56, radius = 12 }) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    let live = true
    setUrl(null)
    if (fileId) api.get(`/api/admin/files/${fileId}/url?variant=preview`).then((r) => live && setUrl(r.url)).catch(() => {})
    return () => { live = false }
  }, [fileId])
  return (
    <span className="adm-cover" style={{ width: size, height: size, borderRadius: radius }}>
      {url ? <img src={url} alt="" loading="lazy" /> : <Disc3 aria-hidden="true" />}
    </span>
  )
}
