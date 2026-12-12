/* =========================================================================
   ASSET PATHS, CUSTOM UPLOAD STORAGE & SVG FALLBACKS
   ========================================================================= */
const ASSET_STORAGE_KEY = 'kawil_saved_assets_v2';
let CUSTOM_ASSETS = {};

const ASSET_PATHS = {
  guide: 'assets/images/guide.jpg',
  correct: 'assets/images/correct.jpg',
  hint: 'assets/images/hint.jpg',
  instruction: 'assets/images/instruction.jpg',
  intro: 'assets/images/intro.jpg',
  retry: 'assets/images/retry.jpg',
  poster: 'assets/images/poster.jpg',
  map: 'assets/images/map.jpg'
};

function loadSavedAssetsFromStorage() {
  try {
    const raw = localStorage.getItem(ASSET_STORAGE_KEY);
    if (raw) {
      CUSTOM_ASSETS = JSON.parse(raw) || {};
    }
  } catch (e) {
    CUSTOM_ASSETS = {};
  }
}

function saveAssetsToStorage() {
  try {
    localStorage.setItem(ASSET_STORAGE_KEY, JSON.stringify(CUSTOM_ASSETS));
  } catch (e) {
    console.warn('Storage limit reached, keeping in active session memory.');
  }
}

function compressImageFile(file, maxDim = 900, quality = 0.85) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const isPng = file.type === 'image/png';
        const dataUrl = isPng
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = () => resolve(ev.target.result);
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function applyAllCustomAssets() {
  if (CUSTOM_ASSETS.poster) {
    $('login').style.backgroundImage = `linear-gradient(90deg,rgba(255,250,246,.92) 0%,rgba(255,250,246,.82) 50%,rgba(255,250,246,.35) 100%), url('${CUSTOM_ASSETS.poster}')`;
  }
  if (CUSTOM_ASSETS.guide) {
    $('heroGuideImg').src = CUSTOM_ASSETS.guide;
  }
  if (CUSTOM_ASSETS.map) {
    $('adventureMapBox').style.backgroundImage = `linear-gradient(rgba(168,231,255,.2),rgba(139,203,211,.2)), url('${CUSTOM_ASSETS.map}')`;
  }
  const currentMood = $('guideReactionImage')?.dataset.mood || 'instruction';
  setGuideMood(currentMood);
  updateAssetStatusLabels();
}

function updateAssetStatusLabels() {
  ['guide', 'poster', 'map', 'instruction', 'hint', 'correct', 'retry'].forEach(key => {
    const el = $('status-' + key);
    if (el) {
      const saved = !!CUSTOM_ASSETS[key];
      el.textContent = saved ? '✅ Naka-save na' : 'Default / Folder';
      el.classList.toggle('is-saved', saved);
    }
  });
}

function openAssetModal() {
  playSfx('click');
  updateAssetStatusLabels();
  $('assetModal').classList.add('open');
}

function closeAssetModal() {
  playSfx('click');
  $('assetModal').classList.remove('open');
}

async function loadSingleAsset(key, e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const maxDim = (key === 'poster' || key === 'map') ? 1200 : 750;
  const compressed = await compressImageFile(file, maxDim, 0.85);
  CUSTOM_ASSETS[key] = compressed;
  saveAssetsToStorage();
  applyAllCustomAssets();
  playSfx('correct');
}

async function loadCustomAssetsBatch(e) {
  const files = Array.from(e.target.files || []);
  if (!files.length) return;
  let count = 0;
  for (const file of files) {
    const name = file.name.toLowerCase();
    let key = null;
    if (name.includes('poster')) key = 'poster';
    else if (name.startsWith('guide')) key = 'guide';
    else if (name.includes('map')) key = 'map';
    else if (name.includes('instruction')) key = 'instruction';
    else if (name.includes('hint')) key = 'hint';
    else if (name.includes('correct')) key = 'correct';
    else if (name.includes('wrong') || name.includes('retry')) key = 'retry';

    if (key) {
      const maxDim = (key === 'poster' || key === 'map') ? 1200 : 750;
      CUSTOM_ASSETS[key] = await compressImageFile(file, maxDim, 0.85);
      count++;
    }
  }
  saveAssetsToStorage();
  applyAllCustomAssets();
  playSfx('unlock');
  alert(`Matagumpay na na-save ang ${count} larawan!`);
}

