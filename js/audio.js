/* =========================================================================
   SOUND EFFECTS, BACKGROUND MUSIC & SMART STORY AUDIO PLAYER
   ========================================================================= */
let music = false;
let sfxEnabled = true;
let audioCtx = null;
let musicTimer = null;

let currentPlaybackRate = 1;
const customRecordingUrls = {};
let highlightTimer = null;
let isPlayingAudio = false;
let isPausedAudio = false;
let activeAudioMode = null; // 'mp3' | 'tts' | null
let lastHighlightedIdx = -1;

function ensureAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function playSfx(type) {
  if (!sfxEnabled) return;
  try {
    ensureAudioCtx();
    const now = audioCtx.currentTime;

    if (type === 'click') {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain).connect(audioCtx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.07);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (type === 'correct') {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain).connect(audioCtx.destination);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.09);
      osc.frequency.setValueAtTime(783.99, now + 0.18);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.start(now);
      osc.stop(now + 0.36);
    } else if (type === 'streak') {
      const notes = [587.33, 739.99, 880, 1174.66];
      notes.forEach((freq, i) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, now + i * 0.07);
        g.gain.setValueAtTime(0.13, now + i * 0.07);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.28);
        o.connect(g).connect(audioCtx.destination);
        o.start(now + i * 0.07);
        o.stop(now + i * 0.07 + 0.29);
      });
    } else if (type === 'wrong') {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain).connect(audioCtx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.linearRampToValueAtTime(240, now + 0.22);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.24);
    } else if (type === 'unlock' || type === 'fanfare') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, now + i * 0.1);
        g.gain.setValueAtTime(0.12, now + i * 0.1);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.32);
        o.connect(g).connect(audioCtx.destination);
        o.start(now + i * 0.1);
        o.stop(now + i * 0.1 + 0.33);
      });
    }
  } catch (e) {}
}

function toggleSfx() {
  sfxEnabled = !sfxEnabled;
  $('sfxBtn').textContent = sfxEnabled ? '🔊 Tunog: Bukas' : '🔇 Tunog: Patay';
  if (sfxEnabled) playSfx('click');
}

function toggleMusic() {
  music = !music;
  $('musicBtn').textContent = music ? '♫ Musika: Bukas' : '♫ Musika: Patay';
  if (!music) {
    if (musicTimer) clearInterval(musicTimer);
    return;
  }
  try {
    ensureAudioCtx();
    const notes = [261.63, 329.63, 392.0, 329.63, 293.66, 349.23, 440.0, 349.23];
    let k = 0;
    const playNote = () => {
      if (!music) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = notes[k++ % notes.length];
      gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.04, audioCtx.currentTime + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.45);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.48);
    };
    playNote();
    musicTimer = setInterval(playNote, 630);
  } catch (e) {
    music = false;
    $('musicBtn').textContent = '♫ Musika: Patay';
  }
}

/* --- Word Cadence Helpers for MP3 & TTS Highlight Sync --- */
function getStoryWords() {
  return Array.from(document.querySelectorAll('.story-word'));
}

function buildWordTimingProfile(words) {
  const weights = words.map(el => {
    const t = el.textContent || '';
    const base = Math.max(2, t.replace(/[^A-Za-zÀ-ÿ0-9]/g, '').length);
    const pause = /[.!?]["”’)]*$/.test(t) ? 7 : /[,;:—–-]["”’)]*$/.test(t) ? 3.5 : 0;
    return base + pause;
  });
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  let acc = 0;
  return weights.map(w => {
    const start = acc / total;
    acc += w;
    return { start, end: acc / total };
  });
}

function buildStorySpeechMap(words) {
  const parts = [];
  const offsets = [];
  let cursor = 0;
  words.forEach((el, i) => {
    const t = (el.textContent || '').trim();
    offsets.push({ start: cursor, end: cursor + t.length, idx: i });
    parts.push(t);
    cursor += t.length + 1;
  });
  return { fullText: parts.join(' '), offsets };
}

function pickFilipinoVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  return (
    voices.find(v => /^(fil|tl)(-PH)?$/i.test(v.lang)) ||
    voices.find(v => /filipino|tagalog/i.test(v.name)) ||
    null
  );
}

