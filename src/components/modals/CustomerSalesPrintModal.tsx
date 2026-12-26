import React, { useState } from 'react';
import { X, Printer, TrendingUp, Users, FileText } from 'lucide-react';
import { SaleRecord, Customer } from '../../types';
import { formatCurrency, formatDateDisplay, formatInvoicePrintTimestamp, formatPeriodHeader, resolveCustomerAddress, getSalePaidAmount, normalizeIsoDateStr } from '../../utils/helpers';
import { ReportFooter } from '../ReportFooter';

interface CustomerSalesPrintModalProps {
  sales: SaleRecord[];
  customers: Customer[];
  filterCustomer?: string;
  startDate: string;
  endDate: string;
  currentUser: string;
  onClose: () => void;
}

export const CustomerSalesPrintModal: React.FC<CustomerSalesPrintModalProps> = ({
  sales,
  customers,
  filterCustomer = '',
  startDate,
  endDate,
  currentUser,
  onClose
}) => {
  const [selectedCust, setSelectedCust] = useState(filterCustomer || '');
  const isSingle = Boolean(selectedCust && selectedCust.trim() !== '');
  const [selectedCustName, selectedCustPhone = ''] = isSingle ? selectedCust.split('::') : ['', ''];
  const normSelPhone = selectedCustPhone.replace(/[\s\-\(\)]/g, '');

  const [viewMode, setViewMode] = useState<'summary' | 'detailed'>(isSingle ? 'detailed' : 'summary');
  const nowFormatted = formatInvoicePrintTimestamp(new Date());

  // Filter sales by customer and date range
  const filteredSales = sales.filter(s => {
    if (isSingle) {
      if ((s.customer || '').trim().toLowerCase() !== selectedCustName.trim().toLowerCase()) {
        return false;
      }
      if (normSelPhone) {
        const sPhoneNorm = (s.phone || '').replace(/[\s\-\(\)]/g, '');
        if (sPhoneNorm && sPhoneNorm !== normSelPhone) return false;
      }
    }
    const d = normalizeIsoDateStr(s.rawDate || s.date);
    if (startDate && (!d || d < startDate)) return false;
    if (endDate && (!d || d > endDate)) return false;
    return true;
  });

  // Detect multiple phones per customer name to avoid colliding distinct customers with identical names
  const phonesByName: Record<string, Set<string>> = {};
  filteredSales.forEach(s => {
    const rawName = (s.customer || 'Cash Customer').trim() || 'Cash Customer';
    const normP = (s.phone || '').trim().replace(/[\s\-\(\)]/g, '');
    if (!normP) return;
    const nl = rawName.toLowerCase();
    if (!phonesByName[nl]) phonesByName[nl] = new Set();
    phonesByName[nl].add(normP);
  });

  // Aggregate by customer
  const custMap: Record<string, {
    name: string;
    phone: string;
    address: string;
    memoCount: number;
    totalPurchased: number;
    totalPaid: number;
    totalDue: number;
  }> = {};

  let totalSales = 0;
  let totalPaid = 0;
  let totalDue = 0;

  filteredSales.forEach(s => {
    const rawName = (s.customer || 'Cash Customer').trim() || 'Cash Customer';
    const nl = rawName.toLowerCase();
    const cleanPhone = (s.phone || '').trim();
    const normP = cleanPhone.replace(/[\s\-\(\)]/g, '');
    const hasMultiplePhones = (phonesByName[nl]?.size || 0) > 1;
    const key = hasMultiplePhones && normP ? `${nl}::${normP}` : nl;

    if (!custMap[key]) {
      const matched = (normP ? customers.find(c => (c.phone || '').replace(/[\s\-\(\)]/g, '') === normP) : null)
        || customers.find(c => c.name.trim().toLowerCase() === nl);
      const isCash = nl === 'cash customer';
      custMap[key] = {
        name: rawName,
        phone: cleanPhone || matched?.phone || '--',
        address: isCash ? '--' : (s.address || resolveCustomerAddress(rawName, matched?.address)),
        memoCount: 0,
        totalPurchased: 0,
        totalPaid: 0,
        totalDue: 0
      };
    }
    const paidAmt = getSalePaidAmount(s);
    custMap[key].memoCount++;
    custMap[key].totalPurchased += s.grandTotal || 0;
    custMap[key].totalPaid += paidAmt;
    custMap[key].totalDue += s.due || 0;

    totalSales += s.grandTotal || 0;
    totalPaid += paidAmt;
    totalDue += s.due || 0;
  });

  const summaries = Object.values(custMap).sort((a, b) => b.totalPurchased - a.totalPurchased);
  const targetCust = isSingle
    ? summaries[0] || (() => {
        const matched = (normSelPhone ? customers.find(c => (c.phone || '').replace(/[\s\-\(\)]/g, '') === normSelPhone) : null)
          || customers.find(c => c.name.trim().toLowerCase() === selectedCustName.trim().toLowerCase());
        return {
          name: selectedCustName,
          phone: selectedCustPhone || matched?.phone || '--',
          address: resolveCustomerAddress(selectedCustName, matched?.address),
          memoCount: 0,
          totalPurchased: 0,
          totalPaid: 0,
          totalDue: 0
        };
      })()
    : null;

  const periodLabel = startDate || endDate ? formatPeriodHeader(startDate, endDate) : 'All Time Records';

  // Distinct customer entries for dropdown (include phone when multiple customers share a name)
  const allNamesPhoneSet: Record<string, Set<string>> = {};
  sales.forEach(s => {
    const nm = (s.customer || '').trim();
    const ph = (s.phone || '').trim().replace(/[\s\-\(\)]/g, '');
    if (!nm || !ph) return;
    const nl = nm.toLowerCase();
    if (!allNamesPhoneSet[nl]) allNamesPhoneSet[nl] = new Set();
    allNamesPhoneSet[nl].add(ph);
  });
  const custOptionMap = new Map<string, { value: string; label: string }>();
  sales.forEach(s => {
    const nm = (s.customer || '').trim();
    if (!nm) return;
    const ph = (s.phone || '').trim();
    const normP = ph.replace(/[\s\-\(\)]/g, '');
    const nl = nm.toLowerCase();
    const multi = (allNamesPhoneSet[nl]?.size || 0) > 1;
    const val = multi && ph ? `${nm}::${ph}` : nm;
    const mapKey = multi && normP ? `${nl}::${normP}` : nl;
    if (!custOptionMap.has(mapKey)) {
      custOptionMap.set(mapKey, { value: val, label: multi && ph ? `${nm} (${ph})` : nm });
    }
  });
  const allCustomerOptions = Array.from(custOptionMap.values()).sort((a, b) => a.label.localeCompare(b.label));

  return (
    <div className="print-modal-backdrop fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 print:p-0 print:m-0 print:bg-white print:static print:block">
      <div className="print-modal-dialog bg-white text-slate-800 w-full max-w-4xl max-h-[92vh] rounded-3xl shadow-2xl overflow-hidden flex flex-col my-auto border border-slate-200 print:w-full print:max-w-none print:max-h-none print:shadow-none print:border-none print:m-0 print:rounded-none print:static">
        {/* Top Control Bar */}
        <div className="no-print bg-slate-50 px-6 py-3.5 border-b border-slate-200 flex justify-between items-center flex-wrap gap-2 flex-shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-xs font-black text-slate-700 uppercase flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-cyan-600" />
              <span>Customer Sales Statement Preview</span>
            </span>

            <select
              value={selectedCust}
              onChange={e => {
                const val = e.target.value;
                setSelectedCust(val);
                if (val) setViewMode('detailed');
              }}
              className="bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
            >
              <option value="">All Customers ({allCustomerOptions.length})</option>
              {isSingle && !allCustomerOptions.some(o => o.value === selectedCust) && (
                <option value={selectedCust}>
                  {selectedCustName}{selectedCustPhone ? ` (${selectedCustPhone})` : ''}
                </option>
              )}
              {allCustomerOptions.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            {!isSingle && (
              <div className="bg-slate-200 p-0.5 rounded-xl flex items-center text-xs font-bold shadow-inner">
                <button
                  type="button"
                  onClick={() => setViewMode('summary')}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1 ${
                    viewMode === 'summary' ? 'bg-white text-cyan-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" /> Customer Summary
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('detailed')}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1 ${
                    viewMode === 'detailed' ? 'bg-white text-cyan-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" /> Detailed Memos
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Printer className="w-4 h-4 text-amber-200" />
              <span>Print / PDF</span>
            </button>
            <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Statement Area */}
        <div className="print-page-container text-slate-900 bg-white overflow-y-auto flex-grow p-6 sm:p-8 flex flex-col justify-between min-h-[270mm] print:min-h-[270mm] print:p-0 print:shadow-none print:border-none">
          <div className="print-content-body space-y-4 flex-grow">
            {/* Header */}
            <div className="flex justify-between items-start border-b-2 border-slate-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 flex items-center justify-center flex-shrink-0 bg-transparent">
                  <img 
                    src="/logo.png" 
                    alt="Abu Said Computer" 
                    className="w-full h-full object-contain filter-none"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = "https://lh3.googleusercontent.com/d/1OXthEw7eAn6SkWLFzlW9G8MItn3ARvFM";
                    }}
                  />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-none">
                    <span className="text-[#0062cc]">Abu Said</span> Computer
                  </h2>
                  <p className="text-xs font-bold text-slate-700 tracking-wide mt-1">
                    {isSingle ? 'Customer Sales & Due Statement' : 'Customer Sales Record & Purchase History'}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Office: Bhai Bhai Super Market, 2nd Floor, Paduar Bazar, Cumilla • Mobile: 01904142370
                  </p>
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <h3 className="text-xl font-black text-cyan-900 uppercase">
                  {isSingle ? 'CUSTOMER STATEMENT' : 'SALES STATEMENT'}
                </h3>
                <p className="text-xs text-slate-600 font-semibold mt-1 text-right">
                  <span className="font-bold text-slate-900">{periodLabel}</span> : Period
                </p>
              </div>
            </div>

            {/* Customer Information Card (Single) or Summary Strip (All) */}
            {isSingle && targetCust ? (
              <div className="grid grid-cols-12 gap-4 bg-slate-50 border-2 border-slate-300 p-4 rounded-2xl text-xs items-center shadow-sm">
                <div className="col-span-7 space-y-1">
                  <span className="text-[10px] font-black text-cyan-800 uppercase tracking-wider block">
                    CUSTOMER INFORMATION
                  </span>
                  <div className="text-xl font-black text-slate-900 tracking-tight">
                    {targetCust.name}
                  </div>
                  <div className="text-xs text-slate-700 flex flex-col gap-0.5 pt-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-500">Mobile:</span>
                      <span className="font-bold text-slate-900 font-tabular">{targetCust.phone}</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <span className="font-bold text-slate-500">Address:</span>
                      <span className="font-semibold text-slate-800">{targetCust.address}</span>
                    </div>
                  </div>
                </div>

                <div className="col-span-5 bg-white p-3 rounded-xl border border-slate-200 text-right space-y-1 shadow-sm">
                  <div className="text-xs font-semibold text-slate-600 flex justify-between">
                    <span>Total Memos:</span>
                    <span className="font-bold text-blue-900 font-tabular">{targetCust.memoCount} Memos</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-600 flex justify-between">
                    <span>Total Purchased:</span>
                    <span className="font-black text-slate-900 font-tabular">{formatCurrency(targetCust.totalPurchased)}</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-600 flex justify-between">
                    <span>Total Paid:</span>
                    <span className="font-black text-emerald-700 font-tabular">{formatCurrency(targetCust.totalPaid)}</span>
                  </div>
                  <div className="text-sm font-black text-rose-700 pt-1.5 border-t border-slate-200 flex justify-between items-center">
                    <span>Current Due:</span>
                    <span className="text-lg font-black text-rose-800 underline font-tabular">
                      {formatCurrency(targetCust.totalDue)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 p-3 rounded-2xl border border-slate-200 text-center">
                <div className="border-r border-slate-200 pr-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Customers</span>
                  <span className="text-sm font-black text-slate-900">{summaries.length}</span>
                </div>
                <div className="border-r border-slate-200 pr-1">
                  <span className="text-[10px] font-bold text-blue-700 uppercase block">Total Memos</span>
                  <span className="text-sm font-black text-blue-700 font-tabular">{filteredSales.length} Memos</span>
                </div>
                <div className="border-r border-slate-200 pr-1">
                  <span className="text-[10px] font-bold text-emerald-700 uppercase block">Total Sales</span>
                  <span className="text-sm font-black text-emerald-700 font-tabular">{formatCurrency(totalSales)}</span>
                </div>
                <div className="bg-amber-50 py-1 rounded-xl border border-amber-200">
                  <span className="text-[10px] font-bold text-amber-900 uppercase block">Paid / Due</span>
                  <span className="text-xs font-black text-slate-900 font-tabular">
                    {formatCurrency(totalPaid)} / <span className="text-rose-700">{formatCurrency(totalDue)}</span>
                  </span>
                </div>
              </div>
            )}

            {!isSingle && viewMode === 'summary' ? (
              <table className="w-full text-left text-xs border border-slate-200 border-collapse">
                <thead className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                  <tr>
                    <th className="py-2.5 px-2 text-center w-10 border-r border-slate-200">SL</th>
                    <th className="py-2.5 px-3 border-r border-slate-200">Customer Name & Contact</th>
                    <th className="py-2.5 px-3 border-r border-slate-200">Address</th>
                    <th className="py-2.5 px-2 text-center border-r border-slate-200 w-24">Memos</th>
                    <th className="py-2.5 px-3 text-right border-r border-slate-200 w-28">Purchased</th>
                    <th className="py-2.5 px-2.5 text-right border-r border-slate-200 w-24">Paid</th>
                    <th className="py-2.5 px-2.5 text-right w-24 text-rose-700">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {summaries.map((c, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-1.5 px-2 text-center border-r border-slate-200 font-bold text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-1.5 px-3 border-r border-slate-200">
                        <div className="font-bold text-slate-900">{c.name}</div>
                        <div className="text-[10px] text-slate-500">Mobile: {c.phone}</div>
                      </td>
                      <td className="py-1.5 px-3 border-r border-slate-200 text-slate-600">{c.address}</td>
                      <td className="py-1.5 px-2 text-center border-r border-slate-200 font-black text-blue-900 font-tabular">
                        {c.memoCount}
                      </td>
                      <td className="py-1.5 px-3 text-right border-r border-slate-200 font-black text-emerald-900 font-tabular">
                        {formatCurrency(c.totalPurchased)}
                      </td>
                      <td className="py-1.5 px-2.5 text-right border-r border-slate-200 font-medium text-slate-800 font-tabular">
                        {formatCurrency(c.totalPaid)}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-black text-rose-700 font-tabular">
                        {c.totalDue > 0 ? formatCurrency(c.totalDue) : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-black text-slate-900 text-xs">
                  <tr>
                    <td colSpan={3} className="py-2.5 px-3 text-right font-black">Grand Total:</td>
                    <td className="py-2.5 px-2 text-center text-blue-900 border-r border-slate-200 font-tabular">
                      {filteredSales.length} Memos
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-900 font-black font-tabular">
                      {formatCurrency(totalSales)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right text-slate-800 font-bold border-r border-slate-200 font-tabular">
                      {formatCurrency(totalPaid)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right text-rose-800 font-black font-tabular">
                      {formatCurrency(totalDue)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            ) : (
              <table className="w-full text-left text-xs border border-slate-200 border-collapse">
                <thead className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                  <tr>
                    <th className="py-2 px-2 text-center w-10 border-r border-slate-200">SL</th>
                    <th className="py-2 px-2.5 border-r border-slate-200 text-center w-24">Memo No</th>
                    <th className="py-2 px-3 border-r border-slate-200 w-24">Date</th>
                    {!isSingle && <th className="py-2 px-3 border-r border-slate-200">Customer Info</th>}
                    <th className="py-2 px-3 border-r border-slate-200">Service / Items</th>
                    <th className="py-2 px-3 text-right border-r border-slate-200 w-24">Grand Total</th>
                    <th className="py-2 px-2.5 text-right border-r border-slate-200 w-20">Paid</th>
                    <th className="py-2 px-2.5 text-right w-20 text-rose-700">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredSales.length === 0 ? (
                    <tr>
                      <td colSpan={isSingle ? 7 : 8} className="py-8 text-center text-slate-500 font-medium">
                        No memos found for this customer.
                      </td>
                    </tr>
                  ) : (
                    filteredSales.map((s, idx) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-2.5 print:py-2 print:px-2 text-center border-r border-slate-200 font-bold text-slate-500 font-tabular">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 print:py-2 print:px-2.5 border-r border-slate-200 text-center font-black text-slate-900">
                          #{s.invoiceNo}
                        </td>
                        <td className="py-2.5 px-3.5 print:py-2 print:px-3 border-r border-slate-200 font-semibold text-slate-800 whitespace-nowrap">
                          {formatDateDisplay(s.rawDate || s.date)}
                        </td>
                        {!isSingle && (
                          <td className="py-2.5 px-3.5 print:py-2 print:px-3 border-r border-slate-200">
                            <div className="font-bold text-slate-900">{s.customer}</div>
                            <div className="text-[10px] text-slate-500">{s.phone}</div>
                          </td>
                        )}
                        <td className="py-2.5 px-3.5 print:py-2 print:px-3 border-r border-slate-200 text-slate-700">{s.desc || s.category}</td>
                        <td className="py-2.5 px-3.5 print:py-2 print:px-3 text-right border-r border-slate-200 font-black text-emerald-900 font-tabular">
                          {formatCurrency(s.grandTotal)}
                        </td>
                        <td className="py-2.5 px-3 print:py-2 print:px-2.5 text-right border-r border-slate-200 font-medium text-slate-800 font-tabular">
                          {formatCurrency(getSalePaidAmount(s))}
                        </td>
                        <td className="py-2.5 px-3 print:py-2 print:px-2.5 text-right font-black text-rose-700 font-tabular">
                          {s.due > 0 ? formatCurrency(s.due) : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-black text-slate-900 text-xs">
                  <tr>
                    <td colSpan={isSingle ? 4 : 5} className="py-2.5 px-3 text-right font-black">Grand Total:</td>
                    <td className="py-2.5 px-3 text-right text-emerald-900 font-black text-sm font-tabular">
                      {formatCurrency(totalSales)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right text-slate-800 font-bold border-r border-slate-200 font-tabular">
                      {formatCurrency(totalPaid)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right text-rose-800 font-black font-tabular">
                      {formatCurrency(totalDue)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>

          {/* Unified Report Footer matching exact user sample as direct child of print container */}
          <ReportFooter
            reportTitle="Customer Purchase Statement"
            printTimestamp={nowFormatted}
            currentUser={currentUser}
            hideShopInfo={true}
            leftSignatureLabel="PREPARED BY"
            rightSignatureLabel="AUTHORIZED SIGNATURE"
          />
        </div>
      </div>
    </div>
  );
};
