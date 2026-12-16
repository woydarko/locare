import { useEffect, useState } from 'react'
import { formatAsset, type Asset } from '@locare/shared/cwbtc'
import { GEAR_CATALOG, type GearId } from '@locare/shared/gear'
import { summarizeReceipt } from '../../rental/receipt'
import type { ReceiptRow } from '../../rental/session'
import { Button } from '../components/Button'
import { GearIcon } from '../components/GearIcon'

const LABEL: Record<ReceiptRow['status'], string> = { paid: 'Paid', failed: 'Failed', not_charged: 'Not charged' }
const short = (h?: string) => (h ? `${h.slice(0, 8)}...${h.slice(-4)}` : '-')

/** Run summary as a paper receipt with an honest list of payments (PRD F-10). */
export function Summary({ gearId, pricePerMin, asset = 'ckb', rows, pending, onAgain, onArmory }: { gearId: GearId | null; pricePerMin: bigint; asset?: Asset; rows: ReceiptRow[]; pending?: boolean; onAgain: () => void; onArmory: () => void }) {
  const [s, setS] = useState<Awaited<ReturnType<typeof summarizeReceipt>> | null>(null)
  useEffect(() => { void summarizeReceipt(rows, pricePerMin).then(setS) }, [rows, pricePerMin])
  const broken = s?.allProofsValid === false
  return (
    <section className="paper receipt" role="dialog" aria-label="Run summary">
      <div className="receipt-body">
        <h2>Run summary</h2>
        {gearId ? (
          <>
            <div className="receipt-top">
              <GearIcon gearId={gearId} />
              <dl className="bill">
                <div><dt>Rented</dt><dd>{GEAR_CATALOG[gearId].name}</dd></div>
                <div><dt>Minutes paid</dt><dd>{s?.paidMinutes ?? '...'}</dd></div>
                <div><dt>Spent</dt><dd>{s ? formatAsset(asset, s.spent) : '...'}</dd></div>
                <div><dt>Fees</dt><dd>{s ? formatAsset(asset, s.fees) : '...'}</dd></div>
                <div className="bill-total"><dt>Total</dt><dd>{s ? formatAsset(asset, s.spent + s.fees) : '...'}</dd></div>
              </dl>
            </div>
            {pending && <p className="waiting">Finishing the payment for the current minute...</p>}
            {rows.length > 0 && (
              <ul className="receipt-rows">
                {rows.map((r) => (
                  <li key={r.minute}>
                    <span>min {r.minute}</span> <span className={`st-${r.status}`}>{LABEL[r.status]}</span> <span>{short(r.paymentHash)}</span> <span>{r.status === 'paid' ? `proof ${short(r.preimage)}` : r.error ? `(${r.error})` : ''}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="receipt-foot">
              {s && !broken && s.paidMinutes > 0 && <span className="wax" aria-hidden />}
              <p><span className={broken ? 'st-failed' : undefined}>{broken ? 'Warning: a payment proof did not verify.' : 'Proof: each paid minute\'s preimage hashes to its payment hash (checked in your browser).'}</span> Payments went from you through Bottle to the owner over Fiber testnet.</p>
            </div>
          </>
        ) : (
          <>
            <div className="teaser" aria-hidden><GearIcon gearId="ember-keris" /><GearIcon gearId="storm-spear" /><GearIcon gearId="rattan-ward" /></div>
            <p className="center">Run over. Rent gear in the Armory to try a new playstyle.</p>
          </>
        )}
        <div className="receipt-buttons"><Button onClick={onAgain} autoFocus>Play again</Button><Button variant="secondary" onClick={onArmory}>Armory</Button></div>
      </div>
    </section>
  )
}
