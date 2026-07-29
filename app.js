/* ==========================================================================
   京东冷链数智化调度超级终端 - 核心交互逻辑与仿真引擎 (app.js)
   ========================================================================== */

let currentTransportMode = 'road';
let charts = {};
let audioCtx = null;
let audioEnabled = true;
let isScanlineActive = true;
let twinAnimFrame = null;
let twinTruckPos = 0;
let chinaNetworkAnimFrame = null;
let quantumAnimFrame = null;
let isAnomalyActive = false;
let anomalyType = null;

document.addEventListener('DOMContentLoaded', () => {
  initParticleBg();
  initKaTeXFormulas();
  initCharts();
  updateSimulator();
  initTwinCanvas();
  initTelemetryChart();
  initChinaNetworkCanvas();
  initQuantumGateCanvas();
  calculateSkuCarbon();
});

// 音效播放 (Web Audio API)
function playCyberSound(type = 'click') {
  if (!audioEnabled) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    const now = audioCtx.currentTime;
    if (type === 'click') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(400, now + 0.05);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (type === 'alarm') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.linearRampToValueAtTime(1200, now + 0.15);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
    }
  } catch (e) { console.log(e); }
}

function toggleAudio() {
  audioEnabled = !audioEnabled;
  alert(audioEnabled ? '🔊 终端 Web Audio 音效已开启' : '🔇 终端音效已静音');
}

function toggleScanline() {
  isScanlineActive = !isScanlineActive;
  const overlay = document.getElementById('scanlineOverlay');
  if (overlay) overlay.style.display = isScanlineActive ? 'block' : 'none';
}

// 全局粒子背景
function initParticleBg() {
  const canvas = document.getElementById('bgParticleCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  const particles = Array.from({length: 45}, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    vx: (Math.random() - 0.5) * 0.4,
    vy: (Math.random() - 0.5) * 0.4,
    size: Math.random() * 2 + 1
  }));

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(0, 242, 254, 0.4)';
    ctx.strokeStyle = 'rgba(0, 242, 254, 0.06)';

    particles.forEach((p, idx) => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
      if (p.y < 0 || p.y > canvas.height) p.vy *= -1;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();

      for (let j = idx + 1; j < particles.length; j++) {
        const p2 = particles[j];
        const dist = Math.hypot(p.x - p2.x, p.y - p2.y);
        if (dist < 120) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      }
    });
    requestAnimationFrame(draw);
  }
  draw();
}

// KaTeX 公式渲染
function initKaTeXFormulas() {
  const el = document.getElementById('katexFormulaMain');
  if (el && window.katex) {
    katex.render(
      "\\min C_{\\text{total}} = C_T(d_{ij}) + C_R(\\lambda_1 t_{ij} + \\lambda_2 s_i) + C_D(c_g q_i A e^{-\\frac{E_a}{RT}}) + C_E(p_c (\\epsilon_f + \\epsilon_r)) + C_P",
      el,
      { displayMode: true, throwOnError: false }
    );
  }
}

// Tab 切换
function switchTab(tabId) {
  playCyberSound('click');
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));

  event.currentTarget.classList.add('active');
  const targetContent = document.getElementById(tabId);
  if (targetContent) targetContent.classList.add('active');

  setTimeout(() => {
    Object.values(charts).forEach(chart => { if (chart) chart.resize(); });
  }, 100);
}

/* ==========================================================================
   图表初始化
   ========================================================================== */
