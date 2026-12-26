export function getBDNow(): Date {
  const now = new Date();
  return new Date(now.getTime() + (6 * 60 + now.getTimezoneOffset()) * 60000);
}

export function getLocalDateStr(d?: Date): string {
  const target = d || getBDNow();
  const yr = target.getFullYear();
  const mo = String(target.getMonth() + 1).padStart(2, '0');
  const da = String(target.getDate()).padStart(2, '0');
  return `${yr}-${mo}-${da}`;
}

export function formatCurrency(val: number | string | undefined | null): string {
  if (val === undefined || val === null || val === '' || isNaN(Number(val))) return '0';
  const n = Math.round(Number(val));
  const isNeg = n < 0;
  const s = String(Math.abs(n));
  let formatted = '';
  if (s.length > 3) {
    const last3 = s.slice(-3);
    let rest = s.slice(0, -3);
    const chunks: string[] = [];
    while (rest.length > 2) {
      chunks.unshift(rest.slice(-2));
      rest = rest.slice(0, -2);
    }
    if (rest.length > 0) chunks.unshift(rest);
    formatted = chunks.join(',') + ',' + last3;
  } else {
    formatted = s;
  }
  return (isNeg ? '-' : '') + formatted;
}

export function formatRate(val: number | string | undefined | null): string {
  if (val === undefined || val === null || val === '' || isNaN(Number(val))) return '0';
  const num = Math.round(Number(val) * 100) / 100;
  const isNeg = num < 0;
  const abs = Math.abs(num);
  const intPart = Math.floor(abs);
  const decNum = Math.round((abs - intPart) * 100);
  const intFormatted = formatCurrency(intPart);
  if (decNum === 0) return (isNeg ? '-' : '') + intFormatted;
  const decStr = String(decNum).padStart(2, '0').replace(/0+$/, '');
  return (isNeg ? '-' : '') + intFormatted + '.' + decStr;
}

export function getSalePaidAmount(s: { paid?: number | null; grandTotal?: number | null; due?: number | null }): number {
  if (s.paid !== undefined && s.paid !== null) return Number(s.paid) || 0;
  return Math.max(0, (Number(s.grandTotal) || 0) - (Number(s.due) || 0));
}

export function formatDateDisplay(dStr: string | undefined | null): string {
  if (!dStr) return '--';
  let str = String(dStr).trim();
  if (str.includes('T')) str = str.split('T')[0];
  if (str.includes(' ') && str.length > 10) str = str.split(' ')[0];
  if (/^\d{2}-[A-Za-z]{3}-\d{4}$/.test(str)) return str;

  const parts = str.split(/[-\/]/);
  if (parts.length >= 3) {
    const p0 = parseInt(parts[0], 10);
    const p1 = parseInt(parts[1], 10);
    const p2 = parseInt(parts[2], 10);
    let yr: number, mo: number, da: number;
    if (p0 > 1000) {
      yr = p0;
      mo = p1;
      da = p2;
    } else {
      da = p0;
      mo = p1;
      yr = p2;
    }
    const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const mName = mo >= 1 && mo <= 12 ? shortMonths[mo - 1] : '';
    const daStr = da < 10 ? `0${da}` : String(da);
    return `${daStr}-${mName}-${yr}`;
  }
  return str;
}

export function formatPeriodHeader(fromD?: string, toD?: string, monthStr?: string): string {
  if (fromD && toD) {
    if (fromD === toD) return formatDateDisplay(fromD);
    return `${formatDateDisplay(fromD)} to ${formatDateDisplay(toD)}`;
  }
  if (fromD) return `From ${formatDateDisplay(fromD)}`;
  if (toD) return `Up to ${formatDateDisplay(toD)}`;
  if (monthStr) {
    const pM = monthStr.split(/[-\/]/);
    if (pM.length >= 2) {
      const yM = pM[0];
      const mM = parseInt(pM[1], 10);
      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];
      return `${mM >= 1 && mM <= 12 ? monthNames[mM - 1] : ''}-${yM}`;
    }
    return monthStr;
  }
  return 'All Records';
}

