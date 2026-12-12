/* =========================================================================
   APP CONTROLLER: GAME FLOW, QUIZ FX, TEACHER DASHBOARD, DETAIL VIEW & CSV
   ========================================================================= */
const TEACHER_PASSWORD = '0930'; // shortcut: client-side classroom PIN; move to backend auth if multi-device privacy is needed
let showBalloonTop = true;

function detectDeviceMode() {
  const isMobile = window.innerWidth <= 860 || /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  document.body.classList.toggle('is-mobile', isMobile);
  document.body.classList.toggle('is-desktop', !isMobile);
}

function updateOnlineBadge() {
  const badge = $('syncModeBadge');
  if (!badge) return;
  const online = typeof navigator !== 'undefined' && navigator.onLine !== false;
  badge.textContent = online ? 'ONLINE · OFFLINE-READY STORAGE' : 'OFFLINE MODE · LOCAL SAVED';
}

function toggleIntroBalloon() {
  playSfx('click');
  showBalloonTop = !showBalloonTop;
  const balloon = $('introSpeechBalloon');
  const btn = $('toggleBalloonBtn');
  if (balloon) balloon.hidden = !showBalloonTop;
  if (btn) btn.textContent = showBalloonTop ? '💬 Speech Balloon: Itaas' : '💬 Speech Balloon: Inalis';
}

/* --- Navigation & Authentication --- */
function show(id) {
  stopStoryAudio();
  document.querySelectorAll('.screen').forEach(x => x.classList.remove('active'));
  $(id).classList.add('active');
  window.scrollTo(0, 0);
  if (id === 'map') renderMap();
  if (id === 'records') renderRecords();
  if (id === 'result' || id === 'records') updateCertificateButtons();
  if (id === 'teacher') renderTeacher();
  if (id === 'studentDetail') renderStudentDetail();
}

function setRole(role) {
  playSfx('click');
  $('studentForm').hidden = role !== 'student';
  $('teacherForm').hidden = role !== 'teacher';
  $('studentTab').classList.toggle('chosen', role === 'student');
  $('teacherTab').classList.toggle('chosen', role === 'teacher');
  $('teacherLoginError').hidden = true;
}

function setGender(g) {
  playSfx('click');
  $('gender').value = g;
  $('girlBtn').classList.toggle('selected', g === 'girl');
  $('boyBtn').classList.toggle('selected', g === 'boy');
}

function startStudent() {
  const name = $('name').value.trim();
  const section = $('section').value.trim();
  if (!name || !section) {
    playSfx('wrong');
    alert('Ilagay ang iyong buong pangalan at baitang/seksiyon.');
    return;
  }
  playSfx('unlock');
  state.learner = { name, section, gender: $('gender').value };
  state.inActiveQuiz = false;
  $('welcome').textContent = `Maligayang pagdating, ${name}! · ${section}`;
  show('map');
}

function loginTeacher() {
  const pass = $('teacherPass').value.trim();
  if (pass === TEACHER_PASSWORD) {
    playSfx('unlock');
    $('teacherPass').value = '';
    $('teacherLoginError').hidden = true;
    show('teacher');
  } else {
    playSfx('wrong');
    $('teacherLoginError').hidden = false;
  }
}

function logout() {
  playSfx('click');
  stopStoryAudio();
  state.learner = null;
  state.inActiveQuiz = false;
  show('login');
}

/* --- Adventure Map & Story Screen --- */
function renderMap() {
  if (!state.learner) { show('login'); return; }
  const data = userData();
  state.unlocked = data.unlocked || 1;
  state.inActiveQuiz = false;

  const passedCount = MODULES.filter((_, i) => passedModule(i + 1)).length;
  if ($('mapProgressText')) {
    $('mapProgressText').textContent = `⭐ ${passedCount} / ${MODULES.length} Isla Natapos`;
  }
  if ($('mapProgressFill')) {
    $('mapProgressFill').style.width = `${Math.round((passedCount / MODULES.length) * 100)}%`;
  }

  const grid = $('mapgrid');
  grid.replaceChildren();
  const icons = ['📚', '🪑', '💡', '🏅', '🌟'];

  MODULES.forEach((m, i) => {
    const n = i + 1;
    const isPassed = passedModule(n);
    const locked = n > state.unlocked && !isPassed;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `mapcard island-${n}${locked ? ' locked' : ''}${isPassed ? ' completed' : ''}${state.newlyUnlockedMod === n ? ' unlocked-pulse' : ''}`;
    card.disabled = locked;
    card.onmouseenter = () => { if (!locked) playSfx('click'); };

    let ctaText = '👆 Tuklasin';
    if (locked) ctaText = '🔒 Naka-lock';
    else if (isPassed) ctaText = '✅ Natapos na';

    card.innerHTML = `
      <span class="medal">${icons[i]}</span>
      <span class="eyebrow">MODYUL ${n}</span>
      <strong>${escapeHtml(m.title)}</strong>
      <span class="map-count">${m.questions.length} tanong · ${isPassed ? '🏆 Pasado' : '⭐ Gantimpala'}</span>
      <span class="map-cta">${ctaText}</span>
    `;

    card.addEventListener('click', () => {
      playSfx('click');
      if (isPassed) openPracticeModal(n);
      else openModule(n);
    });
    grid.append(card);
  });
  state.newlyUnlockedMod = 0;
}

function openPracticeModal(n) {
  state.pendingPracticeMod = n;
  const m = MODULES[n - 1];
  const best = Math.max(...userData().attempts.filter(a => Number(a.module) === n).map(a => a.pct), 80);
  $('modalModTitle').textContent = `Modyul ${n}: ${m.title}`;
  $('modalModDesc').textContent = `Natapos na ang iyong journey rito (Pinakamataas na Mastery: ${best}%). Nais mo bang muling magsanay upang mapataas pa ang iyong puntos?`;
  $('practiceModal').classList.add('open');
}

function closePracticeModal() {
  playSfx('click');
  $('practiceModal').classList.remove('open');
}

