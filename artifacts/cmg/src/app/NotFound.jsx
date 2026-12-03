import React from 'react'
import { motion } from 'motion/react'
import { Button, Logo } from '../components/index.js'

export default function NotFound() {
  return (
    <div className="nf">
      <Logo />
      <motion.div className="nf__disc" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 6, ease: 'linear' }} aria-hidden="true">
        <span>404</span>
      </motion.div>
      <h1 className="display">This track isn’t on the record.</h1>
      <p>The page you’re looking for doesn’t exist or has moved.</p>
      <Button to="/" variant="primary">Back to Claudia Music Group</Button>
    </div>
  )
}
