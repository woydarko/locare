// Usage: node src/wait-tx.ts <txHash> - waits until the transaction is committed on testnet.
const hash = process.argv[2]
for (let i = 0; i < 60; i++) {
  const r = await fetch('https://testnet.ckbapp.dev/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'get_transaction', params: [hash] }) }).then((r) => r.json())
  const status = r.result?.tx_status?.status
  if (status === 'committed') { console.log(`committed ${hash}`); process.exit(0) }
  if (status === 'rejected') { console.error(`rejected ${hash}: ${r.result.tx_status.reason}`); process.exit(1) }
  await new Promise((res) => setTimeout(res, 5_000))
}
console.error(`timeout waiting for ${hash}`); process.exit(1)