function startOptionalPractice() {
  playSfx('unlock');
  $('practiceModal').classList.remove('open');
  openModule(state.pendingPracticeMod);
}

function openModule(n) {
  if (n > state.unlocked && !passedModule(n)) return;
  state.retryOnly = null;
  state.inActiveQuiz = false;
  state.mod = n;
  const m = MODULES[n - 1];
  $('storyLabel').textContent = `MODYUL ${n}`;
  $('storyTitle').textContent = m.title;
  $('beginQuizBtn').textContent = '🎯 SIMULAN ANG HAMON →';

  const box = $('storyText');
  box.replaceChildren();
  let wordIndex = 0;
  m.story.forEach(paraText => {
    const p = document.createElement('p');
    const tokens = paraText.split(/(\s+)/);
    tokens.forEach(tok => {
      if (/\s+/.test(tok)) {
        p.append(document.createTextNode(tok));
      } else if (tok.length > 0) {
        const span = document.createElement('span');
        span.className = 'story-word';
        span.dataset.widx = wordIndex++;
        span.title = 'I-tap upang pakinggan ang salitang ito';
        span.textContent = tok;
        p.append(span);
      }
    });
    box.append(p);
  });

  $('wordCount').textContent = `📚 Bilang ng salita: ${wordIndex}`;
  setupStoryAudio(n);
  show('story');
}

/* --- Quiz Engine & Game Effects --- */
function updateQuizHud() {
  const ptsEl = $('quizPointsBadge');
  if (ptsEl) ptsEl.textContent = `⭐ ${state.sessionPoints} Puntos`;
  const streakEl = $('quizStreakBadge');
  if (streakEl) {
    const showStreak = state.streak >= 2;
    streakEl.hidden = !showStreak;
    if (showStreak) streakEl.textContent = `🔥 ${state.streak}x Streak!`;
  }
}

function spawnFloatFx(text, variant = 'good') {
  const host = $('floatFxHost');
  if (!host) return;
  const tag = document.createElement('span');
  tag.className = `float-pop ${variant}`;
  tag.textContent = text;
  host.replaceChildren(tag);
  setTimeout(() => {
    if (tag.parentNode === host) host.replaceChildren();
  }, 1150);
}

function beginQuiz() {
  playSfx('unlock');
  stopStoryAudio();

  // Preserve active quiz progress when returning from re-reading the story
  if (state.inActiveQuiz && state.questionStates.length) {
    renderQuestion();
    show('quiz');
    return;
  }

  state.inActiveQuiz = true;
  state.idx = 0;
  state.answers = [];
  state.questionStates = [];
  state.streak = 0;
  state.sessionPoints = 0;
  state.started = Date.now();
  updateQuizHud();
  renderQuestion();
  show('quiz');
}

function backToStoryFromQuiz() {
  playSfx('click');
  if (state.inActiveQuiz) {
    $('beginQuizBtn').textContent = '▶ BUMALIK SA HAMON →';
  }
  show('story');
}

function currentQuestions() {
  return state.retryOnly
    ? MODULES[state.mod - 1].questions.filter(q => state.retryOnly.includes(q.original))
    : MODULES[state.mod - 1].questions;
}

function hintFor(q) {
  const plain = q.question.replace(/<[^>]+>/g, '').toLowerCase();
  if (plain.includes('kahulugan') || plain.includes('salitang')) {
    return 'Hanapin sa teksto ang pangungusap na may salitang tinatanong. Alin sa mga pagpipilian ang kaakibat ng diwa ng buong pangungusap?';
  }
  if (plain.includes('bakit') || plain.includes('mahihinuha') || plain.includes('ipinahihiwatig')) {
    return 'Balikan ang kilos ng tauhan at ang pangyayaring nauna rito. Anong paliwanag ang may pinakamatibay na batayan?';
  }
  if (plain.includes('alin') || plain.includes('pinakamahusay') || plain.includes('pinakamakatuwirang')) {
    return 'Suriin ang layunin at naging bunga ng mga pasya sa kuwento. Aling pagpipilian ang hindi sumasalungat sa ebidensiya?';
  }
  return 'Balikan ang bahagi ng kuwento kung saan nabanggit ang pangyayari. Paghambingin ang detalye at ang mga pagpipilian.';
}

function renderQuestion() {
  const qs = currentQuestions();
  const q = qs[state.idx];
  const qState = state.questionStates[state.idx] || {
    stage: 0,
    wrong: [],
    done: false,
    correct: false,
    firstChoice: null,
    secondChoice: null
  };
  state.questionStates[state.idx] = qState;

  $('counter').textContent = `Hamon ${state.idx + 1} / ${qs.length}`;
  $('progress').style.width = (100 * (state.idx + 1) / qs.length) + '%';
  updateQuizHud();

  const ordinalLabel = ORDINAL_TANONG[q.original - 1] || `TANONG ${q.original}`;
  $('competency').textContent = `${q.competency} · ${ordinalLabel}`;
  $('question').innerHTML = q.question;

  $('feedback').hidden = !qState.stage;
  $('feedback').textContent = qState.done
    ? (qState.correct ? '🌟 Mahusay! Tama ang sagot.' : 'Salamat sa pagsubok! Magpatuloy muna tayo.')
    : (qState.stage ? `💡 HINT: ${hintFor(q)} May isa ka pang pagkakataon.` : '');

  $('next').hidden = !qState.done;
  $('next').textContent = state.idx === qs.length - 1 ? '🏆 TINGNAN ANG RESULTA' : 'SUNOD NA HAMON →';
  $('previous').disabled = state.idx === 0;
  $('answeredState').textContent = qState.done ? '✓ Nasagutan na' : qState.stage ? 'Ikalawang pagkakataon' : '';

  setGuideMood(qState.done ? (qState.correct ? 'correct' : 'retry') : qState.stage ? 'hint' : 'instruction');

  const c = $('choices');
  c.replaceChildren();
  c.className = 'choices' + (q.choices.every(x => x.text.trim().split(/\s+/).length <= 3) ? ' short' : '');

  q.choices.forEach((o, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'choice';
    b.textContent = `${String.fromCharCode(65 + i)}. ${o.text}`;
    b.disabled = qState.done || qState.wrong.includes(i);
    if (qState.wrong.includes(i)) b.classList.add('wrong');
    if (qState.done && o.correct && qState.correct) b.classList.add('correct');
    b.addEventListener('click', () => choose(o, b, i));
    c.append(b);
  });
}

