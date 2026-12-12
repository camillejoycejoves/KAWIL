/* =========================================================================
   STATE, HELPERS & OFFLINE-FIRST LOCAL STORAGE PERSISTENCE
   ========================================================================= */
const $ = id => document.getElementById(id);

const STORE = 'kawil50_v1';
const CLOUD_STORE = 'kawil50_cloud_mirror_v1';

const state = {
  learner: null,
  mod: 0,
  idx: 0,
  answers: [],
  started: 0,
  unlocked: 1,
  lastRecord: null,
  questionStates: [],
  retryOnly: null,
  inActiveQuiz: false,
  streak: 0,
  sessionPoints: 0,
  pendingPracticeMod: 0,
  newlyUnlockedMod: 0,
  recordsOrigin: 'result',
  selectedStudentKey: null,
  editContext: null
};

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function fmt(ms) {
  const s = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function makeRecordId() {
  return 'rec_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}

function normalizeStudentKey(name, section) {
  return (String(name || '').trim() + '|' + String(section || '').trim()).toLowerCase();
}

function recomputeUnlocked(attempts) {
  let maxUnlocked = 1;
  (attempts || []).forEach(a => {
    if (a.pct >= 80) {
      maxUnlocked = Math.max(maxUnlocked, Math.min(MODULES.length, Number(a.module) + 1));
    }
  });
  return maxUnlocked;
}

function ensureRecordIds(storeObj) {
  let mutated = false;
  Object.values(storeObj).forEach(entry => {
    if (!entry || !Array.isArray(entry.attempts)) return;
    entry.attempts.forEach(rec => {
      if (!rec.id) {
        rec.id = makeRecordId();
        mutated = true;
      }
    });
  });
  return mutated;
}

function loadStore() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE)) || {};
    if (ensureRecordIds(parsed)) {
      try { localStorage.setItem(STORE, JSON.stringify(parsed)); } catch (e) {}
    }
    return parsed;
  } catch (e) {
    return {};
  }
}

function persistStore(o) {
  localStorage.setItem(STORE, JSON.stringify(o));
}

function learnerKey() {
  return normalizeStudentKey(state.learner.name, state.learner.section);
}

function userData() {
  const o = loadStore();
  const entry = o[learnerKey()];
  return {
    attempts: Array.isArray(entry?.attempts) ? entry.attempts : [],
    unlocked: entry?.unlocked || 1
  };
}

function saveData(d) {
  const o = loadStore();
  o[learnerKey()] = d;
  persistStore(o);
}

function syncRecordToCloud(record) {
  // shortcut: local offline mirror; set window.KAWIL_SYNC_URL to also POST to Google Apps Script / API when online
  try {
    const all = JSON.parse(localStorage.getItem(CLOUD_STORE)) || [];
    all.push({ ...record, syncedAt: new Date().toISOString() });
    localStorage.setItem(CLOUD_STORE, JSON.stringify(all));
  } catch (e) {}

  if (typeof window !== 'undefined' && window.KAWIL_SYNC_URL && navigator.onLine) {
    fetch(window.KAWIL_SYNC_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record)
    }).catch(() => {});
  }
}

function getAllRecordsForTeacher() {
  const storeObj = loadStore();
  const localRecords = Object.entries(storeObj).flatMap(([studentKey, d]) =>
    (d.attempts || []).map(a => ({ ...a, _studentKey: studentKey }))
  );
  return localRecords.sort((a, b) => new Date(b.when) - new Date(a.when));
}

function getStudentsSummary(records) {
  const map = new Map();
  (records || getAllRecordsForTeacher()).forEach(rec => {
    const key = rec._studentKey || normalizeStudentKey(rec.name, rec.section);
    if (!map.has(key)) {
      map.set(key, {
        key,
        name: rec.name || 'Walang Pangalan',
        section: rec.section || 'Walang Seksiyon',
        gender: rec.gender || 'girl',
        attempts: [],
        passedModules: new Set(),
        latestWhen: rec.when
      });
    }
    const item = map.get(key);
    item.attempts.push(rec);
    if (rec.pct >= 80) item.passedModules.add(Number(rec.module));
    if (new Date(rec.when) > new Date(item.latestWhen)) {
      item.latestWhen = rec.when;
      item.name = rec.name || item.name;
      item.section = rec.section || item.section;
      item.gender = rec.gender || item.gender;
    }
  });
  return Array.from(map.values()).sort((a, b) => new Date(b.latestWhen) - new Date(a.latestWhen));
}

function getMissedQuestionInfo(record) {
  const list = Array.isArray(record?.answers) ? record.answers : [];
  const firstTryWrong = [];
  const finalWrong = [];
  const afterHint = [];

  list.forEach(ans => {
    const num = Number(ans.original);
    if (!ans.firstCorrect) firstTryWrong.push(num);
    if (ans.afterHint) afterHint.push(num);
    if (!ans.firstCorrect && !ans.afterHint) finalWrong.push(num);
  });

  const sortNum = (a, b) => a - b;
  return {
    firstTryWrong: firstTryWrong.sort(sortNum),
    afterHint: afterHint.sort(sortNum),
    finalWrong: finalWrong.sort(sortNum)
  };
}

function findRecordById(recordId) {
  const storeObj = loadStore();
  for (const [studentKey, entry] of Object.entries(storeObj)) {
    const idx = (entry.attempts || []).findIndex(a => a.id === recordId);
    if (idx !== -1) {
      return { storeObj, studentKey, idx, record: entry.attempts[idx] };
    }
  }
  return null;
}

