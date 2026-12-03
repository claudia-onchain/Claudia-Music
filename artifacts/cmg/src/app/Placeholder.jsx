import React from 'react'
import { Hammer } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { Card, EmptyState } from '../components/index.js'

// Temporary page body used until the real page lands.
export default function Placeholder({ title, subtitle }) {
  return (
    <>
      <PageHeader title={title} subtitle={subtitle} />
      <Card>
        <EmptyState icon={<Hammer />} title="Coming together" description="This part of the studio is being built." />
      </Card>
    </>
  )
}