function choose(option, btn, choiceIndex) {
  const q = currentQuestions()[state.idx];
  const qState = state.questionStates[state.idx];
  const f = $('feedback');
  f.hidden = false;
  if (qState.done) return;

  const pickedLetter = option.letter || String.fromCharCode(65 + choiceIndex);
  const correctChoice = q.choices.find(c => c.correct)?.letter || '';
  if (!qState.firstChoice) qState.firstChoice = pickedLetter;
  else qState.secondChoice = pickedLetter;

  if (option.correct) {
    state.sessionPoints++;
    state.streak++;
    playSfx(state.streak >= 3 ? 'streak' : 'correct');
    updateQuizHud();
    qState.correct = true;
    qState.done = true;
    qState.stage = qState.stage ? 2 : 1;
    state.answers.push({
      original: q.original,
      competency: q.competency,
      firstChoice: qState.firstChoice,
      secondChoice: qState.secondChoice,
      correctChoice,
      firstCorrect: qState.stage === 1,
      afterHint: qState.stage === 2
    });
    btn.classList.add('correct', 'correct-pop');
    spawnFloatFx(
      state.streak >= 2 ? `🔥 ${state.streak}x Streak! +1 ⭐` : '+1 Puntos! ⭐',
      state.streak >= 2 ? 'streak' : 'good'
    );
    finishChoice(
      qState.stage === 2
        ? 'Mahusay! Tama sa ikalawang pagkakataon — may isang puntos ka! 💗'
        : 'Mahusay! Tama ang iyong sagot. 🌟',
      true
    );
    return;
  }

  state.streak = 0;
  updateQuizHud();
  playSfx('wrong');
  qState.wrong.push(choiceIndex);
  btn.classList.add('wrong', 'wrong-shake');
  btn.disabled = true;

  if (qState.stage === 0) {
    qState.stage = 1;
    f.textContent = `💡 HINT: ${hintFor(q)} May isa ka pang pagkakataon.`;
    setGuideMood('hint');
    spawnFloatFx('💡 May Hint!', 'hint');
    return;
  }

  qState.stage = 2;
  qState.done = true;
  qState.correct = false;
  state.answers.push({
    original: q.original,
    competency: q.competency,
    firstChoice: qState.firstChoice,
    secondChoice: qState.secondChoice,
    correctChoice,
    firstCorrect: false,
    afterHint: false
  });
  finishChoice('Hindi pa tama, pero mahalaga ang iyong pagsubok. Kaya mo yan!', false);
}

function finishChoice(message, ok) {
  document.querySelectorAll('.choice').forEach(b => { b.disabled = true; });
  $('feedback').textContent = message;
  $('feedback').hidden = false;
  setGuideMood(ok ? 'correct' : 'retry');
  $('next').hidden = false;
  $('next').textContent = state.idx === currentQuestions().length - 1 ? '🏆 TINGNAN ANG RESULTA' : 'SUNOD NA HAMON →';
}

function previousQuestion() {
  if (state.idx > 0) {
    playSfx('click');
    state.idx--;
    renderQuestion();
  }
}

function advance() {
  playSfx('click');
  if (state.idx < currentQuestions().length - 1) {
    state.idx++;
    renderQuestion();
  } else {
    finishModule();
  }
}

function finishModule() {
  state.inActiveQuiz = false;
  const total = currentQuestions().length;
  const first = state.answers.filter(a => a.firstCorrect).length;
  const after = state.answers.filter(a => a.firstCorrect || a.afterHint).length;
  const duration = Date.now() - state.started;

  const d = userData();
  const mastered = new Set();
  (d.attempts || []).filter(a => Number(a.module) === state.mod).forEach(a => {
    (a.answers || []).forEach(v => { if (v.firstCorrect || v.afterHint) mastered.add(v.original); });
  });
  state.answers.forEach(v => { if (v.firstCorrect || v.afterHint) mastered.add(v.original); });

  const fullTotal = MODULES[state.mod - 1].questions.length;
  const passedScore = mastered.size;
  const pct = Math.round((passedScore / fullTotal) * 100);

  const record = {
    id: makeRecordId(),
    module: state.mod,
    title: MODULES[state.mod - 1].title,
    score: first,
    afterHint: after,
    total,
    pct,
    duration,
    cumulative: passedScore,
    cumulativeTotal: fullTotal,
    when: new Date().toISOString(),
    answers: state.answers.map(x => ({ ...x })),
    name: state.learner.name,
    section: state.learner.section,
    gender: state.learner.gender,
    retry: !!state.retryOnly
  };

  d.attempts.push(record);
  const prevUnlocked = d.unlocked || 1;
  if (pct >= 80) {
    const nextMod = Math.min(MODULES.length, state.mod + 1);
    d.unlocked = Math.max(prevUnlocked, nextMod);
    if (nextMod > prevUnlocked) state.newlyUnlockedMod = nextMod;
  }
  saveData(d);
  syncRecordToCloud(record);
  state.lastRecord = record;

  $('resultHeading').textContent = `Modyul ${state.mod} · ${record.title}`;
  $('score').textContent = `${passedScore}/${fullTotal}`;
  $('percent').textContent = `${pct}%`;
  $('duration').textContent = fmt(duration);
  $('afterHintLine').textContent = '';

  if (pct >= 80) {
    playSfx('fanfare');
    launchConfetti();
    $('resultTrophy').textContent = '🏆';
    $('resultMessage').textContent = state.mod < MODULES.length
      ? `Mahusay! Naabot mo ang ${pct}% mastery (${passedScore}/${fullTotal}). Bukas na ang Modyul ${state.mod + 1} sa mapa!`
      : `Kahanga-hanga! Naabot mo ang ${pct}% mastery (${passedScore}/${fullTotal}) at natapos ang lahat ng limang modyul!`;
    $('reward').textContent = '🏅 ⭐ 🎁 Badge ng Pagbasa!';
    $('resultContinue').textContent = state.mod < MODULES.length ? '🗺️ Bumalik sa Mapa (Buksan ang Susunod)' : '🏆 Tingnan ang Lahat ng Resulta';
  } else {
    playSfx('wrong');
    $('resultTrophy').textContent = '🌱';
    $('resultMessage').textContent = 'Subukang muli, kaya mo yan! Babalikan natin ang mga tanong na hindi mo pa nasagot nang tama.';
    $('reward').textContent = '✨ Kaya mo yan! Kailangan ng 80% mastery.';
    $('resultContinue').textContent = '🔄 Subukang Muli';
  }

  show('result');
}

