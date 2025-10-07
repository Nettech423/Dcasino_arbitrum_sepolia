import React from 'react'
import BetUI from './components/BetUI'

export default function App(){
  return (
    <div style={{fontFamily:'Arial, sans-serif', padding:20}}>
      <h1>AEYE — Decentralized Casino (Arbitrum Sepolia)</h1>
      <p><strong>Warning:</strong> Development demo only. Do not use with real funds without audits and legal clearance.</p>
      <BetUI />
    </div>
  )
}