function initCharts() {
  const ctxMarket = document.getElementById('marketRevenueChart')?.getContext('2d');
  if (ctxMarket) {
    charts.market = new Chart(ctxMarket, {
      type: 'bar',
      data: {
        labels: ['2018', '2019', '2020', '2021', '2022', '2023', '2024', '2025(E)'],
        datasets: [
          {
            label: '中国冷链市场规模 (亿元)',
            data: [2886, 3390, 3832, 4150, 4918, 5080, 5200, 5600],
            backgroundColor: 'rgba(0, 242, 254, 0.3)',
            borderColor: '#00F2FE',
            borderWidth: 2,
            borderRadius: 6
          },
          {
            label: '京东物流营业收入 (亿元)',
            data: [null, null, null, 1047, 1374, 1666, 1850, 2171],
            type: 'line',
            borderColor: '#FF2A3B',
            backgroundColor: 'rgba(255, 42, 59, 0.2)',
            borderWidth: 3,
            tension: 0.3
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: '#94A3B8' } } },
        scales: {
          x: { ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } }
        }
      }
    });
  }

  const ctxCost = document.getElementById('costBreakdownChart')?.getContext('2d');
  if (ctxCost) {
    charts.cost = new Chart(ctxCost, {
      type: 'doughnut',
      data: {
        labels: ['基础运输 C_T', '制冷能耗 C_R', '阿伦尼乌斯货损 C_D', '碳税外部 C_E', '时间窗 C_P'],
        datasets: [{
          data: [3400, 1120, 850, 320, 150],
          backgroundColor: ['#3B82F6', '#00F2FE', '#F59E0B', '#10B981', '#A855F7'],
          borderWidth: 2, borderColor: '#0B1224'
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { color: '#94A3B8', font: { size: 10 } } } },
        cutout: '65%'
      }
    });
  }

  const ctxConv = document.getElementById('convergenceChart')?.getContext('2d');
  if (ctxConv) {
    charts.convergence = new Chart(ctxConv, {
      type: 'line',
      data: {
        labels: Array.from({length: 20}, (_, i) => `${(i+1)*5}代`),
        datasets: [
          {
            label: '改进自适应量子蚁群算法 (QACO)',
            data: [9800, 7500, 6200, 5600, 5300, 5150, 5100, 5080, 5060, 5050, 5050, 5050, 5050, 5050, 5050, 5050, 5050, 5050, 5050, 5050],
            borderColor: '#00F2FE', borderWidth: 3, tension: 0.3
          },
          {
            label: '传统启发式 VRPTW 算法',
            data: [11200, 9900, 9100, 8400, 7800, 7400, 7100, 6800, 6600, 6450, 6300, 6200, 6100, 6050, 6000, 5950, 5900, 5880, 5850, 5830],
            borderColor: '#64748B', borderWidth: 2, borderDash: [4, 4], tension: 0.3
          }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: '#94A3B8' } } },
        scales: {
          x: { ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } }
        }
      }
    });
  }

  const ctxMulti = document.getElementById('multimodalChart')?.getContext('2d');
  if (ctxMulti) {
    charts.multimodal = new Chart(ctxMulti, {
      type: 'bar',
      data: {
        labels: ['纯公路冷藏直发', '公铁水多式联运'],
        datasets: [
          { label: '每吨公里碳排放 (g CO2e)', data: [180, 43.2], backgroundColor: 'rgba(255, 42, 59, 0.4)', borderColor: '#FF2A3B', borderWidth: 1.5 },
          { label: '在途延迟概率 (%)', data: [28, 4.2], backgroundColor: 'rgba(0, 242, 254, 0.4)', borderColor: '#00F2FE', borderWidth: 1.5 },
          { label: '综合干线成本指数', data: [100, 68], backgroundColor: 'rgba(16, 185, 129, 0.4)', borderColor: '#10B981', borderWidth: 1.5 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: '#94A3B8' } } },
        scales: {
          x: { ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } }
        }
      }
    });
  }
}

/* ==========================================================================
   MO-CCVRP 算法仿真计算
   ========================================================================== */
function setTransportMode(mode) {
  playCyberSound('click');
  currentTransportMode = mode;
  document.getElementById('mode-road').classList.toggle('active', mode === 'road');
  document.getElementById('mode-hybrid').classList.toggle('active', mode === 'hybrid');
  updateSimulator();
}