function resetCustomAssets() {
  if (!confirm('I-reset lahat ng na-upload na larawan?')) return;
  CUSTOM_ASSETS = {};
  localStorage.removeItem(ASSET_STORAGE_KEY);
  $('login').style.backgroundImage = '';
  $('heroGuideImg').src = ASSET_PATHS.guide;
  $('adventureMapBox').style.backgroundImage = '';
  setGuideMood('instruction');
  updateAssetStatusLabels();
}

function getFallbackSVG(type) {
  const configs = {
    guide: { bg: '#fff5f8', border: '#d65f91', title: 'Binibining Camille', msg: 'I-click ang "🖼️ Mga Larawan" sa itaas upang mag-upload.' },
    instruction: { bg: '#effaff', border: '#2b7cd3', title: '📖 Panuto', msg: 'Basahing mabuti ang teksto at piliin ang letra ng tamang sagot.' },
    hint: { bg: '#fff6db', border: '#e09f24', title: '💡 Gabay', msg: 'Balikan ang teksto upang mahanap ang pahiwatig.' },
    correct: { bg: '#e8fbea', border: '#2e9e5b', title: '🌟 Mahusay!', msg: 'Tama ang iyong sagot! Ipagpatuloy ang galing!' },
    retry: { bg: '#ffeff3', border: '#d65f91', title: '💗 Subukan Muli', msg: 'Ayos lang kung nagkamali. Balikan ang teksto!' }
  };
  const cfg = configs[type] || configs.instruction;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="340" viewBox="0 0 320 340">
    <rect width="320" height="340" rx="24" fill="${cfg.bg}" stroke="${cfg.border}" stroke-width="4"/>
    <rect x="20" y="20" width="280" height="105" rx="18" fill="#ffffff" stroke="${cfg.border}" stroke-width="2.5"/>
    <text x="160" y="52" font-family="sans-serif" font-size="16" font-weight="bold" fill="${cfg.border}" text-anchor="middle">${cfg.title}</text>
    <foreignObject x="30" y="60" width="260" height="60">
      <div xmlns="http://www.w3.org/1999/xhtml" style="font-family:sans-serif;font-size:12px;color:#2c423b;text-align:center;line-height:1.35">${cfg.msg}</div>
    </foreignObject>
    <circle cx="160" cy="195" r="42" fill="#f7d3ba"/>
    <path d="M118 195 Q118 145 160 145 Q202 145 202 195 L208 250 Q160 262 112 250 Z" fill="#5c3a21"/>
    <circle cx="160" cy="195" r="38" fill="#fadbc6"/>
    <circle cx="147" cy="190" r="3.5" fill="#2c221e"/>
    <circle cx="173" cy="190" r="3.5" fill="#2c221e"/>
    <path d="M150 208 Q160 218 170 208" fill="none" stroke="#c94a6a" stroke-width="3" stroke-linecap="round"/>
    <path d="M100 340 L114 265 Q160 250 206 265 L220 340 Z" fill="#1e56a0"/>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function handleImgFallback(imgEl, type) {
  if (CUSTOM_ASSETS[type]) {
    imgEl.src = CUSTOM_ASSETS[type];
    return;
  }
  imgEl.onerror = null;
  imgEl.src = getFallbackSVG(type);
}

function setGuideMood(mood) {
  const picture = $('guideReactionImage');
  if (!picture) return;
  const changed = picture.dataset.mood !== mood;
  picture.dataset.mood = mood;
  picture.onerror = () => handleImgFallback(picture, mood);
  picture.src = CUSTOM_ASSETS[mood] || ASSET_PATHS[mood] || ASSET_PATHS.instruction;
  if (changed && picture.classList) {
    picture.classList.remove('mood-pop');
    void picture.offsetWidth;
    picture.classList.add('mood-pop');
  }
}

function initImageFallbacks() {
  const heroImg = $('heroGuideImg');
  if (heroImg) {
    heroImg.addEventListener('error', () => handleImgFallback(heroImg, 'guide'));
    // Catch images that already failed before defer scripts ran
    if (heroImg.complete && heroImg.naturalWidth === 0) {
      handleImgFallback(heroImg, 'guide');
    }
  }
  const reactionImg = $('guideReactionImage');
  if (reactionImg && reactionImg.complete && reactionImg.naturalWidth === 0) {
    handleImgFallback(reactionImg, reactionImg.dataset.mood || 'instruction');
  }
}