function continueAdventure() {
  playSfx('click');
  if (!state.lastRecord) return show('map');
  if (state.lastRecord.pct < 80) {
    retryModule();
    return;
  }
  if (state.lastRecord.module < MODULES.length) {
    show('map');
  } else {
    openRecords();
  }
}

function retryModule() {
  const mastered = new Set();
  userData().attempts.filter(a => Number(a.module) === state.mod).forEach(a => {
    (a.answers || []).forEach(v => { if (v.firstCorrect || v.afterHint) mastered.add(v.original); });
  });
  state.retryOnly = MODULES[state.mod - 1].questions.filter(q => !mastered.has(q.original)).map(q => q.original);
  if (!state.retryOnly.length) state.retryOnly = MODULES[state.mod - 1].questions.map(q => q.original);
  state.inActiveQuiz = false;
  beginQuiz();
}

function updateCertificateButtons() {
  const b = $('certificateBtn');
  if (b) {
    const ok = !!state.lastRecord && passedModule(state.lastRecord.module);
    b.hidden = !ok;
    b.disabled = !ok;
  }
  const all = $('allCertificateBtn');
  if (all) {
    const done = allModulesPassed();
    all.hidden = !done;
    all.disabled = !done;
  }
}

/* --- Student Records --- */
function openRecords() {
  if (!state.learner) { show('login'); return; }
  state.recordsOrigin = document.querySelector('.screen.active')?.id || 'result';
  show('records');
}

function backFromRecords() {
  show(state.recordsOrigin === 'records' ? 'result' : state.recordsOrigin);
}

function renderRecords() {
  updateCertificateButtons();
  $('completionMessage').hidden = !(state.learner && allModulesPassed());
  if (!state.learner) { show('login'); return; }
  const d = userData();
  const box = $('recordsTable');
  box.replaceChildren();
  if (!d.attempts.length) {
    box.textContent = 'Wala pang pagtatangka.';
    return;
  }
  d.attempts.forEach((a, i) => {
    const row = document.createElement('div');
    row.className = 'recordrow';
    const rScore = a.cumulative ?? a.afterHint ?? a.score;
    const rTotal = a.cumulativeTotal || a.total || 10;
    const rPct = Math.round((rScore / rTotal) * 100);
    const badge = rPct >= 80
      ? `<span class="badge-pass">Pasado (${rPct}%)</span>`
      : `<span class="badge-retry">Magsanay Pa (${rPct}%)</span>`;
    row.innerHTML = `
      <div><strong>${i + 1}. Modyul ${Number(a.module)}: ${escapeHtml(a.title)}</strong> · ${escapeHtml(new Date(a.when).toLocaleString('fil-PH'))}</div>
      <div>Iskor: <b>${rScore}/${rTotal}</b> · Minuto: <b>${fmt(a.duration)}</b> ${badge}</div>
    `;
    box.append(row);
  });
}

/* --- Teacher Dashboard (Search, Filters, Clickable Names, Edit/Delete) --- */
function getFilteredTeacherRows() {
  let rows = getAllRecordsForTeacher();
  const rawQuery = ($('teacherSearch')?.value || '').trim().toLowerCase();
  const modFilter = $('teacherModFilter')?.value || 'all';
  const statusFilter = $('teacherStatusFilter')?.value || 'all';

  if (rawQuery) {
    const tokens = rawQuery.split(/\s+/).filter(Boolean);
    rows = rows.filter(r => {
      const genderLabel = r.gender === 'boy' ? 'lalaki boy' : 'babae girl';
      const haystack = `${r.name || ''} ${r.section || ''} modyul ${r.module || ''} ${r.title || ''} ${genderLabel}`.toLowerCase();
      return tokens.every(tok => haystack.includes(tok));
    });
  }
  if (modFilter !== 'all') {
    rows = rows.filter(r => String(r.module) === modFilter);
  }
  if (statusFilter === 'passed') {
    rows = rows.filter(r => r.pct >= 80);
  } else if (statusFilter === 'retry') {
    rows = rows.filter(r => r.pct < 80);
  }
  return rows;
}

function formatWrongPillHtml(record) {
  const info = getMissedQuestionInfo(record);
  if (!record.answers || !record.answers.length) return '';
  if (info.finalWrong.length) {
    return `<span class="wrong-pill">❌ Mali: #${info.finalWrong.join(', #')}</span>`;
  }
  if (info.afterHint.length) {
    return `<span class="hint-pill">💡 May Hint: #${info.afterHint.join(', #')}</span>`;
  }
  return '<span class="clean-pill">✅ Walang mali</span>';
}

