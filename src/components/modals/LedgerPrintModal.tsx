import React from 'react';
import { X, Printer, BookMarked } from 'lucide-react';
import { CustomerDueSummary, DueRecord } from '../../types';
import {
  formatCurrency,
  formatDateDisplay,
  formatInvoicePrintTimestamp,
  formatPeriodHeader,
  cleanDueDescription,
  recalculateDueSummaries,
  normalizeIsoDateStr
} from '../../utils/helpers';
import { ReportFooter } from '../ReportFooter';

interface LedgerPrintModalProps {
  records: DueRecord[];
  customerSummaries: CustomerDueSummary[];
  filterCustomer?: string;
  startDate?: string;
  endDate?: string;
  month?: string;
  currentUser: string;
  onClose: () => void;
}

export const LedgerPrintModal: React.FC<LedgerPrintModalProps> = ({
  records,
  customerSummaries,
  filterCustomer = 'ALL',
  startDate = '',
  endDate = '',
  month = '',
  currentUser,
  onClose
}) => {
  const selectedCustRaw = filterCustomer || 'ALL';
  const nowFormatted = formatInvoicePrintTimestamp();

  const handlePrint = () => {
    window.print();
  };

  // Determine single customer vs all (supports both "Name" and "Name::Phone")
  const isSingle = Boolean(selectedCustRaw && selectedCustRaw !== 'ALL');
  const [selectedCustName, selectedCustPhone = ''] = isSingle ? selectedCustRaw.split('::') : ['', ''];
  const normSelectedPhone = selectedCustPhone.replace(/[\s\-\(\)]/g, '');

  const matchesSelectedCustomer = (name?: string, phone?: string) => {
    if (!isSingle) return true;
    if ((name || '').trim().toLowerCase() !== selectedCustName.trim().toLowerCase()) return false;
    if (normSelectedPhone) {
      const pNorm = (phone || '').replace(/[\s\-\(\)]/g, '');
      if (pNorm && pNorm !== normSelectedPhone) return false;
    }
    return true;
  };

  // Find customer details from summaries or records
  const targetCust = isSingle
    ? (() => {
        const fromSummary = customerSummaries.find(c => matchesSelectedCustomer(c.name, c.phone));
        const fromRecord = records.find(r => matchesSelectedCustomer(r.customer, r.phone));
        return {
          name: fromSummary?.name || fromRecord?.customer || selectedCustName,
          phone: fromSummary?.phone || fromRecord?.phone || '--',
          address: fromSummary?.address || fromRecord?.address || '--',
        };
      })()
    : null;

  const filteredRecords = records.filter(r => {
    if (isSingle && !matchesSelectedCustomer(r.customer, r.phone)) return false;
    const dt = normalizeIsoDateStr(r.date);
    if (month && (!dt || !dt.startsWith(month))) return false;
    if (startDate && (!dt || dt < startDate)) return false;
    if (endDate && (!dt || dt > endDate)) return false;
    return true;
  });

  // For single-customer detailed ledger totals
  let totalBilled = 0;
  let totalPaid = 0;
  filteredRecords.forEach(r => {
    totalBilled += r.due || 0;
    totalPaid += r.paid || 0;
  });
  const netDue = totalBilled - totalPaid;

  // For All Customers consolidated view: one row per active due customer showing only their total outstanding due
  const hasDateFilter = Boolean(startDate || endDate || month);
  const consolidatedCustomers: CustomerDueSummary[] = !isSingle
    ? (hasDateFilter ? recalculateDueSummaries(filteredRecords).customerSummaries : customerSummaries)
    : [];
  const consolidatedTotalDue = consolidatedCustomers.reduce((sum, c) => sum + (c.netBalance || 0), 0);

  const periodLabel = formatPeriodHeader(startDate, endDate, month);

  return (
    <div className="print-modal-backdrop fixed inset-0 z-[60] overflow-y-auto bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 print:p-0 print:m-0 print:bg-white print:static print:block">
      <div className="print-modal-dialog bg-white text-slate-800 w-full max-w-4xl max-h-[92vh] rounded-3xl shadow-2xl overflow-hidden flex flex-col my-auto border border-slate-200 print:w-full print:max-w-none print:max-h-none print:shadow-none print:border-none print:m-0 print:rounded-none print:static">
        {/* Top Control Bar */}
        <div className="no-print bg-slate-50 px-6 py-3.5 border-b border-slate-200 flex justify-between items-center flex-wrap gap-2 flex-shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black text-slate-700 uppercase flex items-center gap-1.5">
              <BookMarked className="w-4 h-4 text-amber-600" />
              <span>Customer Due Statement Preview</span>
            </span>
            {isSingle && (
              <span className="px-2 py-0.5 rounded-lg text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                {targetCust?.name || selectedCustName}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Printer className="w-4 h-4 text-amber-200" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Statement Area */}
        <div className="print-page-container text-slate-900 bg-white overflow-y-auto flex-grow p-6 sm:p-8 flex flex-col justify-between min-h-[270mm] print:min-h-[270mm] print:p-0 print:shadow-none print:border-none">
          <div className="print-content-body space-y-4 flex-grow">
            {/* Header */}
            <div className="flex justify-between items-start border-b border-slate-300 pb-2">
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
                    {isSingle ? 'Customer Due Ledger Statement' : 'Consolidated Customer Due Summary'}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Office: Bhai Bhai Super Market, 2nd Floor, Paduar Bazar, Cumilla • Mobile: 01904142370
                  </p>
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <h3 className="text-xl font-black text-amber-900 uppercase">
                  {isSingle ? 'CUSTOMER DUE STATEMENT' : 'DUE SUMMARY'}
                </h3>
                <p className="text-xs text-slate-600 font-semibold mt-1 text-right">
                  <span className="font-bold text-slate-900">{periodLabel}</span> : Period
                </p>
              </div>
            </div>

            {/* Customer / Consolidated Summary Card */}
            {isSingle && targetCust ? (
              <div className="grid grid-cols-12 gap-4 bg-slate-50 border-2 border-slate-300 p-4 rounded-2xl text-xs items-center shadow-sm">
                <div className="col-span-7 space-y-1">
                  <span className="text-[10px] font-black text-amber-800 uppercase tracking-wider block">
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
                    <span>Total Due Billed (Dr):</span>
                    <span className="font-black text-slate-900 font-tabular">{formatCurrency(totalBilled)}</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-600 flex justify-between">
                    <span>Total Paid (Cr):</span>
                    <span className="font-black text-emerald-700 font-tabular">{formatCurrency(totalPaid)}</span>
                  </div>
                  <div className="text-sm font-black text-rose-700 pt-1.5 border-t border-slate-200 flex justify-between items-center">
                    <span>Net Outstanding:</span>
                    <span className="text-lg font-black text-rose-800 font-tabular underline">
                      {formatCurrency(netDue)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-12 gap-4 bg-slate-50 border border-slate-200 p-4 rounded-2xl text-xs items-center">
                <div className="col-span-7 space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    CONSOLIDATED DUE SUMMARY
                  </span>
                  <div className="text-base font-black text-slate-900">
                    All Active Due Customers
                  </div>
                  <div className="text-slate-600 font-medium">
                    Total Due Accounts: <span className="font-bold text-blue-900">{consolidatedCustomers.length} Customers</span>
                  </div>
                </div>

                <div className="col-span-5 text-right space-y-1">
                  <div className="text-base font-black text-rose-700 flex justify-between items-center">
                    <span>Total Net Due:</span>
                    <span className="text-xl font-black text-rose-800 underline font-tabular">
                      {formatCurrency(consolidatedTotalDue)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Table: Single Customer = Detailed Transactions | All Customers = One Row Per Customer with Total Due Only */}
            {isSingle ? (
              <table className="w-full text-left text-xs border border-slate-200 border-collapse">
                <thead className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                  <tr>
                    <th className="py-2 px-2 text-center w-10 border-r border-slate-200">SL</th>
                    <th className="py-2 px-3 border-r border-slate-200 w-28">Date</th>
                    <th className="py-2 px-1.5 border-r border-slate-200 text-center w-20">Particulars</th>
                    <th className="py-2 px-3 border-r border-slate-200">Description</th>
                    <th className="py-2 px-3 text-right border-r border-slate-200 w-24">Due (Dr)</th>
                    <th className="py-2 px-3 text-right border-r border-slate-200 w-24">Paid (Cr)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500 font-medium">
                        No transactions found for this customer and period.
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 print:py-2 print:px-2.5 text-center border-r border-slate-200 font-bold text-slate-500 font-tabular">
                          {i + 1}
                        </td>
                        <td className="py-2.5 px-3.5 print:py-2 print:px-3 border-r border-slate-200 font-semibold text-slate-800 whitespace-nowrap">
                          {formatDateDisplay(r.date)}
                        </td>
                        <td className="py-2.5 px-1.5 print:py-2 print:px-1 w-20 border-r border-slate-200 font-bold text-amber-800 text-center whitespace-nowrap">
                          {r.id.startsWith('INV-') ? `#${r.id.replace('INV-', '')}` : r.type}
                        </td>
                        <td className="py-2.5 px-3.5 print:py-2 print:px-3 border-r border-slate-200 text-slate-700 text-xs">
                          {cleanDueDescription(r.desc, r.type || '--')}
                        </td>
                        <td className="py-2.5 px-3.5 print:py-2 print:px-3 text-right border-r border-slate-200 text-rose-700 font-bold font-tabular">
                          {r.due > 0 ? formatCurrency(r.due) : '-'}
                        </td>
                        <td className="py-2.5 px-3.5 print:py-2 print:px-3 text-right text-emerald-700 font-bold font-tabular">
                          {r.paid > 0 ? formatCurrency(r.paid) : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-black text-slate-900 text-xs">
                  <tr>
                    <td colSpan={4} className="py-2.5 px-3 text-right font-black">
                      Total:
                    </td>
                    <td className="py-2.5 px-3 text-right text-rose-700 border-r border-slate-200 font-tabular">
                      {formatCurrency(totalBilled)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-700 font-tabular">
                      {formatCurrency(totalPaid)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            ) : (
              <table className="w-full text-left text-xs border border-slate-200 border-collapse">
                <thead className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                  <tr>
                    <th className="py-2.5 px-2 text-center w-12 border-r border-slate-200">SL</th>
                    <th className="py-2.5 px-3.5 border-r border-slate-200">Customer Name</th>
                    <th className="py-2.5 px-3.5 border-r border-slate-200 w-36">Mobile Number</th>
                    <th className="py-2.5 px-3.5 border-r border-slate-200">Address</th>
                    <th className="py-2.5 px-3.5 text-right w-32">Total Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {consolidatedCustomers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500 font-medium">
                        No active due customers found for this period.
                      </td>
                    </tr>
                  ) : (
                    consolidatedCustomers.map((c, i) => (
                      <tr key={`${c.name}::${c.phone || i}`} className="hover:bg-slate-50">
                        <td className="py-2.5 px-2.5 print:py-2 text-center border-r border-slate-200 font-bold text-slate-500 font-tabular">
                          {i + 1}
                        </td>
                        <td className="py-2.5 px-3.5 print:py-2 border-r border-slate-200 font-bold text-slate-900">
                          {c.name}
                        </td>
                        <td className="py-2.5 px-3.5 print:py-2 border-r border-slate-200 font-semibold text-slate-700 font-tabular whitespace-nowrap">
                          {c.phone || '--'}
                        </td>
                        <td className="py-2.5 px-3.5 print:py-2 border-r border-slate-200 text-slate-600">
                          {c.address && c.address.trim() ? c.address.trim() : '--'}
                        </td>
                        <td className="py-2.5 px-3.5 print:py-2 text-right font-black text-rose-700 font-tabular text-sm">
                          {formatCurrency(c.netBalance)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-black text-slate-900 text-xs">
                  <tr>
                    <td colSpan={4} className="py-2.5 px-3.5 text-right font-black uppercase">
                      Grand Total Due ({consolidatedCustomers.length} Customers):
                    </td>
                    <td className="py-2.5 px-3.5 text-right text-rose-800 font-black font-tabular text-base">
                      {formatCurrency(consolidatedTotalDue)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>

          {/* Unified Report Footer matching exact user sample as direct child of print container */}
          <ReportFooter
            reportTitle={isSingle ? 'Customer Due Ledger Statement' : 'Consolidated Customer Due Summary'}
            printTimestamp={nowFormatted}
            currentUser={currentUser}
            hideShopInfo={false}
            leftSignatureLabel={isSingle ? 'CUSTOMER SIGNATURE' : 'PREPARED BY'}
            rightSignatureLabel="AUTHORIZED SIGNATURE"
          />
        </div>
      </div>
    </div>
  );
};