function updateSimulator() {
  const dist = parseFloat(document.getElementById('slider-distance')?.value || 850);
  const doorTime = parseFloat(document.getElementById('slider-door')?.value || 25);
  const envTemp = parseFloat(document.getElementById('slider-temp')?.value || 32);
  const carbonTax = parseFloat(document.getElementById('slider-tax')?.value || 80);

  if (document.getElementById('val-distance')) document.getElementById('val-distance').innerText = `${dist} km`;
  if (document.getElementById('val-door')) document.getElementById('val-door').innerText = `${doorTime} min`;
  if (document.getElementById('val-temp')) document.getElementById('val-temp').innerText = `${envTemp} °C`;
  if (document.getElementById('val-tax')) document.getElementById('val-tax').innerText = `${carbonTax} 元/吨`;

  const isHybrid = currentTransportMode === 'hybrid';
  const distCoeff = isHybrid ? 0.72 : 1.0;
  const carbonCoeff = isHybrid ? 0.24 : 1.0;

  const c_t = Math.round((600 + 3.2 * dist) * distCoeff);
  const tempDiffFactor = 1 + (envTemp - 20) * 0.035;
  const driveHours = dist / 65;
  const c_r = Math.round((driveHours * 45 + (doorTime / 60) * 180) * tempDiffFactor);
  const arrheniusK = Math.exp(0.08 * (envTemp - 20)) * (1 + doorTime * 0.02);
  const c_d = Math.round(350 * arrheniusK * (dist / 500));
  const co2Tons = (dist * 0.00035 + (envTemp > 30 ? 0.05 : 0.02)) * carbonCoeff;
  const c_e = Math.round(co2Tons * carbonTax);
  const c_p = isHybrid ? 40 : 180;
  const c_total = c_t + c_r + c_d + c_e + c_p;

  if (document.getElementById('cost-ct')) document.getElementById('cost-ct').innerText = `¥${c_t.toLocaleString()}`;
  if (document.getElementById('cost-cr')) document.getElementById('cost-cr').innerText = `¥${c_r.toLocaleString()}`;
  if (document.getElementById('cost-cd')) document.getElementById('cost-cd').innerText = `¥${c_d.toLocaleString()}`;
  if (document.getElementById('cost-ce')) document.getElementById('cost-ce').innerText = `¥${c_e.toLocaleString()}`;
  if (document.getElementById('cost-cp')) document.getElementById('cost-cp').innerText = `¥${c_p.toLocaleString()}`;
  if (document.getElementById('cost-total')) document.getElementById('cost-total').innerText = `¥${c_total.toLocaleString()}`;

  if (charts.cost) {
    charts.cost.data.datasets[0].data = [c_t, c_r, c_d, c_e, c_p];
    charts.cost.update('none');
  }
}

/* ==========================================================================
   全国 7 大枢纽 2D 动效 Canvas
   ========================================================================== */
function initChinaNetworkCanvas() {
  const canvas = document.getElementById('chinaNetworkCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
  }
  resize();

  const hubs = [
    { name: '北京总部枢纽', xRatio: 0.75, yRatio: 0.32 },
    { name: '上海华东中心', xRatio: 0.85, yRatio: 0.58 },
    { name: '广州华南基地', xRatio: 0.72, yRatio: 0.80 },
    { name: '武汉华中枢纽', xRatio: 0.68, yRatio: 0.56 },
    { name: '成都西南基地', xRatio: 0.45, yRatio: 0.65 },
    { name: '西安西北枢纽', xRatio: 0.52, yRatio: 0.48 },
    { name: '沈阳东北基地', xRatio: 0.88, yRatio: 0.22 }
  ];

  let progress = 0;

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const w = canvas.width; const h = canvas.height;

    // 连接弧线
    ctx.strokeStyle = 'rgba(0, 242, 254, 0.2)';
    ctx.lineWidth = 1.5;
    hubs.forEach((h1, i) => {
      hubs.forEach((h2, j) => {
        if (i < j && (i === 0 || j === 0 || Math.abs(i - j) === 1)) {
          ctx.beginPath();
          ctx.moveTo(h1.xRatio * w, h1.yRatio * h);
          ctx.lineTo(h2.xRatio * w, h2.yRatio * h);
          ctx.stroke();
        }
      });
    });

    // 脉冲节点
    progress += 0.02;
    hubs.forEach(node => {
      const nx = node.xRatio * w; const ny = node.yRatio * h;

      ctx.beginPath();
      ctx.arc(nx, ny, 8 + Math.sin(progress) * 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 242, 254, 0.2)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(nx, ny, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#00F2FE';
      ctx.fill();

      ctx.fillStyle = '#E2E8F0';
      ctx.font = '11px Inter';
      ctx.fillText(node.name, nx - 30, ny + 18);
    });

    chinaNetworkAnimFrame = requestAnimationFrame(draw);
  }
  draw();
}