function renderTeacher() {
  updateOnlineBadge();
  const box = $('teacherTable');
  const statsBox = $('teacherStats');
  const countBox = $('teacherResultCount');
  box.replaceChildren();

  const allRows = getAllRecordsForTeacher();
  const rows = getFilteredTeacherRows();
  const rawQuery = ($('teacherSearch')?.value || '').trim();

  const uniqueStudents = new Set(rows.map(r => r._studentKey || normalizeStudentKey(r.name, r.section))).size;
  const passedCount = rows.filter(r => r.pct >= 80).length;
  const avgMastery = rows.length ? Math.round(rows.reduce((s, r) => s + (Number(r.pct) || 0), 0) / rows.length) : 0;

  statsBox.innerHTML = `
    <div><strong>${uniqueStudents}</strong><small>Bilang ng Mag-aaral</small></div>
    <div><strong>${rows.length}</strong><small>Kabuoang Pagtatangka</small></div>
    <div><strong>${passedCount}</strong><small>Pasado (≥80%)</small></div>
    <div><strong>${avgMastery}%</strong><small>Average Mastery</small></div>
  `;

  if (countBox) {
    countBox.textContent = allRows.length
      ? `Nagpapakita ng ${rows.length} sa ${allRows.length} pagtatangka (${uniqueStudents} mag-aaral).`
      : '';
  }

  if (!rows.length) {
    box.innerHTML = rawQuery || ($('teacherModFilter')?.value !== 'all') || ($('teacherStatusFilter')?.value !== 'all')
      ? `<p class="muted empty-state">Walang nahanap na tala para sa "${escapeHtml(rawQuery || 'napiling filter')}".</p>`
      : '<p class="muted empty-state">Wala pang naitalang pagtatangka mula sa mga mag-aaral.</p>';
    return;
  }

  rows.forEach((a, i) => {
    const studentKey = a._studentKey || normalizeStudentKey(a.name, a.section);
    const r = document.createElement('div');
    r.className = 'recordrow';
    const badge = a.pct >= 80
      ? `<span class="badge-pass">Pasado (${a.pct}%)</span>`
      : `<span class="badge-retry">Magsanay Pa (${a.pct}%)</span>`;
    const genderIcon = a.gender === 'boy' ? '👦' : '👧';

    r.innerHTML = `
      <div class="recordrow-main">
        <div>
          <span>${i + 1}. ${genderIcon}</span>
          <button type="button" class="student-link-btn" data-open-student="${escapeHtml(studentKey)}" title="I-click upang makita ang lahat ng sagot at maling numero">${escapeHtml(a.name)}</button>
          <span class="muted">(${escapeHtml(a.section)})</span> ·
          <b>Modyul ${Number(a.module)}: ${escapeHtml(a.title)}</b>
        </div>
        <div class="recordrow-meta">
          <span>Unang Subok: <b>${a.score}/${a.total}</b></span> ·
          <span>Pinal: <b>${a.cumulative ?? a.afterHint}/${a.cumulativeTotal || a.total}</b></span> ·
          <span>Minuto: <b>${fmt(a.duration)}</b></span> ·
          <span class="muted">${escapeHtml(new Date(a.when).toLocaleString('fil-PH'))}</span>
          ${badge}
          ${formatWrongPillHtml(a)}
        </div>
      </div>
      <div class="row-actions">
        <button type="button" class="btn-mini" data-open-student="${escapeHtml(studentKey)}">👁️ Detalye</button>
        <button type="button" class="btn-mini" data-edit-record="${escapeHtml(a.id)}">✏️ Edit</button>
        <button type="button" class="btn-mini btn-mini-danger" data-delete-record="${escapeHtml(a.id)}">🗑️ Delete</button>
      </div>
    `;
    box.append(r);
  });
}

/* --- Student Response Detail Page --- */
function openStudentDetail(studentKey) {
  playSfx('click');
  state.selectedStudentKey = studentKey;
  show('studentDetail');
}

function getChoiceText(modNum, originalNum, letter) {
  if (!letter) return '—';
  const m = MODULES[Number(modNum) - 1];
  const q = m?.questions?.find(item => item.original === Number(originalNum));
  const choice = q?.choices?.find(c => c.letter === letter);
  return choice ? `${letter}. ${choice.text}` : letter;
}