function setupStoryAudio(n) {
  stopStoryAudio();
  const audio = $('storyAudio');
  const defaultPath = `assets/audio/modyul${n}.mp3`;
  const customUrl = customRecordingUrls[n];
  audio.src = customUrl || defaultPath;
  audio.playbackRate = currentPlaybackRate;
  $('audioStatus').textContent = customUrl
    ? '🎧 Handa na ang na-load na MP3 recording'
    : `🎧 Handa na (${defaultPath} o built-in voice reader · I-tap ang salita para marinig)`;
}

function loadRecording(e) {
  const file = e.target.files?.[0];
  if (!file || !state.mod) return;
  if (customRecordingUrls[state.mod]) {
    URL.revokeObjectURL(customRecordingUrls[state.mod]);
  }
  customRecordingUrls[state.mod] = URL.createObjectURL(file);
  const audio = $('storyAudio');
  audio.src = customRecordingUrls[state.mod];
  audio.playbackRate = currentPlaybackRate;
  $('audioStatus').textContent = `🎧 Na-load: ${file.name}`;
  playSfx('correct');
}

function setAudioSpeed(rate, btn) {
  playSfx('click');
  currentPlaybackRate = rate;
  document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const audio = $('storyAudio');
  if (audio) audio.playbackRate = rate;
  if (isPlayingAudio && activeAudioMode === 'tts') {
    stopStoryAudio();
    toggleStoryAudio();
  }
}

function clearWordHighlights() {
  lastHighlightedIdx = -1;
  document.querySelectorAll('.story-word.active-word').forEach(el => el.classList.remove('active-word'));
}

