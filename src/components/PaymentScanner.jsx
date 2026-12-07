import { useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { openWhatsApp } from '../utils/whatsapp'
import { apiFetch } from '../utils/api'
import WhatsAppIcon from './WhatsAppIcon'
import './PaymentScanner.css'

const DEFAULT_PAYEE = 'Mansoor Ahmed'
const DEFAULT_UPI_ID = 'mansoor.291@okhdfcbank'
export default function PaymentScanner({
  amount,
  note = 'Campus Bull payment',
  service = 'Campus Bull payment',
  payeeName = DEFAULT_PAYEE,
  upiId = DEFAULT_UPI_ID,
}) {
  const { user } = useAuth()
  const [copied, setCopied] = useState(false)
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    service,
    amount: amount || '',
    utr: '',
    notes: '',
  })
  const [status, setStatus] = useState(null)
  const [saving, setSaving] = useState(false)

  const upiUri = useMemo(() => {
    const params = new URLSearchParams({
      pa: upiId,
      pn: payeeName,
      cu: 'INR',
      tn: note,
    })
    if (amount) params.set('am', String(amount))
    return `upi://pay?${params.toString()}`
  }, [amount, note, payeeName, upiId])

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=14&data=${encodeURIComponent(upiUri)}`

  const copyUpiId = async () => {
    try {
      await navigator.clipboard.writeText(upiId)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  const setField = (field) => (event) => {
    setForm(prev => ({ ...prev, [field]: event.target.value }))
  }

  const submitConfirmation = async (event) => {
    event.preventDefault()
    if (saving) return

    const utr = form.utr.trim().toUpperCase()
    if (utr.length < 6 || utr.length > 40) {
      setStatus({ type: 'error', text: 'Enter a valid UTR / Transaction ID.' })
      return
    }

    const details = [
      ['Name', form.name.trim()],
      ['Email', form.email.trim()],
      ['Phone', form.phone.trim()],
      ['Service', form.service.trim()],
      ['Amount', form.amount.trim() || 'Not provided'],
      ['UTR / Transaction ID', utr],
      ['Notes', form.notes.trim() || 'None'],
    ]

    const message = [
      'Hello,',
      '',
      `I have completed the payment for *${form.service.trim() || 'Campus Bull'}* and am sharing my details for verification.`,
      '',
      '*Payment Details:*',
      ...details.map(([label, value]) => `${label}: ${value}`),
      '',
      'Please confirm once the payment is verified. Thank you.',
    ].join('\n')

    // Record the payment first so the admin sees it even if the WhatsApp message is never sent.
    // A rejected UTR (invalid / already used by someone else) stops here with the reason.
    setSaving(true)
    let recorded = false
    try {
      await apiFetch('/payments', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name, email: form.email, phone: form.phone,
          service: form.service, amount: form.amount, utr, notes: form.notes,
        }),
      })
      recorded = true
    } catch (err) {
      if (err.status === 400 || err.status === 409) {
        setStatus({ type: 'error', text: err.message })
        setSaving(false)
        return
      }
      // Network / server problem: still let them reach the team on WhatsApp.
    }
    setSaving(false)

    openWhatsApp(message)

    // The form values are deliberately left in place: WhatsApp has only been
    // opened, the user has not sent anything yet, so they may need to retry
    // (re-submitting the same UTR is safe — it is not recorded twice).
    setStatus(recorded
      ? { type: 'success', text: 'Payment recorded and pending verification. WhatsApp is opening with your details — press send there so our team can confirm it quickly.' }
      : { type: 'error', text: 'We could not record your payment on the site just now. WhatsApp is opening — please send the message there so our team has your details.' })
  }

  return (
    <div className="payment-scanner card">
      <div className="payment-scanner-head">
        <span className="material-icons">qr_code_scanner</span>
        <div>
          <p className="payment-scanner-title">Scan to Pay</p>
          <p className="payment-scanner-sub">Use any UPI app to complete payment.</p>
        </div>
      </div>

      <div className="payment-qr-frame">
        <img src={qrUrl} alt={`UPI QR code for ${payeeName}`} className="payment-qr" />
      </div>

      <div className="payment-upi-details">
        <div>
          <span>Payee</span>
          <strong>{payeeName}</strong>
        </div>
        <div>
          <span>UPI ID</span>
          <strong>{upiId}</strong>
        </div>
      </div>

      <div className="payment-actions">
        <button type="button" className="btn-secondary" onClick={copyUpiId}>
          <span className="material-icons">{copied ? 'check' : 'content_copy'}</span>
          {copied ? 'Copied' : 'Copy UPI ID'}
        </button>
        <a className="btn-primary" href={upiUri}>
          <span className="material-icons">account_balance_wallet</span>
          Pay with UPI
        </a>
      </div>

      <form className="payment-confirm-form" onSubmit={submitConfirmation}>
        <div>
          <p className="payment-confirm-title">After payment, submit details</p>
          <p className="payment-confirm-sub">Enter the UTR / Transaction ID from your UPI app.</p>
        </div>

        <div className="payment-form-grid">
          <label>
            <span>Name</span>
            <input value={form.name} onChange={setField('name')} required />
          </label>
          <label>
            <span>Email</span>
            <input type="email" value={form.email} onChange={setField('email')} required />
          </label>
          <label>
            <span>Phone</span>
            <input type="tel" value={form.phone} onChange={setField('phone')} required />
          </label>
          <label>
            <span>Service</span>
            <input value={form.service} onChange={setField('service')} required />
          </label>
          <label>
            <span>Amount</span>
            <input value={form.amount} onChange={setField('amount')} placeholder="e.g. 25000" />
          </label>
          <label>
            <span>UTR / Transaction ID</span>
            <input value={form.utr} onChange={setField('utr')} placeholder="e.g. 412345678901" required />
          </label>
        </div>

        <label className="payment-notes-field">
          <span>Notes</span>
          <textarea value={form.notes} onChange={setField('notes')} placeholder="Plan name, screenshot note, or anything our team should know" rows={3} />
        </label>

        {status && (
          <div className={`payment-form-status ${status.type}`}>
            {status.text}
          </div>
        )}

        <button type="submit" className="btn-primary payment-submit" disabled={saving}>
          <WhatsAppIcon />
          {saving ? 'Saving…' : 'Submit & Send on WhatsApp'}
        </button>
      </form>
    </div>
  )
}
