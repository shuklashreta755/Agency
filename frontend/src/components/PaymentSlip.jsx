import React, { useEffect, useRef } from 'react';

const fmt = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`;

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function belowThousand(n) {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
  return `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${belowThousand(n % 100)}` : ''}`;
}

function amountInWords(value) {
  const n = Math.round(Number(value) || 0);
  if (n === 0) return 'Zero Rupees Only';
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;
  const parts = [];
  if (crore) parts.push(`${belowThousand(crore)} Crore`);
  if (lakh) parts.push(`${belowThousand(lakh)} Lakh`);
  if (thousand) parts.push(`${belowThousand(thousand)} Thousand`);
  if (rest) parts.push(belowThousand(rest));
  return `${parts.join(' ')} Rupees Only`;
}

const SLIP_CSS = `
  body { margin: 0; font-family: 'Segoe UI', Inter, Arial, sans-serif; color: #0f172a; background: #fff; }
  .slip { width: 720px; max-width: 100%; margin: 0 auto; padding: 28px 32px; box-sizing: border-box; }
  .slip-head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #2f6fed; padding-bottom: 14px; margin-bottom: 18px; }
  .slip-brand { font-size: 20px; font-weight: 800; }
  .slip-brand span { display: block; font-size: 12px; font-weight: 500; color: #5b6478; margin-top: 2px; }
  .slip-title { text-align: right; }
  .slip-title strong { display: block; font-size: 16px; }
  .slip-title span { font-size: 12px; color: #5b6478; }
  .slip-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 24px; margin-bottom: 16px; }
  .slip-field label { display: block; font-size: 11px; font-weight: 700; letter-spacing: .4px; text-transform: uppercase; color: #93a0b4; margin-bottom: 2px; }
  .slip-field div { font-size: 13.5px; font-weight: 600; }
  .slip-amount { background: #e8f0ff; border-radius: 10px; padding: 14px 16px; margin: 14px 0; }
  .slip-amount .num { font-size: 22px; font-weight: 800; color: #2f6fed; }
  .slip-amount .words { font-size: 12.5px; color: #5b6478; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 8px; }
  th { text-align: left; font-size: 11px; letter-spacing: .4px; text-transform: uppercase; color: #93a0b4; padding: 8px 0; border-bottom: 1px solid #e6e9f0; }
  td { padding: 8px 0; border-bottom: 1px solid #e6e9f0; }
  .paid { color: #1fb579; font-weight: 700; }
  .pending { color: #e8a13b; font-weight: 700; }
  .slip-foot { display: flex; justify-content: space-between; margin-top: 28px; font-size: 12px; color: #5b6478; }
  .slip-sign { text-align: right; }
  .slip-sign strong { display: block; color: #0f172a; margin-top: 28px; }
  .note { font-size: 11px; color: #93a0b4; margin-top: 18px; text-align: center; }
  @media print { body { background: #fff; } .slip { width: auto; padding: 0; } }
`;

function slipFilename(booking, inst) {
  const code = booking.bookingCode || booking.id.slice(0, 8);
  return `Payment-Slip-${code}-Inst-${inst.sequenceNumber}.html`;
}

function receiptNo(booking, inst) {
  const code = booking.bookingCode || `BK-${booking.id.slice(0, 8).toUpperCase()}`;
  return `${code}-P${inst.sequenceNumber}`;
}