function renderStudentDetail() {
  const key = state.selectedStudentKey;
  const allRows = getAllRecordsForTeacher().filter(r => (r._studentKey || normalizeStudentKey(r.name, r.section)) === key);
  if (!allRows.length) {
    show('teacher');
    return;
  }

  const latest = allRows[0];
  const passedMods = new Set(allRows.filter(r => r.pct >= 80).map(r => Number(r.module)));
  const avgPct = Math.round(allRows.reduce((s, r) => s + (Number(r.pct) || 0), 0) / allRows.length);
  const genderText = latest.gender === 'boy' ? '👦 Lalaki' : '👧 Babae';

  $('detailStudentName').textContent = latest.name;
  $('detailStudentMeta').textContent = `${latest.section} · ${genderText}`;

  $('detailStats').innerHTML = `
    <div><strong>${passedMods.size}/${MODULES.length}</strong><small>Modyul na Pasado</small></div>
    <div><strong>${allRows.length}</strong><small>Kabuoang Pagtatangka</small></div>
    <div><strong>${avgPct}%</strong><small>Average Mastery</small></div>
  `;

  const container = $('detailAttempts');
  container.replaceChildren();

  allRows.forEach((rec, idx) => {
    const info = getMissedQuestionInfo(rec);
    const modObj = MODULES[Number(rec.module) - 1];
    const badge = rec.pct >= 80
      ? `<span class="badge-pass">Pasado (${rec.pct}%)</span>`
      : `<span class="badge-retry">Magsanay Pa (${rec.pct}%)</span>`;

    const missedFinalText = info.finalWrong.length
      ? `<span class="wrong-pill">❌ Nagkamali sa Tanong #: ${info.finalWrong.join(', ')}</span>`
      : '<span class="clean-pill">✅ Walang mali sa pinal na sagot</span>';
    const missedFirstText = info.firstTryWrong.length
      ? `<span class="hint-pill">⚠️ Mali sa 1st Try #: ${info.firstTryWrong.join(', ')}</span>`
      : '';
    const hintText = info.afterHint.length
      ? `<span class="hint-pill">💡 Tama matapos ang Hint #: ${info.afterHint.join(', ')}</span>`
      : '';

    const ansByNum = new Map((rec.answers || []).map(a => [Number(a.original), a]));
    const rowsHtml = (modObj?.questions || []).map(q => {
      const a = ansByNum.get(q.original);
      const correctOpt = q.choices.find(c => c.correct);
      const correctLabel = correctOpt ? `${correctOpt.letter}. ${correctOpt.text}` : '—';
      const plainQ = q.question.replace(/<[^>]+>/g, '');

      if (!a) {
        return `
          <tr>
            <td><b>#${q.original}</b></td>
            <td>${escapeHtml(q.competency)}</td>
            <td>${escapeHtml(plainQ)}</td>
            <td>—</td>
            <td>—</td>
            <td>${escapeHtml(correctLabel)}</td>
            <td><span class="muted">Hindi kasama sa retry</span></td>
          </tr>
        `;
      }

      const rowCls = a.firstCorrect ? 'item-row-correct' : a.afterHint ? 'item-row-hint' : 'item-row-wrong';
      const statusHtml = a.firstCorrect
        ? '<span class="badge-pass">✅ Tama (1st Try)</span>'
        : a.afterHint
          ? '<span class="hint-pill">💡 Tama (May Hint)</span>'
          : '<span class="wrong-pill">❌ Mali</span>';

      const firstAnsText = a.firstChoice ? getChoiceText(rec.module, q.original, a.firstChoice) : (a.firstCorrect ? correctLabel : 'Mali (walang detalye)');
      const secondAnsText = a.secondChoice ? getChoiceText(rec.module, q.original, a.secondChoice) : '—';

      return `
        <tr class="${rowCls}">
          <td><b>#${q.original}</b></td>
          <td>${escapeHtml(q.competency)}</td>
          <td>${escapeHtml(plainQ)}</td>
          <td>${escapeHtml(firstAnsText)}</td>
          <td>${escapeHtml(secondAnsText)}</td>
          <td>${escapeHtml(correctLabel)}</td>
          <td>${statusHtml}</td>
        </tr>
      `;
    }).join('');

    const card = document.createElement('article');
    card.className = 'attempt-card';
    card.innerHTML = `
      <div class="attempt-card-head">
        <div>
          <h3>Pagtatangka #${allRows.length - idx} · Modyul ${Number(rec.module)}: ${escapeHtml(rec.title)}</h3>
          <span class="muted">${escapeHtml(new Date(rec.when).toLocaleString('fil-PH'))}${rec.retry ? ' · Retry Attempt' : ''}</span>
        </div>
        <div class="row-actions">
          ${badge}
          <button type="button" class="btn-mini" data-edit-record="${escapeHtml(rec.id)}">✏️ Edit</button>
          <button type="button" class="btn-mini btn-mini-danger" data-delete-record="${escapeHtml(rec.id)}">🗑️ Delete</button>
        </div>
      </div>

      <div class="attempt-summary-bar">
        <span>Unang Subok: <b>${rec.score}/${rec.total}</b></span> ·
        <span>Pinal na Iskor: <b>${rec.cumulative ?? rec.afterHint}/${rec.cumulativeTotal || rec.total}</b></span> ·
        <span>Minuto: <b>${fmt(rec.duration)}</b></span>
        ${missedFinalText}
        ${missedFirstText}
        ${hintText}
      </div>

      <div class="item-table-wrap">
        <table class="item-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Kasanayan</th>
              <th>Tanong</th>
              <th>Unang Sagot</th>
              <th>Ikalawang Sagot</th>
              <th>Tamang Sagot</th>
              <th>Resulta</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
    container.append(card);
  });
}

/* --- Edit & Delete Modals / Actions --- */
function openEditStudentModal(studentKey) {
  const rows = getAllRecordsForTeacher().filter(r => (r._studentKey || normalizeStudentKey(r.name, r.section)) === studentKey);
  if (!rows.length) return;
  const latest = rows[0];
  state.editContext = { mode: 'student', studentKey };

  $('editModalTitle').textContent = '✏️ I-edit ang Impormasyon ng Mag-aaral';
  $('editModalSubtitle').textContent = `Ia-update nito ang lahat ng ${rows.length} pagtatangka ni ${latest.name}.`;
  $('editNameInput').value = latest.name || '';
  $('editSectionInput').value = latest.section || '';
  $('editGenderInput').value = latest.gender || 'girl';
  $('editScoreFields').hidden = true;
  $('editRecordModal').classList.add('open');
}

function openEditAttemptModal(recordId) {
  const found = findRecordById(recordId);
  if (!found) return;
  const rec = found.record;
  state.editContext = { mode: 'record', recordId, studentKey: found.studentKey };

  $('editModalTitle').textContent = `✏️ I-edit ang Pagtatangka (Modyul ${rec.module})`;
  $('editModalSubtitle').textContent = `${rec.title} · ${new Date(rec.when).toLocaleString('fil-PH')}`;
  $('editNameInput').value = rec.name || '';
  $('editSectionInput').value = rec.section || '';
  $('editGenderInput').value = rec.gender || 'girl';
  $('editFirstScoreInput').value = rec.score ?? 0;
  $('editFinalScoreInput').value = rec.cumulative ?? rec.afterHint ?? rec.score ?? 0;
  $('editTotalInput').value = rec.cumulativeTotal || rec.total || 10;
  $('editScoreFields').hidden = false;
  $('editRecordModal').classList.add('open');
}

function closeEditModal() {
  state.editContext = null;
  $('editRecordModal').classList.remove('open');
}

function saveEditModal() {
  if (!state.editContext) return;
  const name = $('editNameInput').value.trim();
  const section = $('editSectionInput').value.trim();
  const gender = $('editGenderInput').value || 'girl';

  if (!name || !section) {
    playSfx('wrong');
    alert('Kailangan ang buong pangalan at baitang/seksiyon.');
    return;
  }

  if (state.editContext.mode === 'student') {
    const newKey = updateStudentProfile(state.editContext.studentKey, { name, section, gender });
    if (newKey && state.selectedStudentKey === state.editContext.studentKey) {
      state.selectedStudentKey = newKey;
    }
  } else {
    const total = Math.max(1, Number($('editTotalInput').value) || 10);
    const score = Math.max(0, Number($('editFirstScoreInput').value) || 0);
    const finalScore = Math.max(0, Number($('editFinalScoreInput').value) || 0);
    const res = updateAttemptRecord(state.editContext.recordId, { name, section, gender, score, finalScore, total });
    if (res && $('studentDetail').classList.contains('active')) {
      const stillHasOld = getAllRecordsForTeacher().some(r => r._studentKey === state.selectedStudentKey);
      if (!stillHasOld) state.selectedStudentKey = res.newKey;
    }
  }

  playSfx('correct');
  closeEditModal();
  if ($('studentDetail').classList.contains('active')) renderStudentDetail();
  else renderTeacher();
}

function handleDeleteRecord(recordId) {
  if (!confirm('Sigurado ka bang nais mong burahin ang pagtatangkang ito?')) return;
  deleteAttemptRecord(recordId);
  playSfx('click');
  if ($('studentDetail').classList.contains('active')) renderStudentDetail();
  else renderTeacher();
}

function handleDeleteCurrentStudent() {
  if (!state.selectedStudentKey) return;
  const name = $('detailStudentName')?.textContent || 'mag-aaral na ito';
  if (!confirm(`Sigurado ka bang nais mong burahin ang LAHAT ng tala ni ${name}?`)) return;
  deleteStudentRecords(state.selectedStudentKey);
  state.selectedStudentKey = null;
  playSfx('click');
  show('teacher');
}

/* --- Excel (CSV) Export & Offline JSON Backup/Merge --- */
function csvCell(value) {
  let s = String(value ?? '');
  // Guard against Excel formula injection on user-supplied text
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}

function formatItemCell(ans) {
  if (!ans) return '—';
  if (ans.firstCorrect) return ans.firstChoice ? `Tama (${ans.firstChoice})` : 'Tama';
  if (ans.afterHint) {
    return ans.firstChoice && ans.secondChoice
      ? `Hint (${ans.firstChoice}->${ans.secondChoice})`
      : 'Tama (Hint)';
  }
  if (ans.firstChoice) {
    const tries = ans.secondChoice ? `${ans.firstChoice}/${ans.secondChoice}` : ans.firstChoice;
    return ans.correctChoice ? `Mali (${tries}; Tama: ${ans.correctChoice})` : `Mali (${tries})`;
  }
  return 'Mali';
}

function buildCSV(rows) {
  const header = [
    'Pangalan',
    'Baitang at Seksiyon',
    'Kasarian',
    'Modyul',
    'Pamagat',
    'Unang Subok',
    'Tama Matapos ang Hint',
    'Pinal na Iskor',
    'Kabuoang Tanong',
    'Mastery (%)',
    'Status',
    'Minuto ng Pagsagot',
    'Mga Maling Numero (1st Try)',
    'Mga Maling Numero (Pinal)',
    'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10',
    'Petsa at Oras'
  ];

  const lines = [header];
  rows.forEach(a => {
    const info = getMissedQuestionInfo(a);
    const ansByNum = new Map((a.answers || []).map(x => [Number(x.original), x]));
    const itemCols = Array.from({ length: 10 }, (_, idx) => formatItemCell(ansByNum.get(idx + 1)));
    lines.push([
      a.name,
      a.section,
      a.gender === 'boy' ? 'Lalaki' : 'Babae',
      a.module,
      a.title,
      a.score,
      a.afterHint ?? a.score,
      a.cumulative ?? a.afterHint ?? a.score,
      a.cumulativeTotal || a.total || 10,
      a.pct,
      a.pct >= 80 ? 'Pasado' : 'Magsanay Pa',
      fmt(a.duration),
      info.firstTryWrong.length ? info.firstTryWrong.join('; ') : 'Wala',
      info.finalWrong.length ? info.finalWrong.join('; ') : 'Wala',
      ...itemCols,
      new Date(a.when).toLocaleString('fil-PH')
    ]);
  });

  return '\uFEFF' + lines.map(r => r.map(csvCell).join(',')).join('\n');
}

function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function exportCSV(customRows, customFilename) {
  const rows = customRows || getFilteredTeacherRows();
  if (!rows.length) {
    alert('Walang tala na maaaring i-export.');
    return;
  }
  const csv = buildCSV(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  downloadBlob(blob, customFilename || 'KAWIL_Tala_ng_Mga_Mag-aaral.csv');
}

function exportCurrentStudentCSV() {
  if (!state.selectedStudentKey) return;
  const rows = getAllRecordsForTeacher().filter(r => (r._studentKey || normalizeStudentKey(r.name, r.section)) === state.selectedStudentKey);
  if (!rows.length) return;
  const safeName = (rows[0].name || 'Mag-aaral').replace(/[^A-Za-z0-9_-]+/g, '_');
  exportCSV(rows, `KAWIL_${safeName}_Resulta.csv`);
}

function backupRecordsJSON() {
  const payload = {
    app: 'KAWIL Reading Adventure',
    exportedAt: new Date().toISOString(),
    records: getAllRecordsForTeacher()
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  downloadBlob(blob, `KAWIL_Backup_${new Date().toISOString().slice(0, 10)}.json`);
}

function importRecordsJSON(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const parsed = JSON.parse(ev.target.result);
      const added = mergeImportedStore(parsed);
      playSfx('unlock');
      renderTeacher();
      alert(`Matagumpay na na-import ang ${added} bagong pagtatangka!`);
    } catch (err) {
      playSfx('wrong');
      alert('Hindi mabasa ang JSON backup file. Siguraduhing mula ito sa K.A.W.I.L. Backup.');
    }
    e.target.value = '';
  };
  reader.readAsText(file);
}

function clearDemoRecords() {
  if (confirm('Sigurado ka bang nais mong burahin ang lahat ng naitalang resulta sa device na ito?')) {
    localStorage.removeItem(STORE);
    localStorage.removeItem(CLOUD_STORE);
    renderTeacher();
  }
}

/* --- Event Binding & Initialization --- */
function handleTableRowActionClick(e) {
  const openBtn = e.target.closest?.('[data-open-student]');
  if (openBtn) {
    openStudentDetail(openBtn.dataset.openStudent);
    return;
  }
  const editBtn = e.target.closest?.('[data-edit-record]');
  if (editBtn) {
    openEditAttemptModal(editBtn.dataset.editRecord);
    return;
  }
  const delBtn = e.target.closest?.('[data-delete-record]');
  if (delBtn) {
    handleDeleteRecord(delBtn.dataset.deleteRecord);
  }
}

function bindEvents() {
  window.addEventListener('resize', detectDeviceMode);
  window.addEventListener('online', updateOnlineBadge);
  window.addEventListener('offline', updateOnlineBadge);

  // Header toolbar
  $('openAssetModalBtn').addEventListener('click', openAssetModal);
  $('musicBtn').addEventListener('click', toggleMusic);
  $('sfxBtn').addEventListener('click', toggleSfx);
  $('headerRecordsBtn').addEventListener('click', openRecords);
  $('logoutBtn').addEventListener('click', logout);

  // Login screen
  $('studentTab').addEventListener('click', () => setRole('student'));
  $('teacherTab').addEventListener('click', () => setRole('teacher'));
  $('girlBtn').addEventListener('click', () => setGender('girl'));
  $('boyBtn').addEventListener('click', () => setGender('boy'));
  $('startStudentBtn').addEventListener('click', startStudent);
  $('teacherPass').addEventListener('keydown', (e) => { if (e.key === 'Enter') loginTeacher(); });
  $('loginTeacherBtn').addEventListener('click', loginTeacher);
  $('toggleBalloonBtn').addEventListener('click', toggleIntroBalloon);

  // Story screen (including tap-any-word read-aloud)
  $('storyBackBtn').addEventListener('click', () => { state.inActiveQuiz = false; show('map'); });
  $('playAudioBtn').addEventListener('click', toggleStoryAudio);
  $('stopAudioBtn').addEventListener('click', stopStoryAudio);
  document.querySelectorAll('.speed-btn').forEach(btn => {
    btn.addEventListener('click', () => setAudioSpeed(Number(btn.dataset.rate), btn));
  });
  $('recordingInput').addEventListener('change', loadRecording);
  $('storyText').addEventListener('click', (e) => {
    const wordEl = e.target.closest?.('.story-word');
    if (wordEl) speakOrSeekWord(Number(wordEl.dataset.widx));
  });
  $('beginQuizBtn').addEventListener('click', beginQuiz);

  // Quiz screen
  $('quizBackBtn').addEventListener('click', backToStoryFromQuiz);
  $('previous').addEventListener('click', previousQuestion);
  $('next').addEventListener('click', advance);

  // Result & Records screens
  $('certificateBtn').addEventListener('click', savePNG);
  $('resultRecordsBtn').addEventListener('click', openRecords);
  $('resultContinue').addEventListener('click', continueAdventure);
  $('recordsBackBtn').addEventListener('click', backFromRecords);
  $('allCertificateBtn').addEventListener('click', saveAllCertificate);
  $('recordsMapBtn').addEventListener('click', () => show('map'));

  // Teacher dashboard & Student Detail page
  $('teacherBackBtn').addEventListener('click', () => show('login'));
  $('exportCsvBtn').addEventListener('click', () => exportCSV());
  $('backupJsonBtn').addEventListener('click', backupRecordsJSON);
  $('importJsonInput').addEventListener('change', importRecordsJSON);
  $('clearRecordsBtn').addEventListener('click', clearDemoRecords);
  $('teacherSearch').addEventListener('input', renderTeacher);
  $('teacherModFilter').addEventListener('change', renderTeacher);
  $('teacherStatusFilter').addEventListener('change', renderTeacher);
  $('teacherTable').addEventListener('click', handleTableRowActionClick);

  $('studentDetailBackBtn').addEventListener('click', () => show('teacher'));
  $('detailEditStudentBtn').addEventListener('click', () => openEditStudentModal(state.selectedStudentKey));
  $('detailExportCsvBtn').addEventListener('click', exportCurrentStudentCSV);
  $('detailDeleteStudentBtn').addEventListener('click', handleDeleteCurrentStudent);
  $('detailAttempts').addEventListener('click', handleTableRowActionClick);

  // Edit modal
  $('cancelEditBtn').addEventListener('click', closeEditModal);
  $('saveEditBtn').addEventListener('click', saveEditModal);

  // Practice modal
  $('startPracticeBtn').addEventListener('click', startOptionalPractice);
  $('closePracticeBtn').addEventListener('click', closePracticeModal);

  // Asset modal
  $('batchAssetsInput').addEventListener('change', loadCustomAssetsBatch);
  document.querySelectorAll('input[data-asset-key]').forEach(input => {
    input.addEventListener('change', (e) => loadSingleAsset(input.dataset.assetKey, e));
  });
  $('resetAssetsBtn').addEventListener('click', resetCustomAssets);
  $('closeAssetModalBtn').addEventListener('click', closeAssetModal);
}

function registerOfflineWorker() {
  if (
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    typeof location !== 'undefined' &&
    (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')
  ) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

detectDeviceMode();
updateOnlineBadge();
initImageFallbacks();
loadSavedAssetsFromStorage();
applyAllCustomAssets();
bindEvents();
registerOfflineWorker();