/* ==========================================================================
   量子旋转门 2D Canvas 动态演示
   ========================================================================== */
function initQuantumGateCanvas() {
  const canvas = document.getElementById('quantumGateCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
  }
  resize();

  let theta = 0;

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const radius = Math.min(cx, cy) - 30;

    // 单位圆
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 坐标轴
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath(); ctx.moveTo(cx - radius - 10, cy); ctx.lineTo(cx + radius + 10, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy - radius - 10); ctx.lineTo(cx, cy + radius + 10); ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '11px JetBrains Mono';
    ctx.fillText('|0⟩ (基态)', cx + radius - 30, cy - 8);
    ctx.fillText('|1⟩ (激发态)', cx + 8, cy - radius + 15);

    // 量子向量相位旋转
    theta += 0.015;
    const vx = cx + Math.cos(theta) * radius;
    const vy = cy - Math.sin(theta) * radius;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(vx, vy);
    ctx.strokeStyle = '#00F2FE';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(vx, vy, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#00F2FE';
    ctx.fill();

    ctx.fillStyle = '#FFF';
    ctx.font = 'bold 12px JetBrains Mono';
    ctx.fillText(`Δθ_i = ${(Math.sin(theta)*0.1).toFixed(3)} rad`, cx - 40, cy + radius + 20);

    quantumAnimFrame = requestAnimationFrame(draw);
  }
  draw();
}

/* ==========================================================================
   数字孪生在途实验室
   ========================================================================== */
function initTwinCanvas() {
  const canvas = document.getElementById('twinMapCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
  }
  resize();

  const nodes = [
    { name: '广州', xRatio: 0.15, yRatio: 0.8 },
    { name: '长沙', xRatio: 0.38, yRatio: 0.6 },
    { name: '武汉', xRatio: 0.60, yRatio: 0.45 },
    { name: '郑州', xRatio: 0.78, yRatio: 0.3 },
    { name: '北京', xRatio: 0.90, yRatio: 0.15 }
  ];

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const w = canvas.width; const h = canvas.height;

    ctx.beginPath();
    ctx.strokeStyle = '#00F2FE';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    nodes.forEach((n, idx) => {
      const nx = n.xRatio * w; const ny = n.yRatio * h;
      if (idx === 0) ctx.moveTo(nx, ny); else ctx.lineTo(nx, ny);
    });
    ctx.stroke(); ctx.setLineDash([]);

    nodes.forEach(n => {
      const nx = n.xRatio * w; const ny = n.yRatio * h;
      ctx.beginPath(); ctx.arc(nx, ny, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#00F2FE'; ctx.fill();
      ctx.fillStyle = '#E2E8F0'; ctx.font = '11px Inter';
      ctx.fillText(n.name, nx - 12, ny + 18);
    });

    twinTruckPos += 0.0015; if (twinTruckPos > 1) twinTruckPos = 0;
    const segCount = nodes.length - 1;
    const scaled = twinTruckPos * segCount;
    const idx = Math.min(Math.floor(scaled), segCount - 1);
    const prog = scaled - idx;

    const n1 = nodes[idx]; const n2 = nodes[idx + 1];
    const tx = (n1.xRatio + (n2.xRatio - n1.xRatio) * prog) * w;
    const ty = (n1.yRatio + (n2.yRatio - n1.yRatio) * prog) * h;

    ctx.beginPath(); ctx.arc(tx, ty, 12, 0, Math.PI * 2);
    ctx.fillStyle = isAnomalyActive ? 'rgba(255,42,59,0.5)' : 'rgba(0,242,254,0.4)';
    ctx.fill();

    ctx.fillStyle = isAnomalyActive ? '#FF2A3B' : '#00F2FE';
    ctx.font = 'bold 11px JetBrains Mono';
    ctx.fillText('JD-CC-889', tx - 25, ty - 16);

    requestAnimationFrame(draw);
  }
  draw();
}