export default function PaymentSlip({
  booking,
  installment,
  installments = [],
  totalAmount,
  paidAmount,
  pendingAmount,
  receivedBy,
  onClose,
}) {
  const paperRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!booking || !installment) return null;

  const openPrintWindow = () => {
    const paper = paperRef.current;
    if (!paper) return;
    const w = window.open('', '_blank', 'width=820,height=1000');
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${slipFilename(booking, installment)}</title><style>${SLIP_CSS}</style></head><body>${paper.innerHTML}</body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 250);
  };

  const downloadSlip = () => {
    const paper = paperRef.current;
    if (!paper) return;
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${slipFilename(booking, installment)}</title><style>${SLIP_CSS}</style></head><body>${paper.innerHTML}</body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = slipFilename(booking, installment);
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="confirm-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="slip-modal" role="dialog" aria-modal="true">
        <div className="card-head" style={{ marginBottom: 12 }}>
          <div className="card-title">Payment Slip</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-ghost" onClick={downloadSlip}>Download</button>
            <button type="button" className="btn btn-primary" onClick={openPrintWindow}>Print</button>
            <button type="button" className="btn btn-ghost" onClick={onClose}>Close</button>
          </div>
        </div>

        <div ref={paperRef} className="slip-paper">
          <div className="slip">
            <div className="slip-head">
              <div className="slip-brand">
                PropelCRM
                <span>Payment Receipt</span>
              </div>
              <div className="slip-title">
                <strong>{receiptNo(booking, installment)}</strong>
                <span>Paid on {installment.paymentDate || '—'}</span>
              </div>
            </div>

            <div className="slip-grid">
              <div className="slip-field">
                <label>Client</label>
                <div>{booking.lead?.customerName || '—'}</div>
              </div>
              <div className="slip-field">
                <label>Phone</label>
                <div>{booking.lead?.phone || '—'}</div>
              </div>
              <div className="slip-field">
                <label>Project</label>
                <div>{booking.project?.name || '—'}{booking.project?.city ? `, ${booking.project.city}` : ''}</div>
              </div>
              <div className="slip-field">
                <label>Unit</label>
                <div>{booking.unit?.unitNo || '—'} {booking.unit?.unitType ? `(${booking.unit.unitType})` : ''}</div>
              </div>
              <div className="slip-field">
                <label>Booking</label>
                <div>{booking.bookingCode || booking.id.slice(0, 8)} · {booking.bookingDate}</div>
              </div>
              <div className="slip-field">
                <label>Payment Plan</label>
                <div>{booking.paymentPlanRef?.name || 'Full Payment'}</div>
              </div>
              <div className="slip-field">
                <label>Installment</label>
                <div>{installment.sequenceNumber}. {installment.name} ({Number(installment.percentage)}%)</div>
              </div>
              <div className="slip-field">
                <label>Milestone</label>
                <div>{installment.milestone || '—'}</div>
              </div>
              <div className="slip-field">
                <label>Payment Method</label>
                <div>{installment.paymentMethod || '—'}</div>
              </div>
              <div className="slip-field">
                <label>Transaction / Reference</label>
                <div>{installment.transactionRef || '—'}</div>
              </div>
            </div>

            <div className="slip-amount">
              <div className="num">{fmt(installment.amount)} received</div>
              <div className="words">{amountInWords(installment.amount)}</div>
              {installment.remarks ? <div className="words">Remarks: {installment.remarks}</div> : null}
            </div>

            <div className="slip-grid">
              <div className="slip-field"><label>Selling Price</label><div>{fmt(totalAmount)}</div></div>
              <div className="slip-field"><label>Total Paid</label><div>{fmt(paidAmount)}</div></div>
              <div className="slip-field"><label>Pending</label><div>{fmt(pendingAmount)}</div></div>
              <div className="slip-field"><label>Agent</label><div>{booking.agent?.name || 'Unassigned'}</div></div>
            </div>

            {installments.length > 0 && (
              <>
                <div className="slip-field" style={{ marginTop: 8 }}><label>Payment schedule</label></div>
                <table>
                  <thead>
                    <tr><th>Installment</th><th>Amount</th><th>Status</th><th>Paid On</th></tr>
                  </thead>
                  <tbody>
                    {installments.map((row) => (
                      <tr key={row.id}>
                        <td>{row.sequenceNumber}. {row.name}</td>
                        <td>{fmt(row.amount)}</td>
                        <td className={row.status === 'Paid' ? 'paid' : 'pending'}>{row.status}</td>
                        <td>{row.status === 'Paid' ? (row.paymentDate || '—') : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}

            <div className="slip-foot">
              <div>Generated on {new Date().toLocaleString('en-IN')}</div>
              <div className="slip-sign">
                Received by
                <strong>{receivedBy || '—'}</strong>
              </div>
            </div>
            <div className="note">This is a computer-generated payment receipt.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