export function formatInvoicePrintTimestamp(d?: Date): string {
  const base = d || new Date();
  const bd = new Date(base.getTime() + (6 * 60 + base.getTimezoneOffset()) * 60000);
  const day = String(bd.getDate()).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[bd.getMonth()];
  const year = bd.getFullYear();
  let hours = bd.getHours();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  const hoursStr = String(hours).padStart(2, '0');
  const minutesStr = String(bd.getMinutes()).padStart(2, '0');
  const secondsStr = String(bd.getSeconds()).padStart(2, '0');
  return `${day}-${month}-${year} ${hoursStr}:${minutesStr}:${secondsStr} ${ampm}`;
}

export function generateBarcodeSvg(text: string): string {
  const cleanText = String(text || 'AS-4001').trim();
  const barWidths: number[] = [];
  for (let i = 0; i < cleanText.length; i++) {
    const code = cleanText.charCodeAt(i);
    barWidths.push((code % 3) + 1.6);
    barWidths.push(1.2);
    barWidths.push(((code * 2) % 3) + 1.3);
    barWidths.push(1.1);
    barWidths.push(((code * 5) % 2) + 1.5);
    barWidths.push(1.3);
  }
  let totalW = 0;
  for (let b = 0; b < barWidths.length; b++) totalW += barWidths[b];

  let svg = `<svg class="w-32 h-6 block ml-auto" viewBox="0 0 ${totalW.toFixed(1)} 20" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">`;
  svg += `<rect width="${totalW.toFixed(1)}" height="20" fill="#ffffff"/>`;
  let curX = 0;
  for (let k = 0; k < barWidths.length; k += 2) {
    const barW = barWidths[k];
    const spaceW = k + 1 < barWidths.length ? barWidths[k + 1] : 0;
    svg += `<rect x="${curX.toFixed(2)}" y="1" width="${barW.toFixed(2)}" height="18" fill="#0f172a"/>`;
    curX += barW + spaceW;
  }
  svg += '</svg>';
  return svg;
}

export function normalizeCategory(cat?: string): 'Photocopy' | 'Online Application' | 'Stationery Products' {
  const c = (cat || '').toString().trim().toLowerCase();
  if (c.includes('photocopy')) return 'Photocopy';
  if (c.includes('stationery')) return 'Stationery Products';
  return 'Online Application';
}