function initTelemetryChart() {
  const ctx = document.getElementById('telemetryChart')?.getContext('2d');
  if (!ctx) return;

  charts.telemetry = new Chart(ctx, {
    type: 'line',
    data: {
      labels: Array.from({length: 15}, (_, i) => `${(14-i)*4}s前`),
      datasets: [
        { label: '舱内实时温度 (°C)', data: Array.from({length: 15}, () => 4.2 + (Math.random()*0.4-0.2)), borderColor: '#00F2FE', backgroundColor: 'rgba(0,242,254,0.1)', fill: true, tension: 0.3 },
        { label: '安全上限 (8.0°C)', data: Array(15).fill(8.0), borderColor: '#FF2A3B', borderDash: [5, 5], pointRadius: 0 },
        { label: '安全下限 (2.0°C)', data: Array(15).fill(2.0), borderColor: '#00F2FE', borderDash: [5, 5], pointRadius: 0 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { labels: { color: '#94A3B8' } } },
      scales: {
        x: { ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
        y: { min: 0, max: 14, ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } }
      }
    }
  });

  setInterval(() => {
    if (!charts.telemetry) return;
    let nextTemp = 4.2 + (Math.random() * 0.4 - 0.2);
    if (isAnomalyActive) {
      if (anomalyType === 'door') nextTemp = 11.8 + (Math.random() * 0.8 - 0.4);
      else if (anomalyType === 'cut') {
        const last = charts.telemetry.data.datasets[0].data.slice(-1)[0] || 4.2;
        nextTemp = Math.min(last + 0.6, 13.5);
      }
    }
    charts.telemetry.data.datasets[0].data.shift();
    charts.telemetry.data.datasets[0].data.push(nextTemp);
    charts.telemetry.update('none');

    if (document.getElementById('telemetry-temp')) {
      const el = document.getElementById('telemetry-temp');
      el.innerText = `${nextTemp.toFixed(1)} °C`;
      el.style.color = nextTemp > 8.0 ? 'var(--jd-red)' : 'var(--cold-cyan)';
    }
  }, 2000);
}

function simulateAnomaly(type) {
  playCyberSound('alarm');
  isAnomalyActive = true;
  anomalyType = type;
  const riskEl = document.getElementById('telemetry-risk');
  const fridgeEl = document.getElementById('telemetry-fridge');

  if (type === 'door') {
    if (riskEl) { riskEl.innerText = 'CRITICAL (舱门异常报警)'; riskEl.style.color = 'var(--jd-red)'; }
    if (fridgeEl) { fridgeEl.innerText = '高负荷补偿运作 (100%)'; fridgeEl.style.color = 'var(--warning-gold)'; }
    alert('【京东智能调度系统 - 警报拦截】\n车辆 JD-CC-889 舱门开闭超标！\n已自动下发强力补冷指令，拦截潜在货损赔偿 ¥12,500！');
  } else if (type === 'cut') {
    if (riskEl) { riskEl.innerText = 'HIGH (制冷中断风险)'; riskEl.style.color = 'var(--jd-red)'; }
    if (fridgeEl) { fridgeEl.innerText = '强行介入重启中 (0%)'; fridgeEl.style.color = 'var(--jd-red)'; }
    alert('【京东智能调度系统 - 事前干预】\n捕捉到制冷机组停运异常！系统已通过 5G 物联网远程强制恢复备用电源！');
  }
}

function resetTelemetry() {
  playCyberSound('click');
  isAnomalyActive = false;
  anomalyType = null;
  const riskEl = document.getElementById('telemetry-risk');
  const fridgeEl = document.getElementById('telemetry-fridge');
  if (riskEl) { riskEl.innerText = 'LOW (安全)'; riskEl.style.color = 'var(--eco-green)'; }
  if (fridgeEl) { fridgeEl.innerText = '正常高频运作'; fridgeEl.style.color = 'var(--eco-green)'; }
}

/* ==========================================================================
   SKU 级“京碳惠”(SCEMP) 碳存折计算器
   ========================================================================== */
function calculateSkuCarbon() {
  const weight = parseFloat(document.getElementById('skuWeight')?.value || 5);
  const dist = parseFloat(document.getElementById('skuDistance')?.value || 1200);

  // 每公斤公里减碳 0.071g CO2e
  const savedGrams = (weight * dist * 0.071).toFixed(1);
  if (document.getElementById('skuCarbonSaved')) {
    document.getElementById('skuCarbonSaved').innerText = `${savedGrams} g`;
  }
}

function openCertModal() {
  playCyberSound('click');
  const skuText = document.getElementById('skuSelect')?.options[document.getElementById('skuSelect').selectedIndex].text || '冷链商品';
  const savedGrams = document.getElementById('skuCarbonSaved')?.innerText || '425.8 g';

  const modal = document.getElementById('infoModal');
  const content = document.getElementById('modalContent');
  if (!modal || !content) return;

  content.innerHTML = `
    <div style="text-align: center;">
      <div style="font-size: 40px; color: var(--eco-green); margin-bottom: 8px;"><i class="fa-solid fa-leaf"></i></div>
      <h2 style="font-family: var(--font-hud); color: #FFF; font-size: 22px; margin-bottom: 4px;">京东物流 ESG 个人碳存折</h2>
      <p style="font-size: 12px; color: var(--text-muted); margin-bottom: 20px;">基于 SCEMP (京碳惠) 分布式碳账簿加密核算认证</p>

      <div style="background: rgba(16, 185, 129, 0.08); border: 1px dashed var(--eco-green); padding: 20px; border-radius: 14px; margin-bottom: 20px;">
        <div style="font-size: 13px; color: var(--text-muted);">针对您的运单包裹</div>
        <div style="font-size: 16px; font-weight: 700; color: #FFF; margin: 6px 0;">${skuText}</div>
        <div style="font-size: 13px; color: var(--text-muted);">累计实现干线运输减碳</div>
        <div style="font-size: 32px; font-weight: 900; font-family: var(--font-hud); color: var(--eco-green); margin-top: 4px;">${savedGrams} CO2e</div>
      </div>

      <div style="font-size: 12px; color: var(--text-muted); text-align: left; line-height: 1.6;">
        <i class="fa-solid fa-circle-check" style="color: var(--eco-green);"></i> 本次计算由京东物流 MRV-T 数字化减碳体系自动采集车厢燃油、冷媒泄漏与北斗轨迹完成。精度达到 99.5%。
      </div>
    </div>
  `;
  modal.style.display = 'flex';
}

// 模型参数探查 Modal
function openParameterModal(paramKey) {
  playCyberSound('click');
  const modal = document.getElementById('infoModal');
  const content = document.getElementById('modalContent');
  if (!modal || !content) return;

  let title = ''; let body = '';
  if (paramKey === 'Ea') {
    title = 'E_a / R (阿伦尼乌斯活化能 / 气体常数)';
    body = `
      <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 12px;">
        阿伦尼乌斯方程描述了生物与食品化学反应速率 $k = A \\cdot e^{-E_a/(RT)}$ 与热力学温度 $T$ 的指数关系。
      </p>
      <div style="background: rgba(0,242,254,0.06); padding: 12px; border-radius: 8px; border: 1px solid var(--border-color); font-size: 12px; color: #FFF;">
        <strong>京东实践 impact：</strong>在冷链调度中，若温度偏离 2~8°C 安全区间仅 1°C，生鲜活化能衰减速率将提升 15%-25%。MO-CCVRP 模型据此对温控波动的货损成本进行精准惩罚。
      </div>
    `;
  } else if (paramKey === 'lambda') {
    title = '\\lambda_1 \\text{ vs } \\lambda_2 (行驶 vs 开门制冷系数)';
    body = `
      <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 12px;">
        $\\lambda_1$ 代表冷藏车行驶途中克服厢体热传导所需的单位时间制冷能耗；$\\lambda_2$ 代表卸货时车门开启致使冷气急剧外泄的高负荷制冷系数。
      </p>
      <div style="background: rgba(0,242,254,0.06); padding: 12px; border-radius: 8px; border: 1px solid var(--border-color); font-size: 12px; color: #FFF;">
        <strong>京东实践 impact：</strong>由于 $\\lambda_2 \\gg \\lambda_1$（开门能耗可达行驶能耗的 4~6 倍），算法在规划卸货路线时优先合并相邻节点，减少车门反复开闭。
      </div>
    `;
  } else if (paramKey === 'pc') {
    title = 'p_c (内部化虚拟碳税定价)';
    body = `
      <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 12px;">
        $p_c$ 是京东物流响应“双碳”战略创新引入的内部碳税因子 (RMB/ton CO2)。
      </p>
      <div style="background: rgba(0,242,254,0.06); padding: 12px; border-radius: 8px; border: 1px solid var(--border-color); font-size: 12px; color: #FFF;">
        <strong>京东实践 impact：</strong>通过将外部性碳排放“内部化”为调度的直接经济成本，驱动算法主动选择碳排放更低的公铁水多式联运方案。
      </div>
    `;
  } else if (paramKey === 'theta') {
    title = '\\theta_1, \\theta_2 (货损变质敏感系数)';
    body = `
      <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 12px;">
        分级描述易腐品在行驶状态与开门卸货状态下的品质衰减权重。
      </p>
    `;
  }

  content.innerHTML = `
    <h3 style="color: var(--cold-cyan); font-size: 18px; margin-bottom: 12px;">${title}</h3>
    ${body}
  `;
  modal.style.display = 'flex';
}

function showSensorTelemetry(sensorType) {
  playCyberSound('click');
  const modal = document.getElementById('infoModal');
  const content = document.getElementById('modalContent');
  if (!modal || !content) return;

  let info = '';
  if (sensorType === 'adas') info = '📹 自动驾驶辅助系统 (ADAS)：实时监测前车距离、车道偏离与司机疲劳状态 (当前疲劳度: 0%)';
  else if (sensorType === 'fridge') info = '❄️ 智能双向双温区制冷机：支持远程 5G 反向调温与电能/燃油双模式切换 (当前状态: 运行正常)';
  else if (sensorType === 'temp') info = '🌡️ 高精度 IoT 温湿度传感器：采样频率 2 秒/次，精度 ±0.1°C (当前温度: 4.2°C)';
  else if (sensorType === 'door') info = '🚪 舱门开闭感应器：毫秒级记录开门频次与持续时长 (当前状态: 密封良好)';
  else if (sensorType === 'hub') info = '🛞 车轮毂测温模块：防止制冷管路靠近轮胎过热引起隐蔽性断链事故 (当前温度: 28.5°C)';

  content.innerHTML = `
    <h3 style="color: var(--cold-cyan); font-size: 18px; margin-bottom: 12px;">车厢 IoT 传感器实时遥测诊断</h3>
    <div style="font-size: 14px; color: #FFF; line-height: 1.6; background: rgba(15,23,42,0.9); padding: 16px; border-radius: 12px; border: 1px solid var(--border-color);">
      ${info}
    </div>
  `;
  modal.style.display = 'flex';
}

function closeModal() {
  playCyberSound('click');
  const modal = document.getElementById('infoModal');
  if (modal) modal.style.display = 'none';
}

// 全局搜索
function handleGlobalSearch(e) {
  const query = e.target.value.toLowerCase().trim();
  if (!query) return;
  if (e.key === 'Enter') {
    if (query.includes('算法') || query.includes('仿真') || query.includes('mo-ccvrp')) switchTab('simulator');
    else if (query.includes('公式') || query.includes('参数') || query.includes('ea')) switchTab('math-lab');
    else if (query.includes('数字孪生') || query.includes('传感器')) switchTab('digital-twin');
    else if (query.includes('碳') || query.includes('多式联运') || query.includes('scemp')) switchTab('multimodal');
    else if (query.includes('启示') || query.includes('文献')) switchTab('insights');
  }
}