function highlightWordAt(idx) {
  if (idx === lastHighlightedIdx) return;
  clearWordHighlights();
  const el = document.querySelector(`.story-word[data-widx="${idx}"]`);
  if (el) {
    lastHighlightedIdx = idx;
    el.classList.add('active-word');
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function startMp3WordSync(audio, words) {
  const profile = buildWordTimingProfile(words);
  const syncWords = () => {
    if (!isPlayingAudio || isPausedAudio) return;
    if (audio.duration && !isNaN(audio.duration)) {
      const ratio = Math.min(0.9999, Math.max(0, audio.currentTime / audio.duration));
      let targetIdx = profile.findIndex(p => ratio < p.end);
      if (targetIdx === -1) targetIdx = words.length - 1;
      highlightWordAt(targetIdx);
    }
    if (!audio.paused && !audio.ended) {
      highlightTimer = requestAnimationFrame(syncWords);
    }
  };
  highlightTimer = requestAnimationFrame(syncWords);
}

function speakOrSeekWord(wordIdx) {
  const words = getStoryWords();
  const el = words[wordIdx];
  if (!el) return;

  const audio = $('storyAudio');
  // If MP3 recording is loaded with valid duration, jump directly to that word
  if (audio && audio.duration && !isNaN(audio.duration) && audio.readyState >= 1) {
    const profile = buildWordTimingProfile(words);
    const targetTime = (profile[wordIdx]?.start || 0) * audio.duration;
    audio.currentTime = targetTime;
    audio.playbackRate = currentPlaybackRate;
    isPlayingAudio = true;
    isPausedAudio = false;
    activeAudioMode = 'mp3';
    $('playAudioBtn').textContent = '⏸️ I-pause';
    $('stopAudioBtn').hidden = false;
    audio.play().then(() => {
      $('audioStatus').textContent = `🎧 Pinakikinggan ang recording (${currentPlaybackRate}x)...`;
      startMp3WordSync(audio, words);
      audio.onended = () => stopStoryAudio();
    }).catch(() => {});
    return;
  }

  // Otherwise highlight and read just that word aloud via built-in voice
  highlightWordAt(wordIdx);
  if ('speechSynthesis' in window) {
    if (isPlayingAudio) stopStoryAudio();
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(el.textContent.trim());
    utter.lang = 'tl-PH';
    const voice = pickFilipinoVoice();
    if (voice) utter.voice = voice;
    utter.rate = currentPlaybackRate;
    utter.onend = () => clearWordHighlights();
    window.speechSynthesis.speak(utter);
  }
}

function toggleStoryAudio() {
  playSfx('click');
  const audio = $('storyAudio');

  // Handle pause / resume while active
  if (isPlayingAudio && !isPausedAudio) {
    isPausedAudio = true;
    $('playAudioBtn').textContent = '▶️ Ipagpatuloy';
    if (activeAudioMode === 'mp3' && audio) {
      audio.pause();
      if (highlightTimer) cancelAnimationFrame(highlightTimer);
    } else if (activeAudioMode === 'tts' && 'speechSynthesis' in window) {
      window.speechSynthesis.pause();
    }
    $('audioStatus').textContent = '⏸️ Naka-pause ang pagbabasa';
    return;
  }

  if (isPlayingAudio && isPausedAudio) {
    isPausedAudio = false;
    $('playAudioBtn').textContent = '⏸️ I-pause';
    if (activeAudioMode === 'mp3' && audio) {
      audio.play().then(() => {
        $('audioStatus').textContent = `🎧 Pinakikinggan ang recording (${currentPlaybackRate}x)...`;
        startMp3WordSync(audio, getStoryWords());
      }).catch(() => stopStoryAudio());
    } else if (activeAudioMode === 'tts' && 'speechSynthesis' in window) {
      window.speechSynthesis.resume();
      $('audioStatus').textContent = `🗣️ Nagbabasa (${currentPlaybackRate}x)...`;
    }
    return;
  }

  const words = getStoryWords();
  if (!words.length) return;

  isPlayingAudio = true;
  isPausedAudio = false;
  $('playAudioBtn').textContent = '⏸️ I-pause';
  $('stopAudioBtn').hidden = false;

  audio.playbackRate = currentPlaybackRate;
  audio.play().then(() => {
    activeAudioMode = 'mp3';
    $('audioStatus').textContent = `🎧 Pinakikinggan ang recording (${currentPlaybackRate}x)...`;
    startMp3WordSync(audio, words);
    audio.onended = () => stopStoryAudio();
  }).catch(() => {
    activeAudioMode = 'tts';
    $('audioStatus').textContent = `🗣️ Nagbabasa gamit ang built-in voice (${currentPlaybackRate}x)...`;
    let usedBoundary = false;
    let fallbackIdx = 0;

    highlightWordAt(0);
    const msPerWord = Math.round(370 / currentPlaybackRate);
    highlightTimer = setInterval(() => {
      if (!isPlayingAudio || isPausedAudio || usedBoundary) return;
      fallbackIdx++;
      if (fallbackIdx >= words.length) {
        stopStoryAudio();
        return;
      }
      highlightWordAt(fallbackIdx);
    }, msPerWord);

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const { fullText, offsets } = buildStorySpeechMap(words);
      const utter = new SpeechSynthesisUtterance(fullText);
      utter.lang = 'tl-PH';
      const voice = pickFilipinoVoice();
      if (voice) utter.voice = voice;
      utter.rate = currentPlaybackRate;

      utter.onboundary = (ev) => {
        if (!isPlayingAudio || ev.charIndex == null) return;
        if (!usedBoundary) {
          usedBoundary = true;
          if (highlightTimer) {
            clearInterval(highlightTimer);
            highlightTimer = null;
          }
        }
        const hit = offsets.find(o => ev.charIndex >= o.start && ev.charIndex <= o.end + 1)
          || offsets.find(o => o.start >= ev.charIndex);
        if (hit) highlightWordAt(hit.idx);
      };

      utter.onend = () => stopStoryAudio();
      utter.onerror = () => stopStoryAudio();
      window.speechSynthesis.speak(utter);
    }
  });
}

function stopStoryAudio() {
  isPlayingAudio = false;
  isPausedAudio = false;
  activeAudioMode = null;
  const audio = $('storyAudio');
  if (audio) {
    audio.pause();
    try { audio.currentTime = 0; } catch (e) {}
  }
  if (highlightTimer) {
    cancelAnimationFrame(highlightTimer);
    clearInterval(highlightTimer);
    highlightTimer = null;
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  clearWordHighlights();
  if ($('playAudioBtn')) $('playAudioBtn').textContent = '🎧 Pakinggan';
  if ($('stopAudioBtn')) $('stopAudioBtn').hidden = true;
}
