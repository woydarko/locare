import { useEffect, useState } from 'react'
import { formatAsset, type Asset } from '@locare/shared/cwbtc'
import { GEAR_CATALOG, type GearId } from '@locare/shared/gear'
import { summarizeReceipt } from '../../rental/receipt'
import type { ReceiptRow } from '../../rental/session'
import { Button } from '../components/Button'
import { Panel } from '../components/Panel'

const LABEL: Record<ReceiptRow['status'], string> = { paid: 'Paid', failed: 'Failed', not_charged: 'Not charged' }
const short = (h?: string) => (h ? `${h.slice(0, 8)}...${h.slice(-4)}` : '-')

/** Run summary with an honest payment receipt (PRD F-10). */
export function Summary({ gearId, pricePerMin, asset = 'ckb', rows, pending, onAgain, onArmory }: { gearId: GearId | null; pricePerMin: bigint; asset?: Asset; rows: ReceiptRow[]; pending?: boolean; onAgain: () => void; onArmory: () => void }) {
  const [s, setS] = useState<Awaited<ReturnType<typeof summarizeReceipt>> | null>(null)
  useEffect(() => { void summarizeReceipt(rows, pricePerMin).then(setS) }, [rows, pricePerMin])
  return (
    <Panel title="Run summary">
      {gearId ? (
        <>
          <p>Rented: {GEAR_CATALOG[gearId].name}. Minutes paid {s?.paidMinutes ?? '...'}, spent {s ? formatAsset(asset, s.spent) : '...'}, fees {s ? formatAsset(asset, s.fees) : '...'}.</p>
          {pending && <p className="muted">Finishing the payment for the current minute...</p>}
          <ul className="mono">
            {rows.map((r) => <li key={r.minute}>min {r.minute}  {LABEL[r.status]}  {short(r.paymentHash)}{r.status === 'paid' ? `  proof ${short(r.preimage)}` : r.error ? `  (${r.error})` : ''}</li>)}
          </ul>
          <p className="muted">{s?.allProofsValid === false ? 'Warning: a payment proof did not verify.' : 'Proof: each paid minute\'s preimage hashes to its payment hash (checked in your browser).'} Payments went from you through Bottle to the owner over Fiber testnet.</p>
        </>
      ) : <p>Run over. Rent gear in the Armory to try a new playstyle.</p>}
      <div className="row"><Button onClick={onAgain} autoFocus>Play again</Button><Button variant="secondary" onClick={onArmory}>Armory</Button></div>
    </Panel>
  )
}
