import React, { useState } from 'react';
import { X, Receipt, Printer, Plus, Edit3, Trash2, Check } from 'lucide-react';
import { ExpenseRecord } from '../../types';
import { formatCurrency, formatDateDisplay, formatPeriodHeader, isDateTodayOrYesterday, isDateFuture, getLocalDateStr, normalizeIsoDateStr } from '../../utils/helpers';

interface ExpenseModalProps {
  expenses: ExpenseRecord[];
  currentUser: string;
  filterMonth?: string;
  onFilterMonthChange?: (month: string) => void;
  onClose: () => void;
  onOpenExpensePrint: () => void;
  onSubmitExpense: (data: any) => Promise<void>;
  onDeleteExpense: (id: number) => Promise<void>;
  showToast: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

export const EXPENSE_CATEGORIES_BN = [
  'দোকান ভাড়া',
  'বিদ্যুৎ বিল',
  'ইন্টারনেট বিল',
  'কর্মী বেতন ও ভাতা (Md Abu Said)',
  'কর্মী বেতন ও ভাতা (অল স্টাফ)',
  'কর্মী বেতন ও খাবার বিল',
  'কালি ও টোনার',
  'মেশিন মেরামত ও সার্ভিসিং',
  'চা ও আপ্যায়ন',
  'ফটোকপির ব্যবহার্য সামগ্রী',
  'যাতায়াত ও পরিবহন',
  'স্টেশনারি পণ্য ক্রয়',
  'অন্যান্য খরচ'
];

export const formatExpenseCategoryBn = (cat: string) => {
  if (!cat) return 'অন্যান্য খরচ';
  const c = cat.toLowerCase();
  if (c.includes('rent') || c.includes('ভাড়া') || c.includes('ভাড়া')) return 'দোকান ভাড়া';
  if (c.includes('electric') || c.includes('বিদ্যুৎ')) return 'বিদ্যুৎ বিল';
  if (c.includes('internet') || c.includes('ইন্টারনেট')) return 'ইন্টারনেট বিল';
  if (c.includes('said') || c.includes('আবু সাঈদ')) return 'কর্মী বেতন ও ভাতা (Md Abu Said)';
  if (c.includes('খাবার') || c.includes('food') || c.includes('meal')) return 'কর্মী বেতন ও খাবার বিল';
  if (c.includes('salary') || c.includes('staff') || c.includes('অল স্টাফ') || c.includes('কর্মী')) return 'কর্মী বেতন ও ভাতা (অল স্টাফ)';
  if (c.includes('ink') || c.includes('toner') || c.includes('কালি') || c.includes('টোনার')) return 'কালি ও টোনার';
  if (c.includes('repair') || c.includes('servicing') || c.includes('মেরামত')) return 'মেশিন মেরামত ও সার্ভিসিং';
  if (c.includes('tea') || c.includes('entertainment') || c.includes('আপ্যায়ন') || c.includes('চা')) return 'চা ও আপ্যায়ন';
  if (c.includes('stationery') || c.includes('purchase') || c.includes('স্টেশনারি') || c.includes('ক্রয়')) return 'স্টেশনারি পণ্য ক্রয়';
  if (c.includes('paper') || c.includes('photocopy') || c.includes('ফটোকপি')) return 'ফটোকপির ব্যবহার্য সামগ্রী';
  if (c.includes('transport') || c.includes('conveyance') || c.includes('যাতায়াত')) return 'যাতায়াত ও পরিবহন';
  if (c.includes('other') || c.includes('অন্যান্য')) return 'অন্যান্য খরচ';
  return cat;
};

// Aliases for compatibility
export const EXPENSE_CATEGORIES_EN = EXPENSE_CATEGORIES_BN;
export const formatExpenseCategoryEn = formatExpenseCategoryBn;
const DEFAULT_CATEGORIES = EXPENSE_CATEGORIES_BN;

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  expenses,
  currentUser,
  filterMonth: controlledFilterMonth,
  onFilterMonthChange,
  onClose,
  onOpenExpensePrint,
  onSubmitExpense,
  onDeleteExpense,
  showToast
}) => {
  const [internalFilterMonth, setInternalFilterMonth] = useState(() => getLocalDateStr().slice(0, 7));
  const filterMonth = controlledFilterMonth !== undefined ? controlledFilterMonth : internalFilterMonth;
  const setFilterMonth = (val: string) => {
    if (onFilterMonthChange) onFilterMonthChange(val);
    else setInternalFilterMonth(val);
  };

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingOrigAmount, setEditingOrigAmount] = useState<number | null>(null);
  const [editingOrigDate, setEditingOrigDate] = useState<string>('');

  const [category, setCategory] = useState(DEFAULT_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => getLocalDateStr());
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const filteredExpenses = expenses.filter(e => {
    const d = normalizeIsoDateStr(e.date);
    if (filterMonth && (!d || !d.startsWith(filterMonth))) return false;
    return true;
  });

  const totalExpense = filteredExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const periodLabel = formatPeriodHeader(undefined, undefined, filterMonth);

  const resetForm = () => {
    setEditingId(null);
    setEditingOrigAmount(null);
    setEditingOrigDate('');
    setCategory(DEFAULT_CATEGORIES[0]);
    setAmount('');
    setDate(getLocalDateStr());
    setDescription('');
  };

  const handleEdit = (exp: ExpenseRecord) => {
    setEditingId(exp.id);
    setEditingOrigAmount(exp.amount);
    const normDate = normalizeIsoDateStr(exp.date) || exp.date;
    setEditingOrigDate(normDate);
    setCategory(formatExpenseCategoryEn(exp.category));
    setAmount(String(exp.amount));
    setDate(normDate);
    setDescription(exp.desc || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt < 0 || (amt === 0 && editingOrigAmount !== 0)) {
      showToast('Please enter a valid amount!', 'warning');
      return;
    }

    const isOldExpEdit = Boolean(editingId && editingOrigDate && !isDateTodayOrYesterday(editingOrigDate));
    if (!isOldExpEdit && isDateFuture(date)) {
      showToast('ভবিষ্যতের তারিখে খরচ এন্ট্রি করা যাবে না! আজ অথবা পূর্বের তারিখ দিন।', 'warning');
      return;
    }
    if (isOldExpEdit) {
      const origAmt = Math.round((editingOrigAmount || 0) * 100) / 100;
      const newAmt = Math.round(amt * 100) / 100;
      if (Math.abs(newAmt - origAmt) > 0.01) {
        showToast(`পুরাতন খরচে টাকার পরিমাণ পরিবর্তন করা সম্পূর্ণ নিষিদ্ধ! মূল পরিমাণ ছিল ${formatCurrency(origAmt)}, কিন্তু বর্তমান পরিমাণ ${formatCurrency(newAmt)}। টাকা কম বা বেশি হলে সেভ হবে না।`, 'error');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      await onSubmitExpense({
        id: editingId,
        category,
        description: description.trim(),
        amount: amt,
        date: isOldExpEdit ? editingOrigDate : date,
        user: currentUser
      });
      resetForm();
    } catch (err: any) {
      showToast(err.message || 'Error saving expense', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="no-print print:hidden fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-slate-900 border border-rose-500/30 text-slate-100 w-full max-w-4xl rounded-3xl p-5 sm:p-7 shadow-2xl space-y-5 my-4">
        {/* Header */}
        <div className="flex justify-between items-center border-b border-slate-800 pb-3 flex-wrap gap-2">
          <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
            <span>Operating Expense Management</span>
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenExpensePrint}
              className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Printer className="w-4 h-4 text-amber-200" />
              <span>Expense Print</span>
            </button>
            <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Expenses List Section */}
        <div className="space-y-2">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Recent Expense Entries
              </h4>
              <span className="text-[11px] font-bold text-slate-300 bg-slate-800/80 border border-slate-700 px-2 py-0.5 rounded-lg">
                {periodLabel}
              </span>
              <span className="text-xs text-rose-400 font-black font-tabular">
                Total: {formatCurrency(totalExpense)} ({filteredExpenses.length} Entries)
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-400 font-bold">Month:</span>
              <input
                type="month"
                value={filterMonth}
                onChange={e => setFilterMonth(e.target.value)}
                className="bg-slate-950 border border-slate-700/80 rounded-lg px-2 py-1 text-xs text-white font-bold focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto border border-slate-800 rounded-2xl bg-slate-950">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-900 text-slate-300 uppercase text-[10px] font-bold border-b border-slate-800 sticky top-0">
                <tr>
                  <th className="p-3">Date</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Description</th>
                  <th className="p-3 text-right">Amount</th>
                  <th className="p-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500 font-medium">
                      No expense records found.
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map(e => (
                    <tr key={e.id} className="hover:bg-slate-900/60 transition">
                      <td className="p-3 whitespace-nowrap text-slate-400 font-semibold">
                        <div className="flex items-center gap-1.5">
                          <span>{formatDateDisplay(e.date)}</span>
                          {isDateFuture(e.date) && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] font-black uppercase">
                              Future
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 font-bold text-rose-300">{formatExpenseCategoryEn(e.category)}</td>
                      <td className="p-3 text-slate-300 text-xs">{e.desc || '--'}</td>
                      <td className="p-3 text-right font-black text-rose-400 font-tabular">
                        {e.amount > 0 ? formatCurrency(e.amount) : <span className="text-slate-500 font-bold">--</span>}
                      </td>
                      <td className="p-3 text-center space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleEdit(e)}
                          className="p-1 text-amber-400 hover:text-amber-300 cursor-pointer"
                          title={isDateTodayOrYesterday(e.date) ? 'Edit Expense (Today/Yesterday)' : `Edit Expense (Old Record: Amount ${formatCurrency(e.amount)} cannot change)`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {isDateTodayOrYesterday(e.date) ? (
                          <button
                            type="button"
                            onClick={() => onDeleteExpense(e.id)}
                            className="p-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                            title="Delete (Today or Yesterday Only)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span
                            className="p-1 text-slate-600 opacity-30 cursor-not-allowed inline-flex"
                            title="Old expense records cannot be deleted"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Expense Entry / Edit Form */}
        <form onSubmit={handleSubmit} className="bg-slate-950 p-4 sm:p-5 rounded-2xl border border-slate-800 space-y-3.5">
          <div className="flex justify-between items-center">
            <h4 className="text-xs font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
              <Plus className="w-4 h-4" />
              <span>{editingId ? 'Edit Expense Record' : 'New Expense Entry'}</span>
            </h4>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-xl border border-slate-600"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Expense Category *</label>
              <select
                required
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white font-semibold focus:outline-none focus:border-rose-500"
              >
                <option value="" disabled>Select Expense Category...</option>
                {category && !DEFAULT_CATEGORIES.includes(category) && (
                  <option value={category}>{category}</option>
                )}
                {DEFAULT_CATEGORIES.map(c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Amount (Tk) *{editingId && editingOrigDate && !isDateTodayOrYesterday(editingOrigDate) && <span className="ml-1 text-[10px] text-amber-400">(Locked)</span>}
              </label>
              <input
                type="number"
                min={editingOrigAmount === 0 ? '0' : '0.01'}
                step="any"
                required
                disabled={Boolean(editingId && editingOrigDate && !isDateTodayOrYesterday(editingOrigDate))}
                readOnly={Boolean(editingId && editingOrigDate && !isDateTodayOrYesterday(editingOrigDate))}
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="0"
                className={`w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white font-black text-right focus:outline-none focus:border-rose-500 font-tabular ${
                  editingId && editingOrigDate && !isDateTodayOrYesterday(editingOrigDate) ? 'opacity-60 cursor-not-allowed' : ''
                }`}
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Date *{editingId && editingOrigDate && !isDateTodayOrYesterday(editingOrigDate) && <span className="ml-1 text-[10px] text-amber-400">(Locked)</span>}
              </label>
              <input
                type="date"
                required
                max={getLocalDateStr()}
                disabled={Boolean(editingId && editingOrigDate && !isDateTodayOrYesterday(editingOrigDate))}
                readOnly={Boolean(editingId && editingOrigDate && !isDateTodayOrYesterday(editingOrigDate))}
                value={date}
                onChange={e => setDate(e.target.value)}
                className={`w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white font-semibold focus:outline-none focus:border-rose-500 ${
                  editingId && editingOrigDate && !isDateTodayOrYesterday(editingOrigDate) ? 'opacity-60 cursor-not-allowed' : ''
                }`}
              />
            </div>

            <div className="sm:col-span-12">
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Description / Notes</label>
              <input
                type="text"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="e.g. 5 Reams A4 paper & photocopy machine toner"
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white font-bold py-3 rounded-xl text-sm transition shadow-lg shadow-rose-600/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            <span>{editingId ? 'Update Expense' : '+ Save Expense Entry'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
