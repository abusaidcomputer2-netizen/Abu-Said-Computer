import React, { useMemo } from 'react';
import { X, Printer, Building2 } from 'lucide-react';
import { DueRecord, SaleRecord } from '../../types';
import { formatCurrency, formatRate, formatDateDisplay, formatInvoicePrintTimestamp, generateBarcodeSvg, getSalePaidAmount, normalizeIsoDateStr } from '../../utils/helpers';
import { ReportFooter } from '../ReportFooter';

interface InvoiceModalProps {
  sale: SaleRecord | null;
  dueRecords?: DueRecord[];
  currentUser?: string;
  onClose: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({ sale, dueRecords = [], currentUser, onClose }) => {
  const { previousDue, totalDueWithPrev } = useMemo(() => {
    if (!sale || !(sale.due > 0) || !sale.customer || sale.customer.trim().toLowerCase() === 'cash customer') {
      return { previousDue: 0, totalDueWithPrev: sale?.due || 0 };
    }

    const custLower = sale.customer.trim().toLowerCase();
    const salePhoneNorm = (sale.phone || '').replace(/[\s\-\(\)]/g, '');
    const saleDate = normalizeIsoDateStr(sale.rawDate || sale.date);
    const invId = `INV-${sale.invoiceNo}`;

    const belongsToCustomer = (d: DueRecord) => {
      if ((d.customer || '').trim().toLowerCase() !== custLower) return false;
      if (salePhoneNorm) {
        const dPhoneNorm = (d.phone || '').replace(/[\s\-\(\)]/g, '');
        if (dPhoneNorm && dPhoneNorm !== salePhoneNorm) return false;
      }
      return true;
    };

    const isThisMemoRecord = (d: DueRecord) =>
      (d.id || '').trim().toUpperCase() === invId.toUpperCase() ||
      new RegExp(`Memo\\s*#${sale.invoiceNo}\\b`, 'i').test(d.desc || '');

    const custEntries = dueRecords.filter(belongsToCustomer);
    const thisRec = custEntries.find(isThisMemoRecord);

    let prevNet = 0;
    custEntries.forEach(d => {
      if (isThisMemoRecord(d)) return;
      const dDate = normalizeIsoDateStr(d.date);
      if (saleDate && dDate) {
        if (dDate > saleDate) return;
        if (dDate === saleDate) {
          const dInvMatch = /^INV-(\d+)$/i.exec((d.id || '').trim());
          if (dInvMatch && Number(dInvMatch[1]) > Number(sale.invoiceNo)) return;
          if (thisRec && (d.rowId || 0) > 0 && (thisRec.rowId || 0) > 0 && (d.rowId || 0) > (thisRec.rowId || 0)) return;
        }
      }
      prevNet += (Number(d.due) || 0) - (Number(d.paid) || 0);
    });

    const cleanPrev = Math.max(0, Math.round(prevNet));
    return {
      previousDue: cleanPrev,
      totalDueWithPrev: cleanPrev + (Number(sale.due) || 0)
    };
  }, [sale, dueRecords]);

  if (!sale) return null;

  const barcodeHtml = generateBarcodeSvg(`AS-${sale.invoiceNo}`);
  const printTimestamp = formatInvoicePrintTimestamp();

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="print-modal-backdrop fixed inset-0 z-[60] overflow-y-auto bg-black/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 print:p-0 print:m-0 print:bg-white print:static print:block">
      <div className="print-modal-dialog bg-white text-slate-800 w-full max-w-3xl rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden my-2 sm:my-4 border border-slate-200 print:w-full print:max-w-none print:shadow-none print:border-none print:m-0 print:rounded-none print:static">
        {/* Modal Top Bar (Hidden during printing) */}
        <div className="no-print bg-slate-50 px-4 sm:px-6 py-3 border-b border-slate-200 flex justify-between items-center">
          <span className="text-xs sm:text-sm font-black text-slate-800 uppercase flex items-center gap-2">
            <Building2 className="w-4 h-4 text-blue-600" />
            <span>Sales Invoice Preview</span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <Printer className="w-4 h-4 text-amber-300" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Cash Memo Sheet */}
        <div className="print-page-container invoice-print-container p-6 sm:p-8 text-slate-900 bg-white print:p-0 print:shadow-none print:border-none min-h-[750px] flex flex-col justify-between">
          <div className="space-y-4">
            {/* Header Lockup - Colors matched to sample image */}
            <div className="flex justify-between items-start border-b-2 border-slate-900 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center flex-shrink-0 bg-transparent">
                  <img 
                    src="/logo.png" 
                    alt="AS Computer" 
                    className="w-full h-full object-contain filter-none"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = "https://lh3.googleusercontent.com/d/1OXthEw7eAn6SkWLFzlW9G8MItn3ARvFM";
                    }}
                  />
                </div>
                <div>
                  <h2 className="text-2xl sm:text-3xl font-black tracking-tight leading-none">
                    <span className="text-[#f59e0b]">AS</span> <span className="text-[#0f172a]">Computer</span>
                  </h2>
                  <p className="text-xs sm:text-sm font-bold text-slate-700 tracking-wide mt-1">
                    Online Service & IT Point
                  </p>
                  <p className="text-[11px] sm:text-xs text-slate-600 font-medium">
                    Paduar Bazar, Cumilla • Mobile: 01904142370
                  </p>
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <h3 className="text-2xl sm:text-3xl font-black text-[#047857] leading-tight tracking-wide">
                  INVOICE
                </h3>
                <p className="text-xs sm:text-sm font-bold mt-1 text-right text-slate-900">
                  <span className="font-black text-slate-900">{formatDateDisplay(sale.rawDate || sale.date)}</span>
                  <span className="text-slate-600 font-semibold"> : Date</span>
                </p>
              </div>
            </div>

            {/* Customer & Invoice Meta Box */}
            <div className="grid grid-cols-12 gap-3 bg-slate-50/60 border border-slate-300 p-3.5 sm:p-4 rounded-xl text-xs sm:text-sm items-center">
              <div className="col-span-7 space-y-1">
                <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider block">
                  CUSTOMER INFO:
                </span>
                <div className="text-base sm:text-lg font-black text-slate-900 leading-tight">
                  {sale.customer || 'Cash Customer'}
                </div>
                <div className="text-slate-700 font-medium text-xs sm:text-sm flex items-center gap-1.5">
                  <span className="font-semibold text-slate-600">Mobile:</span>
                  <span className="font-bold text-slate-900 font-tabular text-sm">
                    {sale.phone && sale.phone.trim() ? sale.phone.trim() : '-'}
                  </span>
                </div>
                <div className="text-slate-700 font-medium text-xs sm:text-sm">
                  <span className="font-semibold text-slate-600">Address:</span>{' '}
                  {sale.address && sale.address.trim() ? sale.address.trim() : '-'}
                </div>
              </div>

              <div className="col-span-5 flex flex-col items-end text-right space-y-1">
                <p className="text-xs sm:text-sm font-semibold leading-tight text-right">
                  <span className="text-[#dc2626] font-black text-sm sm:text-base font-tabular">AS-{sale.invoiceNo}</span>
                  <span className="text-slate-700 font-semibold"> : Invoice No</span>
                </p>
                <p className="text-xs sm:text-sm font-semibold leading-tight text-right">
                  <span className="text-[#2563eb] font-black">{sale.user}</span>
                  <span className="text-slate-700 font-semibold"> : Seller</span>
                </p>
                <div
                  className="pt-1 flex items-center justify-end"
                  dangerouslySetInnerHTML={{ __html: barcodeHtml }}
                />
              </div>
            </div>

            {/* Memo Items Table */}
            <div className="border border-slate-300 rounded-xl overflow-hidden shadow-xs">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-900 font-black border-b border-slate-300 text-xs sm:text-sm uppercase tracking-wider">
                    <th className="py-2.5 px-3 text-center w-14 border-r border-slate-300">SL</th>
                    <th className="py-2.5 px-4 border-r border-slate-300">Item Description / Service</th>
                    <th className="py-2.5 px-3 text-right w-24 sm:w-28 border-r border-slate-300">Rate</th>
                    <th className="py-2.5 px-3 text-center w-16 sm:w-20 border-r border-slate-300">Qty</th>
                    <th className="py-2.5 px-2.5 sm:px-4 text-right whitespace-nowrap text-[11px] sm:text-xs">Total Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-900 font-semibold">
                  {sale.items.map((it, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-3 text-center border-r border-slate-200 font-bold text-slate-600 text-xs sm:text-sm">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-4 border-r border-slate-200 font-bold text-slate-900 text-sm">
                        {it.name}
                      </td>
                      <td className="py-2.5 px-3 text-right border-r border-slate-200 font-bold font-tabular text-slate-800 text-sm">
                        {formatRate(it.price)}
                      </td>
                      <td className="py-2.5 px-3 text-center border-r border-slate-200 font-black font-tabular text-slate-900 text-sm">
                        {it.qty}
                      </td>
                      <td className="py-2.5 px-4 text-right font-black font-tabular text-slate-950 text-sm">
                        {formatCurrency(it.total || (Number(it.price) || 0) * (Number(it.qty) || 0))}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-slate-300 font-bold text-xs sm:text-sm">
                  <tr className="border-b border-slate-200 bg-slate-50/60">
                    <td colSpan={4} className="py-2 px-4 text-right text-slate-700 font-bold sm:text-sm">
                      Subtotal:
                    </td>
                    <td className="py-2 px-4 text-right font-black text-slate-950 font-tabular text-sm sm:text-base">
                      {formatCurrency(sale.subtotal)}
                    </td>
                  </tr>
                  {sale.discount > 0 && (
                    <tr className="border-b border-slate-200 text-red-600 bg-red-50/40">
                      <td colSpan={4} className="py-2 px-4 text-right font-bold sm:text-sm">
                        Discount:
                      </td>
                      <td className="py-2 px-4 text-right font-black font-tabular text-sm sm:text-base">
                        -{formatCurrency(sale.discount)}
                      </td>
                    </tr>
                  )}
                  <tr className="bg-[#ecfdf5] text-[#065f46] border-y-2 border-emerald-500">
                    <td colSpan={4} className="py-2.5 px-4 text-right font-black text-sm sm:text-base uppercase tracking-wide">
                      Grand Total:
                    </td>
                    <td className="py-2.5 px-4 text-right font-black text-base sm:text-lg text-[#065f46] font-tabular">
                      {formatCurrency(sale.grandTotal)}
                    </td>
                  </tr>
                  {sale.due > 0 && (
                    <>
                      <tr className="border-b border-slate-200 text-emerald-900 bg-emerald-50/40">
                        <td colSpan={4} className="py-2 px-4 text-right font-bold sm:text-sm">
                          Paid Amount:
                        </td>
                        <td className="py-2 px-4 text-right font-black text-emerald-900 font-tabular text-sm sm:text-base">
                          {formatCurrency(getSalePaidAmount(sale))}
                        </td>
                      </tr>
                      <tr className="bg-rose-50 text-rose-950 border-b border-rose-200">
                        <td colSpan={4} className="py-2 px-4 text-right font-black text-sm sm:text-base">
                          {previousDue > 0 ? 'Current Memo Due:' : 'Due Amount:'}
                        </td>
                        <td className="py-2 px-4 text-right font-black text-base sm:text-lg text-rose-700 font-tabular">
                          {formatCurrency(sale.due)}
                        </td>
                      </tr>
                      {previousDue > 0 && (
                        <>
                          <tr className="bg-amber-50/70 text-amber-950 border-b border-amber-200">
                            <td colSpan={4} className="py-2 px-4 text-right font-bold sm:text-sm">
                              Previous Due:
                            </td>
                            <td className="py-2 px-4 text-right font-black text-amber-800 font-tabular text-sm sm:text-base">
                              {formatCurrency(previousDue)}
                            </td>
                          </tr>
                          <tr className="bg-rose-100/90 text-rose-950 border-y-2 border-rose-500">
                            <td colSpan={4} className="py-2.5 px-4 text-right font-black text-sm sm:text-base uppercase tracking-wide">
                              Total Due (Prev + Current):
                            </td>
                            <td className="py-2.5 px-4 text-right font-black text-base sm:text-lg text-rose-800 font-tabular">
                              {formatCurrency(totalDueWithPrev)}
                            </td>
                          </tr>
                        </>
                      )}
                    </>
                  )}
                </tfoot>
              </table>
            </div>

          </div>

          {/* Exact Sample Matched Footer at bottom of page with PAID/DUE stamp aligned beside shop name & address */}
          <ReportFooter
            reportTitle="Sales Invoice"
            printTimestamp={printTimestamp}
            currentUser={currentUser || sale.user}
            hideShopInfo={false}
            showCustomerSignature={true}
            showAuthorizedSignature={true}
            rightBadge={
              sale.due > 0 ? (
                <div className="border-[3px] border-rose-700 rounded-xl p-[3px] bg-rose-50/85 inline-block">
                  <div className="border border-rose-600 rounded-lg px-6 py-1.5 text-center">
                    <span className="block text-xl font-black tracking-[0.22em] text-rose-700 leading-none">
                      DUE
                    </span>
                    <span className="block text-xs font-black text-rose-800 mt-1 font-tabular">
                      {previousDue > 0
                        ? `Total Due: ${formatCurrency(totalDueWithPrev)}`
                        : `Due Amount: ${formatCurrency(sale.due)}`}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="border-[3px] border-emerald-700 rounded-xl p-[3px] bg-emerald-50/85 inline-block">
                  <div className="border border-emerald-600 rounded-lg px-8 py-1.5 text-center">
                    <span className="block text-2xl font-black tracking-[0.22em] text-emerald-700 leading-none">
                      PAID
                    </span>
                  </div>
                </div>
              )
            }
          />
        </div>
      </div>
    </div>
  );
};