function updateAttemptRecord(recordId, updates) {
  const found = findRecordById(recordId);
  if (!found) return false;
  const { storeObj, studentKey, idx, record } = found;

  const newName = (updates.name ?? record.name).trim();
  const newSection = (updates.section ?? record.section).trim();
  const newGender = updates.gender ?? record.gender ?? 'girl';
  const newTotal = Math.max(1, Number(updates.total ?? record.cumulativeTotal ?? record.total ?? 10));
  const newFirst = Math.min(newTotal, Math.max(0, Number(updates.score ?? record.score ?? 0)));
  const newFinal = Math.min(newTotal, Math.max(0, Number(updates.finalScore ?? record.cumulative ?? record.afterHint ?? newFirst)));
  const newPct = Math.round((newFinal / newTotal) * 100);

  const updated = {
    ...record,
    name: newName,
    section: newSection,
    gender: newGender,
    score: newFirst,
    afterHint: newFinal,
    cumulative: newFinal,
    cumulativeTotal: newTotal,
    total: record.retry ? (record.total || newTotal) : newTotal,
    pct: newPct
  };

  const newKey = normalizeStudentKey(newName, newSection);
  if (newKey === studentKey) {
    storeObj[studentKey].attempts[idx] = updated;
    storeObj[studentKey].unlocked = recomputeUnlocked(storeObj[studentKey].attempts);
  } else {
    storeObj[studentKey].attempts.splice(idx, 1);
    if (!storeObj[studentKey].attempts.length) {
      delete storeObj[studentKey];
    } else {
      storeObj[studentKey].unlocked = recomputeUnlocked(storeObj[studentKey].attempts);
    }
    if (!storeObj[newKey]) storeObj[newKey] = { attempts: [], unlocked: 1 };
    storeObj[newKey].attempts.push(updated);
    storeObj[newKey].unlocked = recomputeUnlocked(storeObj[newKey].attempts);
  }

  persistStore(storeObj);
  return { newKey, record: updated };
}

function updateStudentProfile(oldKey, updates) {
  const storeObj = loadStore();
  const entry = storeObj[oldKey];
  if (!entry) return null;

  const newName = String(updates.name || '').trim();
  const newSection = String(updates.section || '').trim();
  const newGender = updates.gender || 'girl';
  if (!newName || !newSection) return null;

  const newKey = normalizeStudentKey(newName, newSection);
  const updatedAttempts = (entry.attempts || []).map(a => ({
    ...a,
    name: newName,
    section: newSection,
    gender: newGender
  }));

  if (newKey === oldKey) {
    storeObj[oldKey].attempts = updatedAttempts;
  } else {
    delete storeObj[oldKey];
    const existing = storeObj[newKey]?.attempts || [];
    const merged = existing.concat(updatedAttempts);
    storeObj[newKey] = {
      attempts: merged,
      unlocked: recomputeUnlocked(merged)
    };
  }

  persistStore(storeObj);
  return newKey;
}

function deleteAttemptRecord(recordId) {
  const found = findRecordById(recordId);
  if (!found) return false;
  const { storeObj, studentKey, idx } = found;
  storeObj[studentKey].attempts.splice(idx, 1);
  if (!storeObj[studentKey].attempts.length) {
    delete storeObj[studentKey];
  } else {
    storeObj[studentKey].unlocked = recomputeUnlocked(storeObj[studentKey].attempts);
  }
  persistStore(storeObj);
  return true;
}

function deleteStudentRecords(studentKey) {
  const storeObj = loadStore();
  if (!storeObj[studentKey]) return false;
  delete storeObj[studentKey];
  persistStore(storeObj);
  return true;
}

function mergeImportedStore(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Hindi wastong backup file.');
  }
  const incomingRecords = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed.records)
      ? parsed.records
      : Object.values(parsed).flatMap(v => (v && Array.isArray(v.attempts) ? v.attempts : []));

  const storeObj = loadStore();
  const seen = new Set();
  Object.values(storeObj).forEach(entry => {
    (entry.attempts || []).forEach(r => {
      seen.add(r.id || `${r.name}|${r.section}|${r.module}|${r.when}`);
    });
  });

  let added = 0;
  incomingRecords.forEach(raw => {
    if (!raw || !raw.name || !raw.module) return;
    const rec = { ...raw, id: raw.id || makeRecordId() };
    const sig = rec.id || `${rec.name}|${rec.section}|${rec.module}|${rec.when}`;
    const fallbackSig = `${rec.name}|${rec.section}|${rec.module}|${rec.when}`;
    if (seen.has(sig) || seen.has(fallbackSig)) return;
    seen.add(sig);
    seen.add(fallbackSig);

    const key = normalizeStudentKey(rec.name, rec.section);
    if (!storeObj[key]) storeObj[key] = { attempts: [], unlocked: 1 };
    storeObj[key].attempts.push(rec);
    storeObj[key].unlocked = recomputeUnlocked(storeObj[key].attempts);
    added++;
  });

  persistStore(storeObj);
  return added;
}

function passedModule(n) {
  if (!state.learner) return false;
  return (userData().attempts || []).some(a => Number(a.module) === n && a.pct >= 80);
}

function allModulesPassed() {
  return MODULES.every((_, i) => passedModule(i + 1));
}
