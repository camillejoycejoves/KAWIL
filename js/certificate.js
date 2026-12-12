/* =========================================================================
   WOODEN FOREST ADVENTURE CERTIFICATE & CONFETTI ANIMATION
   ========================================================================= */
function certText(c, text, x, y, font, color = '#2f5948') {
  c.font = font;
  c.fillStyle = color;
  c.textAlign = 'center';
  c.fillText(text, x, y);
}

function drawForestWoodenFrame(c, W, H) {
  const skyGrad = c.createLinearGradient(0, 0, 0, H);
  skyGrad.addColorStop(0, '#5a9c4b');
  skyGrad.addColorStop(0.65, '#3b7338');
  skyGrad.addColorStop(1, '#295729');
  c.fillStyle = skyGrad;
  c.fillRect(0, 0, W, H);

  c.fillStyle = '#33612e';
  for (let x = 20; x < W; x += 95) {
    c.fillRect(x, 0, 26, H);
    c.beginPath();
    c.arc(x + 13, 60, 65, 0, Math.PI * 2);
    c.fill();
  }

  c.fillStyle = '#6c4226';
  c.fillRect(18, 0, 72, H);
  c.fillRect(W - 90, 0, 72, H);
  c.strokeStyle = '#4e2e18';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(42, 0); c.lineTo(42, H);
  c.moveTo(68, 0); c.lineTo(68, H);
  c.moveTo(W - 66, 0); c.lineTo(W - 66, H);
  c.moveTo(W - 40, 0); c.lineTo(W - 40, H);
  c.stroke();

  c.fillStyle = '#4e943a';
  for (let x = 0; x < W; x += 65) {
    c.beginPath();
    c.arc(x + 30, H - 15, 48, Math.PI, 0);
    c.fill();
  }

  const px = 115, py = 72, pw = W - 230, ph = H - 144;
  c.fillStyle = 'rgba(28, 45, 24, 0.35)';
  c.fillRect(px + 10, py + 12, pw, ph);

  const paperGrad = c.createLinearGradient(px, py, px, py + ph);
  paperGrad.addColorStop(0, '#fcf6e6');
  paperGrad.addColorStop(1, '#f4ebd4');
  c.fillStyle = paperGrad;
  c.fillRect(px, py, pw, ph);

  c.strokeStyle = '#7c4c2b';
  c.lineWidth = 22;
  c.strokeRect(px, py, pw, ph);
  c.strokeStyle = '#523018';
  c.lineWidth = 4;
  c.strokeRect(px - 11, py - 11, pw + 22, ph + 22);
  c.strokeRect(px + 11, py + 11, pw - 22, ph - 22);

  function drawLeafCluster(cx, cy, scale) {
    c.save();
    c.translate(cx, cy);
    c.scale(scale, scale);
    const angles = [-0.8, -0.3, 0.2, 0.7, 1.3, 2.0, 2.7];
    angles.forEach((ang, idx) => {
      c.save();
      c.rotate(ang);
      c.fillStyle = idx % 2 === 0 ? '#5ea63e' : '#3f7d29';
      c.beginPath();
      c.ellipse(26, 0, 22, 11, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#2c591c';
      c.lineWidth = 2;
      c.stroke();
      c.restore();
    });
    c.restore();
  }

  drawLeafCluster(px + 15, py + 15, 1.25);
  drawLeafCluster(px + pw - 15, py + 15, 1.25);
  drawLeafCluster(px + 15, py + ph - 15, 1.25);
  drawLeafCluster(px + pw - 15, py + ph - 15, 1.25);
  drawLeafCluster(px + pw * 0.25, py + 6, 0.85);
  drawLeafCluster(px + pw * 0.75, py + 6, 0.85);
  drawLeafCluster(px + 6, py + ph * 0.45, 0.85);
  drawLeafCluster(px + pw - 6, py + ph * 0.55, 0.85);
}

function certificatePNG(all = false) {
  if (!state.learner) { alert('Mag-log in muna.'); return; }
  const records = userData().attempts || [];
  const n = all ? 0 : (state.lastRecord?.module || 0);
  if (all && !allModulesPassed()) {
    alert('Makukuha ang panghuling sertipiko kapag pasado na sa lahat ng limang modyul.');
    return;
  }
  if (!all && (!n || !passedModule(n))) {
    alert('Kailangan munang makamit ang 80% mastery upang makuha ang sertipiko.');
    return;
  }

  playSfx('fanfare');
  const cv = document.createElement('canvas');
  cv.width = 1440;
  cv.height = all ? Math.max(980, 740 + records.length * 42) : 860;
  const c = cv.getContext('2d');

  drawForestWoodenFrame(c, cv.width, cv.height);

  if (!all) {
    const passed = records.filter(r => r.module === n && r.pct >= 80).slice(-1)[0];
    const finalScore = passed.cumulative ?? passed.afterHint ?? passed.score;
    const finalTotal = passed.cumulativeTotal || passed.total || 10;
    const matchedPct = Math.round((finalScore / finalTotal) * 100);

    certText(c, 'K.A.W.I.L. Reading Adventure', 720, 185, 'bold 56px Georgia', '#244736');
    certText(c, `🏆 Aking Resulta · Modyul ${n}`, 720, 255, 'bold 31px sans-serif', '#3d5a4f');
    certText(c, state.learner.name, 720, 345, 'bold 42px sans-serif', '#1f3b31');
    certText(c, state.learner.section, 720, 395, '26px sans-serif', '#4d665c');
    certText(c, MODULES[n - 1].title, 720, 475, 'bold 36px sans-serif', '#244736');

    certText(c, `${finalScore}/${finalTotal}`, 460, 585, 'bold 60px sans-serif', '#244736');
    certText(c, `${matchedPct}%`, 720, 585, 'bold 60px sans-serif', '#244736');
    certText(c, fmt(passed.duration), 980, 585, 'bold 60px sans-serif', '#244736');

    certText(c, 'Iskor  ·  Mastery  ·  Minuto ng pagsagot', 720, 642, '23px sans-serif', '#4e665c');
    certText(c, `${new Date(passed.when).toLocaleString('fil-PH')} · Binibining Camille, K.A.W.I.L. Reading Guide`, 720, 730, '20px sans-serif', '#5c7067');
  } else {
    certText(c, 'K.A.W.I.L. Reading Adventure', 720, 165, 'bold 50px Georgia', '#244736');
    certText(c, 'KATIBAYAN NG PAGTATAPOS SA LIMANG MUNDO NG PAGBASA', 720, 222, 'bold 26px Georgia', '#8c4327');
    certText(c, state.learner.name, 720, 295, 'bold 40px Georgia', '#1f3b31');
    certText(c, state.learner.section, 720, 340, '24px sans-serif', '#4d665c');
    certText(c, '🏆 Matagumpay na nakumpleto ang lahat ng limang modyul (80%+ Mastery)', 720, 398, 'bold 23px sans-serif', '#25734c');

    const xs = [180, 350, 560, 750, 930, 1120];
    c.fillStyle = '#e4d5b7';
    c.fillRect(155, 440, 1130, 42);
    ['Bilang', 'Modyul', 'Iskor', 'Mastery', 'Minuto', 'Petsa'].forEach((v, i) => {
      c.fillStyle = '#244736';
      c.font = 'bold 20px sans-serif';
      c.textAlign = 'left';
      c.fillText(v, xs[i], 468);
    });
    records.forEach((r, i) => {
      const y = 514 + i * 40;
      const rScore = r.cumulative ?? r.afterHint ?? r.score;
      const rTotal = r.cumulativeTotal || r.total || 10;
      const rPct = Math.round((rScore / rTotal) * 100);
      c.fillStyle = i % 2 ? '#fbf5e6' : '#eef5e4';
      c.fillRect(155, y - 26, 1130, 36);
      const vals = [
        String(i + 1),
        `Modyul ${r.module}`,
        `${rScore}/${rTotal}`,
        `${rPct}%`,
        fmt(r.duration),
        new Date(r.when).toLocaleDateString('fil-PH')
      ];
      vals.forEach((v, j) => {
        c.font = '19px sans-serif';
        c.fillStyle = '#2f4f44';
        c.textAlign = 'left';
        c.fillText(v, xs[j], y);
      });
    });
    certText(c, 'Camille Joyce E. Joves  •  K.A.W.I.L. Reading Guide', 720, cv.height - 98, '22px Georgia', '#7c4c2b');
  }

  cv.toBlob(blob => {
    if (!blob) return;
    const a = document.createElement('a');
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = all ? 'KAWIL_Panghuling_Sertipiko.png' : `KAWIL_Sertipiko_Modyul_${n}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, 'image/png');
}

function savePNG() { certificatePNG(false); }
function saveAllCertificate() { certificatePNG(true); }

function launchConfetti() {
  const canvas = $('confettiCanvas');
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const colors = ['#d65f91', '#e8b34e', '#41a767', '#3286dc', '#ff7675'];
  const pieces = Array.from({ length: 90 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * -canvas.height,
    r: 6 + Math.random() * 6,
    c: colors[Math.floor(Math.random() * colors.length)],
    vy: 2.5 + Math.random() * 4,
    vx: (Math.random() - 0.5) * 3,
    rot: Math.random() * 360
  }));

  let frames = 0;
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach(p => {
      p.y += p.vy;
      p.x += p.vx;
      p.rot += 4;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rot * Math.PI) / 180);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 0.6);
      ctx.restore();
    });
    frames++;
    if (frames < 160) requestAnimationFrame(draw);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  draw();
}
