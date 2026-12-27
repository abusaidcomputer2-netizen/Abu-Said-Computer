const STORAGE_KEY = 'as_computer_cached_bootstrap';
const IDB_NAME = 'as_computer_db_v1';
const IDB_STORE = 'snapshots';
const IDB_KEY = 'bootstrap_snapshot';

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise(resolve => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveToIdb(snapshot: any): Promise<void> {
  try {
    const db = await openIdb();
    if (!db) return;
    await new Promise<void>(resolve => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(snapshot, IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore IDB errors silently
  }
}

export async function loadFromIdb(): Promise<any | null> {
  try {
    const db = await openIdb();
    if (!db) return null;
    return await new Promise<any | null>(resolve => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => {
        const val = req.result || null;
        db.close();
        resolve(val);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export function saveLocalBootstrapSnapshot(snapshot: any, cacheVersion: string): void {
  const salesArr = Array.isArray(snapshot?.sales)
    ? snapshot.sales
    : (Array.isArray(snapshot?.records) ? snapshot.records : []);
  // Store sales only once so we never double the payload and hit localStorage's 5MB limit
  const { records: _dupRecords, ...rest } = snapshot || {};
  const payload = { ...rest, sales: salesArr, cacheVersion };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (e) {
    console.warn('localStorage write warning (falling back to IndexedDB):', e);
  }
  void saveToIdb(payload);
}

function normalizeSnapshot(parsed: any, cacheVersion: string): any | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const salesArr = Array.isArray(parsed.sales) && parsed.sales.length > 0
    ? parsed.sales
    : (Array.isArray(parsed.records) ? parsed.records : []);
  const hasAnyData =
    salesArr.length > 0 ||
    (parsed.expenses && parsed.expenses.length > 0) ||
    (parsed.purchases && parsed.purchases.length > 0) ||
    (parsed.cashClosings && parsed.cashClosings.length > 0) ||
    (parsed.dueRecords && parsed.dueRecords.length > 0) ||
    (parsed.products && parsed.products.length > 0);
  if (!hasAnyData) return null;

  // Preserve ALL records (never wipe dueRecords/sales on cache version change)
  return {
    ...parsed,
    cacheVersion,
    sales: salesArr,
    records: salesArr,
    dueRecords: Array.isArray(parsed.dueRecords) ? parsed.dueRecords : []
  };
}

export async function loadLocalBootstrapSnapshot(cacheVersion: string): Promise<any | null> {
  let lsSnap: any | null = null;
  try {
    const cachedStr = localStorage.getItem(STORAGE_KEY);
    if (cachedStr) {
      lsSnap = normalizeSnapshot(JSON.parse(cachedStr), cacheVersion);
    }
  } catch {
    // Ignore parse failure
  }

  const idbRaw = await loadFromIdb();
  const idbSnap = normalizeSnapshot(idbRaw, cacheVersion);

  // Always prefer the snapshot that actually holds sales (never let a partial cache hide sales)
  let chosen: any | null = null;
  if (lsSnap && idbSnap) {
    const lsSalesCount = lsSnap.sales?.length || 0;
    const idbSalesCount = idbSnap.sales?.length || 0;
    chosen = idbSalesCount > lsSalesCount ? idbSnap : lsSnap;
  } else {
    chosen = lsSnap || idbSnap;
  }

  return chosen;
}

export async function clearLocalBootstrapSnapshot(): Promise<void> {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
  try {
    const db = await openIdb();
    if (!db) return;
    await new Promise<void>(resolve => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {}
}