export function resolveCustomerAddress(_custName?: string, savedAddress?: string): string {
  const addr = (savedAddress || '').trim();
  if (addr && addr !== '--' && addr !== 'N/A') return addr;
  return '--';
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

export function numberToWordsTaka(amount: number | string | undefined | null): string {
  const n = Math.round(Math.abs(Number(amount) || 0));
  if (n === 0) return 'Zero Taka Only';

  function convertHundreds(val: number): string {
    let s = '';
    if (val >= 100) {
      s += ONES[Math.floor(val / 100)] + ' Hundred ';
      val %= 100;
    }
    if (val >= 20) {
      s += TENS[Math.floor(val / 10)] + ' ';
      val %= 10;
    }
    if (val > 0) {
      s += ONES[val] + ' ';
    }
    return s.trim();
  }

  let crore = Math.floor(n / 10000000);
  let remainder = n % 10000000;
  let lakh = Math.floor(remainder / 100000);
  remainder %= 100000;
  let thousand = Math.floor(remainder / 1000);
  let hundred = remainder % 1000;

  let words = '';
  if (crore > 0) words += convertHundreds(crore) + ' Crore ';
  if (lakh > 0) words += convertHundreds(lakh) + ' Lakh ';
  if (thousand > 0) words += convertHundreds(thousand) + ' Thousand ';
  if (hundred > 0) words += convertHundreds(hundred) + ' ';

  return words.trim() + ' Taka Only';
}

export function recalculateDueSummaries(dueRecords: any[] = []) {
  const custDueMap: Record<string, {
    name: string;
    phone: string;
    address: string;
    totalDue: number;
    totalPaid: number;
    netBalance: number;
  }> = {};

  let totalShopDue = 0;
  let totalShopPaid = 0;

  // Detect customer names that have multiple distinct non-empty phone numbers
  const phonesByName: Record<string, Set<string>> = {};
  dueRecords.forEach(d => {
    const cName = (d.customer || d.customer_name || '').trim();
    const normP = (d.phone || d.customer_phone || '').trim().replace(/[\s\-\(\)]/g, '');
    if (!cName || !normP) return;
    const nl = cName.toLowerCase();
    if (!phonesByName[nl]) phonesByName[nl] = new Set();
    phonesByName[nl].add(normP);
  });

  dueRecords.forEach(d => {
    const cName = (d.customer || d.customer_name || '').trim();
    if (!cName) return;
    const cPhone = (d.phone || d.customer_phone || '').trim();
    const normP = cPhone.replace(/[\s\-\(\)]/g, '');
    const nl = cName.toLowerCase();
    const hasMultiplePhones = (phonesByName[nl]?.size || 0) > 1;
    const key = hasMultiplePhones && normP ? `${nl}::${normP}` : nl;

    if (!custDueMap[key]) {
      custDueMap[key] = {
        name: cName,
        phone: cPhone,
        address: d.address || d.customer_address || '',
        totalDue: 0,
        totalPaid: 0,
        netBalance: 0
      };
    }
    const dueAmt = Number(d.due ?? d.due_dr ?? 0) || 0;
    const paidAmt = Number(d.paid ?? d.paid_cr ?? 0) || 0;
    custDueMap[key].totalDue += dueAmt;
    custDueMap[key].totalPaid += paidAmt;
    custDueMap[key].netBalance = custDueMap[key].totalDue - custDueMap[key].totalPaid;
    if (cPhone && !custDueMap[key].phone) {
      custDueMap[key].phone = cPhone;
    }
    if ((d.address || d.customer_address) && !custDueMap[key].address) {
      custDueMap[key].address = d.address || d.customer_address;
    }

    totalShopDue += dueAmt;
    totalShopPaid += paidAmt;
  });

  const activeDueCustomers = Object.values(custDueMap)
    .filter(c => c.netBalance > 0.01)
    .sort((a, b) => a.name.localeCompare(b.name, 'bn'));

  return {
    customerSummaries: activeDueCustomers,
    dueTotals: {
      shopTotalDue: totalShopDue,
      shopTotalPaid: totalShopPaid,
      netDue: totalShopDue - totalShopPaid
    }
  };
}

export function normalizeIsoDateStr(dateStr?: string): string {
  if (!dateStr) return '';
  let raw = String(dateStr).trim();
  if (raw.includes('T')) raw = raw.split('T')[0];
  if (raw.includes(' ') && raw.length > 10) raw = raw.split(' ')[0];
  raw = raw.replace(/\//g, '-');

  const mmmMatch = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(raw);
  if (mmmMatch) {
    const months: Record<string, string> = {
      jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
      jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
    };
    const mNum = months[mmmMatch[2].toLowerCase()];
    if (mNum) {
      raw = `${mmmMatch[3]}-${mNum}-${mmmMatch[1].padStart(2, '0')}`;
    }
  } else {
    const dmyMatch = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(raw);
    if (dmyMatch) {
      raw = `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
    }
  }
  return raw.substring(0, 10);
}

export function isDateFuture(dateStr?: string): boolean {
  const iso = normalizeIsoDateStr(dateStr);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  return iso > getLocalDateStr();
}

export function isDateTodayOrYesterday(dateStr?: string): boolean {
  const iso = normalizeIsoDateStr(dateStr);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const bdNow = getBDNow();
  const bdYesterday = new Date(bdNow.getTime() - 24 * 60 * 60 * 1000);
  const yesterdayStr = getLocalDateStr(bdYesterday);
  // Allow today, yesterday, and any accidental future-dated record so users can fix/delete it
  return iso >= yesterdayStr;
}

export function cleanDueDescription(desc?: string, fallback = '--'): string {
  let text = (desc || '').trim();
  if (!text) return fallback;
  text = text.replace(/^(?:Memo|Invoice)\s*#\d+\s*(?:[-–:]\s*)?/i, '').trim();
  if (text.startsWith('[') && text.endsWith(']') && !text.slice(1, -1).includes('[')) {
    text = text.slice(1, -1).trim();
  }
  return text || fallback;
}

