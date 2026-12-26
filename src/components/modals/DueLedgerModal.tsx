import React, { useState, useEffect } from 'react';
import { X, BookMarked, Printer, HandCoins, Check, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { CustomerDueSummary, DueRecord, SaleRecord } from '../../types';
import { formatCurrency, formatDateDisplay, getLocalDateStr, cleanDueDescription, isDateFuture, normalizeIsoDateStr } from '../../utils/helpers';

interface DueLedgerModalProps {
  dueRecords: DueRecord[];
  sales: SaleRecord[];
  customerSummaries: CustomerDueSummary[];
  dueTotals: { shopTotalDue: number; shopTotalPaid: number; netDue: number };
  currentUser: string;
  onClose: () => void;
  onOpenLedgerPrint: (filterCustomer?: string, startDate?: string, endDate?: string, month?: string) => void;
  onPrintInvoice: (sale: SaleRecord) => void;
  onSubmitPayment: (paymentData: any) => Promise<void>;
  showToast: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

export const DueLedgerModal: React.FC<DueLedgerModalProps> = ({
  dueRecords,
  sales,
  customerSummaries,
  dueTotals,
  currentUser,
  onClose,
  onOpenLedgerPrint,
  onPrintInvoice,
  onSubmitPayment,
  showToast
}) => {
  const [selectedFilterCust, setSelectedFilterCust] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [filterMonth, setFilterMonth] = useState('');

  // Payment form state
  const [paymentCustomer, setPaymentCustomer] = useState('');
  const [paymentPhone, setPaymentPhone] = useState('');
  const [paymentAddress, setPaymentAddress] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(() => getLocalDateStr());
  const [paymentDesc, setPaymentDesc] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filter records (supports "ALL" or "Name::Phone")
  const [filterCustName, filterCustPhone = ''] = selectedFilterCust !== 'ALL' ? selectedFilterCust.split('::') : ['', ''];
  const normFilterPhone = filterCustPhone.replace(/[\s\-\(\)]/g, '');

  const filteredRecords = dueRecords.filter(r => {
    if (selectedFilterCust !== 'ALL') {
      if (r.customer.trim().toLowerCase() !== filterCustName.trim().toLowerCase()) return false;
      if (normFilterPhone) {
        const rPhoneNorm = (r.phone || '').replace(/[\s\-\(\)]/g, '');
        if (rPhoneNorm && rPhoneNorm !== normFilterPhone) return false;
      }
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const matchName = r.customer.toLowerCase().includes(q);
      const matchPhone = (r.phone || '').toLowerCase().includes(q);
      const matchDesc = (r.desc || '').toLowerCase().includes(q);
      const matchId = (r.id || '').toLowerCase().includes(q);
      if (!matchName && !matchPhone && !matchDesc && !matchId) return false;
    }
    const dt = normalizeIsoDateStr(r.date);
    if (filterMonth && (!dt || !dt.startsWith(filterMonth))) return false;
    if (filterStartDate && (!dt || dt < filterStartDate)) return false;
    if (filterEndDate && (!dt || dt > filterEndDate)) return false;
    return true;
  });

  // Calculate filtered totals
  let activeBilled = 0;
  let activePaid = 0;
  filteredRecords.forEach(r => {
    activeBilled += r.due || 0;
    activePaid += r.paid || 0;
  });
  const activeNet = activeBilled - activePaid;
  const isUnfilteredAll =
    selectedFilterCust === 'ALL' &&
    !filterStartDate &&
    !filterEndDate &&
    !filterMonth &&
    !searchQuery.trim();

  const handleCustomerSelectChange = (val: string) => {
    if (!val || val === 'ALL') {
      setPaymentCustomer('');
      setPaymentPhone('');
      setPaymentAddress('');
      return;
    }
    const [custName, custPhone] = val.split('::');
    const normCustPhone = (custPhone || '').replace(/[\s\-\(\)]/g, '');
    setPaymentCustomer(custName);
    const m = custPhone !== undefined
      ? customerSummaries.find(c =>
          c.name.toLowerCase() === custName.toLowerCase() &&
          (c.phone || '').replace(/[\s\-\(\)]/g, '') === normCustPhone
        )
      : customerSummaries.find(c => c.name.toLowerCase() === custName.toLowerCase());
    if (m) {
      setPaymentPhone(m.phone || '');
      setPaymentAddress(m.address || '');
    } else {
      setPaymentPhone(custPhone || '');
      setPaymentAddress('');
    }
  };

  // Auto-sync bottom payment dropdown whenever top filter customer changes
  const handleFilterCustomerChange = (val: string) => {
    setSelectedFilterCust(val);
    if (val === 'ALL') {
      setPaymentCustomer('');
      setPaymentPhone('');
      setPaymentAddress('');
    } else {
      handleCustomerSelectChange(val);
    }
  };

  // Keep synced selection valid if customer's due becomes 0 after payment
  useEffect(() => {
    if (selectedFilterCust !== 'ALL') {
      const stillActive = customerSummaries.some(c => `${c.name}::${c.phone || ''}` === selectedFilterCust);
      if (!stillActive) {
        setSelectedFilterCust('ALL');
        setPaymentCustomer('');
        setPaymentPhone('');
        setPaymentAddress('');
      }
    }
  }, [customerSummaries, selectedFilterCust]);

  // Open single memo detail invoice when clicking print icon next to Memo No
  const handleRowPrintClick = (r: DueRecord) => {
    const invMatch = /^INV-(\d+)$/i.exec((r.id || '').trim()) || /Memo\s*#(\d+)/i.exec(r.desc || '');
    if (invMatch) {
      const invNo = parseInt(invMatch[1], 10);
      const matchedSale = sales.find(s => Number(s.invoiceNo) === invNo);
      if (matchedSale) {
        onPrintInvoice(matchedSale);
        return;
      }
      showToast(`মেমো #${invNo} এর বিস্তারিত সেলস রেকর্ডে পাওয়া যায়নি।`, 'warning');
      return;
    }
    onOpenLedgerPrint(`${r.customer}::${r.phone || ''}`, filterStartDate, filterEndDate, filterMonth);
  };

  const normPaymentPhone = (paymentPhone || '').replace(/[\s\-\(\)]/g, '');
  const selectedPaymentSummary = paymentCustomer
    ? customerSummaries.find(c => {
        if (c.name.toLowerCase() !== paymentCustomer.toLowerCase()) return false;
        const csPhoneNorm = (c.phone || '').replace(/[\s\-\(\)]/g, '');
        return !normPaymentPhone || !csPhoneNorm || csPhoneNorm === normPaymentPhone;
      })
    : null;

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(paymentAmount) || 0;
    if (!paymentCustomer) {
      showToast('Please select a due customer!', 'warning');
      return;
    }
    if (amt <= 0) {
      showToast('Please enter a valid payment amount!', 'warning');
      return;
    }
    if (selectedPaymentSummary && amt > selectedPaymentSummary.netBalance + 0.01) {
      showToast(
        `পেমেন্ট টাকা (${formatCurrency(amt)}) কাস্টমারের মোট বাকি (${formatCurrency(selectedPaymentSummary.netBalance)}) থেকে বেশি হতে পারবে না!`,
        'error'
      );
      return;
    }
    if (isDateFuture(paymentDate)) {
      showToast('ভবিষ্যতের তারিখে পেমেন্ট এন্ট্রি দেওয়া যাবে না! আজ অথবা পূর্বের তারিখ দিন।', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmitPayment({
        customer: paymentCustomer,
        phone: paymentPhone,
        address: paymentAddress,
        amount: amt,
        date: paymentDate,
        desc: paymentDesc || 'Cash / bKash Payment',
        user: currentUser
      });
      if (selectedFilterCust === 'ALL') {
        setPaymentCustomer('');
        setPaymentPhone('');
        setPaymentAddress('');
      }
      setPaymentAmount('');
      setPaymentDesc('');
    } catch (err: any) {
      showToast(err.message || 'Payment error', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="no-print print:hidden fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-slate-900 border border-amber-500/40 text-slate-100 w-full max-w-5xl rounded-3xl p-5 sm:p-7 shadow-2xl space-y-5 my-4">
        {/* Top Header */}
        <div className="flex justify-between items-center border-b border-slate-800 pb-3 flex-wrap gap-2">
          <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <BookMarked className="w-4 h-4" />
            </div>
            <span>Customer Due Ledger & Payment Collection</span>
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenLedgerPrint(selectedFilterCust, filterStartDate, filterEndDate, filterMonth)}
              className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Printer className="w-4 h-4 text-amber-300" />
              <span>Ledger Print / PDF</span>
            </button>
            <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-slate-950 border border-rose-500/30 p-3.5 rounded-2xl flex justify-between items-center">
            <div>
              <span className="text-[10px] uppercase font-bold text-rose-400 block">Total Due Billed (Dr)</span>
              <div className="text-lg font-black text-white font-tabular">
                {formatCurrency(isUnfilteredAll ? dueTotals.shopTotalDue : activeBilled)}
              </div>
            </div>
            <div className="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
          </div>

          <div className="bg-slate-950 border border-emerald-500/30 p-3.5 rounded-2xl flex justify-between items-center">
            <div>
              <span className="text-[10px] uppercase font-bold text-emerald-400 block">Total Paid (Cr)</span>
              <div className="text-lg font-black text-white font-tabular">
                {formatCurrency(isUnfilteredAll ? dueTotals.shopTotalPaid : activePaid)}
              </div>
            </div>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>

          <div className="bg-gradient-to-r from-amber-600 to-orange-600 p-3.5 rounded-2xl text-white flex justify-between items-center shadow-lg">
            <div>
              <span className="text-[10px] uppercase font-black text-amber-100 block">
                Current Outstanding (Net Due)
              </span>
              <div className="text-2xl sm:text-3xl font-black text-white font-tabular">
                {formatCurrency(isUnfilteredAll ? dueTotals.netDue : activeNet)}
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-white/20 text-amber-300 flex items-center justify-center">
              <HandCoins className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Search & Filter Customer Ledger
            </h4>
            <span className="text-xs text-amber-400 font-bold">
              Total {filteredRecords.length} Entries
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-4">
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search customer, mobile or memo..."
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs text-white font-bold placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="sm:col-span-3">
              <select
                value={selectedFilterCust}
                onChange={e => handleFilterCustomerChange(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs text-white font-bold focus:outline-none"
              >
                <option value="ALL">All Due Customers ({customerSummaries.length})</option>
                {customerSummaries.map((c, idx) => (
                  <option key={`${c.name}::${c.phone || idx}`} value={`${c.name}::${c.phone || ''}`}>
                    {c.name}{c.phone ? ` (${c.phone})` : ''} (Due: {formatCurrency(c.netBalance)})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 flex items-center gap-1 bg-slate-900 border border-slate-700/80 rounded-xl px-2 py-1 text-xs">
              <span className="text-slate-400 font-medium text-[11px]">From:</span>
              <input
                type="date"
                value={filterStartDate}
                onChange={e => {
                  setFilterStartDate(e.target.value);
                  setFilterMonth('');
                }}
                className="bg-transparent text-white font-bold text-[11px] focus:outline-none w-full"
              />
            </div>

            <div className="sm:col-span-2 flex items-center gap-1 bg-slate-900 border border-slate-700/80 rounded-xl px-2 py-1 text-xs">
              <span className="text-slate-400 font-medium text-[11px]">To:</span>
              <input
                type="date"
                value={filterEndDate}
                onChange={e => {
                  setFilterEndDate(e.target.value);
                  setFilterMonth('');
                }}
                className="bg-transparent text-white font-bold text-[11px] focus:outline-none w-full"
              />
            </div>

            <div className="sm:col-span-1 flex items-center gap-1 bg-slate-900 border border-slate-700/80 rounded-xl px-1.5 py-1 text-xs">
              <input
                type="month"
                value={filterMonth}
                onChange={e => {
                  setFilterMonth(e.target.value);
                  setFilterStartDate('');
                  setFilterEndDate('');
                }}
                className="bg-transparent text-white font-bold text-[10px] focus:outline-none w-full"
                title="Filter by Month"
              />
            </div>
          </div>
        </div>

        {/* Ledger Table */}
        <div className="max-h-64 overflow-y-auto border border-slate-800 rounded-2xl bg-slate-950">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-900 text-slate-300 uppercase text-[10px] font-bold border-b border-slate-800 sticky top-0">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Customer & Contact</th>
                <th className="p-2 w-20 text-center">Particulars</th>
                <th className="p-3">Description</th>
                <th className="p-3 text-right">Due (Dr)</th>
                <th className="p-3 text-right">Paid (Cr)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 font-medium">
                    No ledger entries found.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-900/60 transition">
                    <td className="p-3 whitespace-nowrap text-slate-400 font-semibold">
                      {formatDateDisplay(r.date)}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-between gap-1">
                        <div>
                          <div className="font-bold text-white text-xs sm:text-sm">{r.customer}</div>
                          <div className="text-[10px] text-amber-300 font-medium mt-0.5">
                            {r.phone || '--'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRowPrintClick(r)}
                          className="p-1 hover:bg-slate-800 text-slate-400 hover:text-amber-400 rounded transition cursor-pointer"
                          title={r.id.startsWith('INV-') ? `View & Print Memo #${r.id.replace('INV-', '')} Details` : `Print ${r.customer}'s Due Ledger`}
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="p-2 w-20 text-center text-amber-300 font-bold whitespace-nowrap">
                      {r.id.startsWith('INV-') ? `#${r.id.replace('INV-', '')}` : r.type}
                    </td>
                    <td className="p-3 text-slate-300 text-xs">{cleanDueDescription(r.desc, r.type || '--')}</td>
                    <td className="p-3 text-right font-black text-rose-400 font-tabular">
                      {r.due > 0 ? formatCurrency(r.due) : '-'}
                    </td>
                    <td className="p-3 text-right font-black text-emerald-400 font-tabular">
                      {r.paid > 0 ? formatCurrency(r.paid) : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Customer Payment Collection Form */}
        <form
          onSubmit={handlePaymentSubmit}
          className="bg-slate-950 p-4 rounded-2xl border border-emerald-500/30 space-y-3"
        >
          <div className="flex justify-between items-center">
            <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <HandCoins className="w-4 h-4 text-emerald-400" />
              <span>Receive Customer Payment</span>
            </h4>
            <span className="text-[10px] text-slate-400">
              * Only customers with outstanding due are listed
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-4">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Select Due Customer *
              </label>
              <select
                required
                value={paymentCustomer ? `${paymentCustomer}::${paymentPhone}` : ''}
                onChange={e => handleCustomerSelectChange(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs sm:text-sm text-white font-bold focus:outline-none focus:border-emerald-500"
              >
                <option value="">Select customer...</option>
                {customerSummaries.map((c, idx) => (
                  <option key={`${c.name}::${c.phone || idx}`} value={`${c.name}::${c.phone || ''}`}>
                    {c.name}{c.phone ? ` (${c.phone})` : ''} (Due: {formatCurrency(c.netBalance)})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Mobile</label>
              <input
                type="text"
                readOnly
                value={paymentPhone}
                placeholder="017xxxxxxxx"
                className="w-full bg-slate-900/60 border border-slate-700/60 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-400 font-semibold focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-emerald-400 mb-1">
                Amount (Tk) *
              </label>
              <input
                type="number"
                step="any"
                min="1"
                max={selectedPaymentSummary ? Math.round(selectedPaymentSummary.netBalance * 100) / 100 : undefined}
                required
                value={paymentAmount}
                onChange={e => setPaymentAmount(e.target.value)}
                placeholder="0"
                className="w-full bg-slate-900 border border-emerald-500/50 rounded-xl px-3 py-2 text-sm text-emerald-400 font-black text-right focus:outline-none font-tabular"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Date *</label>
              <input
                type="date"
                required
                max={getLocalDateStr()}
                value={paymentDate}
                onChange={e => setPaymentDate(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs sm:text-sm text-white font-semibold focus:outline-none"
              />
            </div>

            <div className="sm:col-span-12 flex gap-2 items-center">
              <input
                type="text"
                value={paymentDesc}
                onChange={e => setPaymentDesc(e.target.value)}
                placeholder="Payment method / Note (e.g. Cash payment at counter / bKash 017...)"
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-shrink-0 px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-xl text-xs sm:text-sm shadow-md transition whitespace-nowrap cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Save Payment</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
