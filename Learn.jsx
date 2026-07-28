// Learn.jsx - interactive ECG lessons, converted and expanded from the
// Queen's "Expanded Clinical Skills - ECG" teaching deck. Renders the same
// synthesized waveforms as the practice viewer (via window.ECG_CORE) and
// layers 50 worked examples with click-to-identify checkpoints, multiple
// choice, and axis practice. Minimalist beige/green aesthetic, no emoji.
const { useState, useRef, useMemo, useEffect } = React;

// ================================================================
// SHARED ECG RENDERING (reuses the practice viewer's generator)
// ================================================================
var CORE = window.ECG_CORE;
var L_NRM = CORE.NRM, L_mkP = CORE.mkP, L_gen = CORE.genWave, L_toPath = CORE.toPath;
var L_SEGS = CORE.SEGS, L_LEADS = CORE.LEADS, L_GRID = CORE.GRID_L;
var L_PXS = CORE.PX_S, L_PXMV = CORE.PX_MV, L_CYC = CORE.CYC;
var LSM = 6, LLG = LSM * 5;

// A single rhythm strip for one lead, with optional interactive hotspots.
function Strip(props) {
  var params = props.params, lead = props.lead || 'II', dur = props.dur || 2.4;
  var height = props.height || 150, amp = props.amp || L_PXMV;
  var hotspots = props.hotspots || null;
  var showGrid = props.showGrid !== false;
  var W = Math.round(dur * L_PXS) + 20;
  var baseY = height * 0.62;
  var pts = useMemo(function () { return L_gen(params, lead, dur); }, [params, lead, dur]);
  var path = L_toPath(pts, 10, baseY, L_PXS, amp);
  var numCyc = Math.floor(dur / L_CYC);
  var uid = 'lg' + lead + Math.round(dur * 10) + Math.round(amp);
  return (
    <svg viewBox={'0 0 ' + W + ' ' + height} style={{ width: '100%', maxWidth: W * 1.4, display: 'block', background: '#fff8f6', borderRadius: 6, border: '1px solid #eaddd6' }}>
      <defs>
        <pattern id={uid + 's'} width={LSM} height={LSM} patternUnits="userSpaceOnUse"><path d={'M' + LSM + ' 0L0 0 0 ' + LSM} fill="none" stroke="#f2cccc" strokeWidth="0.3" /></pattern>
        <pattern id={uid + 'l'} width={LLG} height={LLG} patternUnits="userSpaceOnUse"><rect width={LLG} height={LLG} fill={'url(#' + uid + 's)'} /><path d={'M' + LLG + ' 0L0 0 0 ' + LLG} fill="none" stroke="#dCa8a8" strokeWidth="0.6" /></pattern>
      </defs>
      {showGrid && <rect x="0" y="0" width={W} height={height} fill={'url(#' + uid + 'l)'} />}
      <text x="6" y="14" fontSize="9" fontWeight="700" fill="#666" fontFamily="monospace">{lead}</text>
      <path d={path} fill="none" stroke="#111" strokeWidth="1.3" />
      {hotspots && Array.from({ length: numCyc }, function (_, c) {
        return L_SEGS.map(function (seg) {
          var x = 10 + (c * L_CYC + seg.s) * L_PXS, w = (seg.e - seg.s) * L_PXS;
          var isPicked = hotspots.picked && hotspots.picked.cyc === c && hotspots.picked.id === seg.id;
          var fill = 'transparent', stroke = 'none';
          if (isPicked) { var right = seg.id === hotspots.correctId; fill = (right ? '#2e7d32' : '#c62828') + '22'; stroke = right ? '#2e7d32' : '#c62828'; }
          return <rect key={'h' + c + seg.id} x={x} y={4} width={w} height={height - 8} fill={fill} stroke={stroke} strokeWidth={isPicked ? 1.2 : 0} rx="3" style={{ cursor: 'pointer' }} onClick={function () { hotspots.onPick(seg.id, c); }} />;
        });
      })}
    </svg>
  );
}

// Compact 12-lead grid, optional per-lead tint.
function Twelve(props) {
  var params = props.params, tint = props.tint || {}, dur = props.dur || 1.6;
  var cellW = 150, cellH = 92, cols = 4, rows = 3;
  var W = cols * cellW + 8, H = rows * cellH + 8;
  return (
    <svg viewBox={'0 0 ' + W + ' ' + H} style={{ width: '100%', background: '#fff8f6', borderRadius: 6, border: '1px solid #eaddd6', display: 'block' }}>
      {L_GRID.map(function (row, ri) {
        return row.map(function (lead, ci) {
          var x = 4 + ci * cellW, y = 4 + ri * cellH;
          var path = L_toPath(L_gen(params, lead, dur), x + 4, y + cellH * 0.55, L_PXS * 0.62, L_PXMV * 0.6);
          var t = tint[lead];
          return (
            <g key={lead}>
              {t && <rect x={x} y={y} width={cellW} height={cellH} fill={t + '18'} stroke={t} strokeWidth="1" rx="3" />}
              <text x={x + 6} y={y + 13} fontSize="9" fontWeight="700" fill="#666" fontFamily="monospace">{lead}</text>
              <path d={path} fill="none" stroke="#111" strokeWidth="1" />
            </g>
          );
        });
      })}
    </svg>
  );
}

// ================================================================
// PARAM PRESETS
// ================================================================
var P = {
  normal: L_mkP({}),
  brady: L_mkP({}, { cyc: 1.5 }),
  tachy: L_mkP({}, { cyc: 0.5 }),
  afib: L_mkP({}, { noP: true, irregular: true, fib: true, noise: .012 }),
  flutter: L_mkP({}, { noP: true, flutter: true, cyc: 0.4 }),
  avnrt: L_mkP({}, { noP: true, cyc: 0.42 }),
  mat: L_mkP({}, { irregular: true, noise: .01 }),
  vt: L_mkP({
    'I': { p: [0, .1, .01], q: [0, .05, .001], r: [.95, .12, .05], s: [-.55, .24, .055], t: [0, .30, .01] },
    'II': { p: [0, .1, .01], q: [0, .05, .001], r: [-.85, .12, .05], s: [.45, .24, .05], t: [0, .30, .01] },
    'V1': { p: [0, .1, .01], q: [0, .05, .001], r: [1.0, .12, .05], s: [-.4, .24, .05], t: [0, .30, .01] },
  }, { noP: true, cyc: .36 }),
  wpw: L_mkP({ 'II': { p: [.16, .06, .03], q: [.06, .12, .035], r: [1.15, .21, .03] } }, { p: [.11, .06, .03], q: [.05, .12, .035] }),
  lae: L_mkP({ 'II': { p: [.16, .10, .045] } }),
  rae: L_mkP({ 'II': { p: [.36, .10, .020] } }),
  lvh: L_mkP({ 'V1': { s: [-1.4, .225, .013] }, 'V2': { s: [-1.5, .225, .013] }, 'V5': { r: [1.4, .20, .015] }, 'V6': { r: [1.25, .20, .015] }, 'aVL': { r: [1.2, .20, .014] } }),
  rvh: L_mkP({ 'V1': { r: [1.05, .20, .010], s: [-.15, .225, .010], t: [-.14, .38, .035] }, 'V6': { r: [.35, .20, .010], s: [-.70, .225, .013] }, 'I': { r: [.2, .2, .01], s: [-.65, .24, .015] }, 'aVF': { r: [.95, .2, .012] } }),
  rbbb: L_mkP({ 'V1': { r: [.20, .195, .006], s: [-.50, .215, .015], rPrime: [.60, .245, .016], t: [-.15, .38, .035] }, 'V6': { s: [-.30, .245, .015] }, 'I': { s: [-.30, .245, .015] } }),
  lbbb: L_mkP({ 'V1': { q: [0, .175, .001], r: [.10, .19, .006], s: [-1.2, .24, .030], t: [.35, .38, .045] }, 'V6': { q: [0, .175, .001], r: [.70, .195, .020], rPrime: [.65, .245, .020], s: [-.02, .30, .004], t: [-.18, .38, .04] }, 'I': { q: [0, .175, .001], r: [.70, .195, .020], rPrime: [.65, .245, .020], s: [-.02, .30, .004], t: [-.18, .38, .04] } }),
  firstDeg: L_mkP({ 'II': { p: [.20, .02, .028] } }, { p: [.15, .02, .028], cyc: 0.9 }),
  mobitz: L_mkP({}, { cyc: 0.85, dropEvery: 4 }),
  chb: L_mkP({}, { cyc: 1.4, pCyc: 0.75 }),
  junctional: L_mkP({}, { noP: true, cyc: 1.1 }),
  anterior: L_mkP({ 'V1': { stE: .22 }, 'V2': { stE: .35, t: [.55, .36, .05] }, 'V3': { stE: .38, t: [.55, .36, .05] }, 'V4': { stE: .25 }, 'II': { stD: -.08 }, 'III': { stD: -.12 }, 'aVF': { stD: -.10 } }),
  inferior: L_mkP({ 'II': { stE: .28 }, 'III': { stE: .34 }, 'aVF': { stE: .30 }, 'I': { stD: -.12 }, 'aVL': { stD: -.18 } }),
  lateral: L_mkP({ 'I': { stE: .16 }, 'aVL': { stE: .18 }, 'V5': { stE: .22 }, 'V6': { stE: .18 }, 'II': { stD: -.07 }, 'III': { stD: -.11 } }),
  posterior: L_mkP({ 'V1': { stD: -.22, r: [.65, .20, .012], s: [-.35, .225, .010], t: [.40, .37, .045] }, 'V2': { stD: -.30, r: [.85, .20, .012], s: [-.30, .225, .010], t: [.45, .37, .05] }, 'V3': { stD: -.18, r: [.80, .20, .012] } }),
  anterolateral: L_mkP({ 'V3': { stE: .30 }, 'V4': { stE: .32 }, 'V5': { stE: .26 }, 'V6': { stE: .20 }, 'I': { stE: .16 }, 'aVL': { stE: .18 }, 'III': { stD: -.10 }, 'aVF': { stD: -.08 } }),
  septal: L_mkP({ 'V1': { stE: .26 }, 'V2': { stE: .30, t: [.5, .36, .05] } }),
  wellens: L_mkP({ 'V2': { t: [-.45, .38, .05] }, 'V3': { t: [-.50, .38, .05] } }),
  pericarditis: L_mkP({ 'I': { stE: .11 }, 'II': { stE: .13 }, 'aVF': { stE: .09 }, 'V2': { stE: .13 }, 'V3': { stE: .16 }, 'V4': { stE: .15 }, 'V5': { stE: .13 }, 'V6': { stE: .10 }, 'aVR': { stD: -.10 } }),
  hyperK: L_mkP({ 'II': { t: [.55, .37, .018] }, 'V2': { t: [.75, .37, .018] }, 'V3': { t: [.80, .37, .018] }, 'V4': { t: [.70, .37, .018] } }, { p: [.05, .10, .030] }),
  hypoK: L_mkP({ 'II': { rPrime: [.15, .52, .032] }, 'V2': { rPrime: [.22, .52, .035] }, 'V3': { rPrime: [.25, .52, .035] }, 'V4': { rPrime: [.20, .52, .032] } }, { t: [.09, .36, .030] }),
  longQT: L_mkP({}, { t: [.26, .60, .075] }),
  axisNormal: L_mkP({}),
  axisLAD: L_mkP({ 'aVF': { r: [.15, .20, .010], s: [-.85, .24, .016] }, 'II': { r: [.20, .20, .010], s: [-.70, .24, .015] }, 'III': { r: [.10, .20, .008], s: [-.80, .24, .015] } }),
  axisRAD: L_mkP({ 'I': { r: [.15, .20, .010], s: [-.80, .24, .015] }, 'aVL': { r: [.10, .20, .008], s: [-.70, .24, .014] } }),
};

// ================================================================
// UI PRIMITIVES (beige/green)
// ================================================================
var GREEN = 'var(--green)', GREEN_D = 'var(--green-deep)', INK = 'var(--ink)', INK_S = 'var(--ink-soft)';
var UI = {
  eyebrow: { fontSize: 11, fontWeight: 700, letterSpacing: '0.7px', textTransform: 'uppercase', color: GREEN },
  h2: { fontFamily: 'var(--serif)', fontSize: 27, fontWeight: 500, letterSpacing: '-0.015em', color: INK, margin: '6px 0 12px' },
  para: { fontSize: 14.5, color: 'var(--ink)', lineHeight: 1.72, margin: '0 0 12px' },
  pill: { display: 'inline-block', fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 4, letterSpacing: '0.3px' },
};

function Para(props) { return <p style={UI.para} dangerouslySetInnerHTML={{ __html: props.children }} />; }

function Bullets(props) {
  return (
    <ul style={{ margin: '4px 0 14px', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 7 }}>
      {props.items.map(function (it, i) {
        return <li key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <span style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--green-mid)', flexShrink: 0, marginTop: 8 }} />
          <span style={{ fontSize: 14, color: 'var(--ink)', lineHeight: 1.6 }} dangerouslySetInnerHTML={{ __html: it }} />
        </li>;
      })}
    </ul>
  );
}

function Callout(props) {
  return (
    <div style={{ padding: '12px 16px', background: 'var(--green-soft)', borderLeft: '3px solid ' + GREEN, borderRadius: '0 6px 6px 0', margin: '4px 0 14px' }}>
      <span style={{ fontSize: 13.5, color: GREEN_D, lineHeight: 1.6 }} dangerouslySetInnerHTML={{ __html: props.children }} />
    </div>
  );
}

// Interactive: click the requested waveform on a strip.
function Hotspot(props) {
  var _p = useState(null); var picked = _p[0], setPicked = _p[1];
  var target = props.target, correct = picked && picked.id === target;
  var targetLabel = (L_SEGS.filter(function (s) { return s.id === target; })[0] || {}).label || target;
  return (
    <div style={{ margin: '4px 0 6px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
        <span style={Object.assign({}, UI.pill, { background: 'var(--green-soft)', color: GREEN_D })}>Try it</span>
        <span style={{ fontSize: 14, fontWeight: 600, color: INK }}>{props.prompt}</span>
      </div>
      <Strip params={props.params} lead={props.lead || 'II'} dur={props.dur || 1.7} amp={props.amp}
        hotspots={{ onPick: function (id, cyc) { setPicked({ id: id, cyc: cyc }); }, picked: picked, correctId: target }} />
      {picked && (
        <div style={{ marginTop: 10, padding: '10px 14px', borderRadius: 6, background: correct ? '#eef3e8' : '#f6efe3', border: '1px solid ' + (correct ? '#bcd0a8' : '#e6d3ad') }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: correct ? GREEN_D : '#8a6d2f' }}>{correct ? 'Correct. That is the ' + targetLabel + '.' : 'Not quite.'}</span>
          <span style={{ fontSize: 13, color: 'var(--ink)' }}> {props.explain}</span>
          {!correct && <button onClick={function () { setPicked(null); }} style={{ marginLeft: 8, fontSize: 12, color: GREEN, background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>Try again</button>}
        </div>
      )}
    </div>
  );
}

// Interactive: multiple choice.
function MCQ(props) {
  var _s = useState(null); var sel = _s[0], setSel = _s[1]; var done = sel !== null;
  return (
    <div style={{ margin: '4px 0 6px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
        <span style={Object.assign({}, UI.pill, { background: 'var(--green-soft)', color: GREEN_D })}>Check yourself</span>
        <span style={{ fontSize: 14, fontWeight: 600, color: INK }}>{props.question}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginTop: 6 }}>
        {props.options.map(function (opt, i) {
          var isSel = sel === i, isCorrect = i === props.correct;
          var bg = 'var(--surface)', bd = 'var(--line)', col = 'var(--ink)';
          if (done) { if (isCorrect) { bg = '#eef3e8'; bd = '#bcd0a8'; col = GREEN_D; } else if (isSel) { bg = '#f6efe3'; bd = '#e6d3ad'; col = '#8a6d2f'; } }
          else if (isSel) { bd = GREEN; }
          return <button key={i} onClick={function () { if (!done) setSel(i); }} disabled={done}
            style={{ textAlign: 'left', padding: '10px 14px', borderRadius: 6, border: '1.5px solid ' + bd, background: bg, color: col, cursor: done ? 'default' : 'pointer', fontSize: 13.5, fontWeight: isSel || (done && isCorrect) ? 600 : 400, display: 'flex', gap: 9 }}>
            <span style={{ fontWeight: 700, opacity: 0.55 }}>{String.fromCharCode(65 + i)}</span><span>{opt}</span>
          </button>;
        })}
      </div>
      {done && <div style={{ marginTop: 10, padding: '10px 14px', borderRadius: 6, background: 'var(--surface-2)', border: '1px solid var(--line)', fontSize: 13, color: 'var(--ink)', lineHeight: 1.6 }} dangerouslySetInnerHTML={{ __html: props.explain }} />}
    </div>
  );
}

// Interactive: axis from I + aVF (single case per example).
function AxisPick(props) {
  var _s = useState(null); var sel = _s[0], setSel = _s[1]; var done = sel !== null, correct = sel === props.answer;
  var opts = ['Normal axis', 'Left axis deviation', 'Right axis deviation'];
  return (
    <div style={{ margin: '4px 0 6px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <span style={Object.assign({}, UI.pill, { background: 'var(--green-soft)', color: GREEN_D })}>Determine the axis</span>
        <span style={{ fontSize: 13, color: INK_S }}>Look at leads I and aVF.</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
        <Strip params={props.params} lead="I" dur={1.6} height={112} />
        <Strip params={props.params} lead="aVF" dur={1.6} height={112} />
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        {opts.map(function (o, i) {
          var isSel = sel === i, bd = 'var(--line)', bg = 'var(--surface)', col = 'var(--ink)';
          if (done) { if (i === props.answer) { bg = '#eef3e8'; bd = '#bcd0a8'; col = GREEN_D; } else if (isSel) { bg = '#f6efe3'; bd = '#e6d3ad'; col = '#8a6d2f'; } }
          return <button key={i} disabled={done} onClick={function () { if (!done) setSel(i); }} style={{ padding: '9px 14px', borderRadius: 6, border: '1.5px solid ' + bd, background: bg, color: col, cursor: done ? 'default' : 'pointer', fontSize: 13, fontWeight: 600 }}>{o}</button>;
        })}
      </div>
      {done && <div style={{ marginTop: 10, padding: '10px 14px', borderRadius: 6, background: correct ? '#eef3e8' : '#f6efe3', border: '1px solid ' + (correct ? '#bcd0a8' : '#e6d3ad'), fontSize: 13, color: 'var(--ink)', lineHeight: 1.6 }}>
        <b style={{ color: correct ? GREEN_D : '#8a6d2f' }}>{correct ? 'Correct. ' : 'Not quite. '}</b>{props.note}
      </div>}
    </div>
  );
}

// Render an ECG block by spec.
function ECGBlock(props) {
  var e = props.ecg;
  if (!e || e.type === 'none') return null;
  var cap = e.caption ? <div style={{ fontSize: 12, color: INK_S, marginTop: 6, textAlign: 'center' }}>{e.caption}</div> : null;
  if (e.type === 'twelve') return <div style={{ margin: '4px 0 14px' }}><Twelve params={e.params} tint={e.tint} dur={e.dur} />{cap}</div>;
  return <div style={{ margin: '4px 0 14px' }}><Strip params={e.params} lead={e.lead} dur={e.dur || 2.2} amp={e.amp} height={e.height} />{cap}</div>;
}

function Interactive(props) {
  var it = props.it; if (!it) return null;
  if (it.type === 'hotspot') return <Hotspot params={it.params} lead={it.lead} dur={it.dur} amp={it.amp} target={it.target} prompt={it.prompt} explain={it.explain} />;
  if (it.type === 'mcq') return <MCQ question={it.question} options={it.options} correct={it.correct} explain={it.explain} />;
  if (it.type === 'axis') return <AxisPick params={it.params} answer={it.answer} note={it.note} />;
  return null;
}

// ================================================================
// LESSON CONTENT - 50 worked examples
// (see LESSONS array; each renders eyebrow/title/body/ECG/interactive)
// ================================================================
function buildLessons() {
  var L = [];
  var add = function (sec, title, body, ecg, it) { L.push({ sec: sec, title: title, body: body, ecg: ecg, it: it }); };

  // ---------- FOUNDATIONS ----------
  add('Foundations', 'The systematic approach',
    [{ p: 'Every ECG you will ever read rewards the same habit: a fixed order, followed every single time. The abnormality you miss is almost always the step you skipped. This module walks the same sequence the cardiology teaching deck uses, and the Practice tab lets you drill it against real-style cases.' },
     { b: ['<b>Rate</b> - too fast, too slow, or normal?', '<b>Rhythm</b> - is it sinus? Regular or irregular?', '<b>Axis</b> - normal, left, or right?', '<b>P wave</b> - atrial enlargement?', '<b>PR interval</b> - AV block?', '<b>QRS</b> - wide (bundle branch block or ventricular origin)?', '<b>ST segment and T wave</b> - ischemia?', '<b>QT interval</b> - prolonged?'] },
     { c: 'Grid basics: at 25 mm/s and 10 mm/mV, one <b>small box</b> is 0.04 s and 0.1 mV; one <b>large box</b> (five small) is 0.20 s and 0.5 mV. Rate, intervals, and amplitudes are all read off this grid.' }],
    { type: 'twelve', params: P.normal, caption: 'A normal 12-lead. Anchor every read to what normal looks like.' }, null);

  add('Foundations', 'Waveforms, intervals, and segments',
    [{ p: 'A single beat is built from a small set of components, and naming them cold is the foundation for everything else. The <b>P wave</b> is atrial depolarization. The <b>PR interval</b> (P onset to QRS onset, normally 120 to 200 ms) is the time conduction spends crossing the AV node. The <b>QRS</b> is ventricular depolarization, normally under 120 ms. The <b>ST segment and T wave</b> together are ventricular repolarization, and the <b>QT interval</b> spans the whole of ventricular electrical activity.' },
     { p: 'The P wave is a low, rounded bump that sits just before the QRS. Being able to find it instantly is what lets you answer the two questions that dominate rhythm interpretation: is there a P before every QRS, and a QRS after every P?' }],
    { type: 'none' },
    { type: 'hotspot', params: P.normal, lead: 'II', target: 'p', dur: 1.7, prompt: 'Click the P wave in any beat.', explain: 'It is the small rounded deflection before the QRS - atrial depolarization.' });

  add('Foundations', 'Finding the QRS complex',
    [{ p: 'The QRS is the tall, sharp spike of ventricular depolarization. It drives your rate count and your rhythm read, and its <b>width</b> is one of the most important single measurements on the tracing: a QRS wider than 120 ms (three small boxes) means the impulse did not travel down the normal fast conduction system - think bundle branch block, ventricular origin, pacing, or a metabolic cause such as hyperkalemia.' },
     { p: 'Get in the habit of measuring QRS width on every ECG. A narrow QRS reassures you the ventricles were activated normally from above; a wide one is a branch point in your entire interpretation.' }],
    { type: 'none' },
    { type: 'hotspot', params: P.normal, lead: 'II', target: 'qrs', dur: 1.7, prompt: 'Click the QRS complex.', explain: 'The tall sharp spike - ventricular depolarization, normally under 120 ms wide.' });

  add('Foundations', 'The ST segment - where ischemia hides',
    [{ p: 'The ST segment is the flat stretch between the end of the QRS and the start of the T wave. On a normal tracing it sits right on the baseline. When a coronary artery occludes, this is the first place the injury shows: the segment lifts up (<b>elevation</b>) in the leads facing the infarct, and often pushes down (<b>depression</b>) in the leads on the opposite side.' },
     { p: 'Because the ST segment is subtle, you have to look for it deliberately in every lead, comparing it to the baseline (the TP segment between beats). A millimetre of elevation in two neighbouring leads can be the difference between sending a patient home and activating the cath lab.' }],
    { type: 'none' },
    { type: 'hotspot', params: P.normal, lead: 'II', target: 'st', dur: 1.7, prompt: 'Click the ST segment.', explain: 'The flat stretch right after the QRS and before the T wave. Elevation or depression here signals injury or ischemia.' });

  add('Foundations', 'The T wave',
    [{ p: 'The T wave is ventricular repolarization - the recovery phase. Normally it is upright in most leads (I, II, V3 to V6), smooth, and asymmetric, with a gentle upstroke and a slightly steeper downstroke. Its shape carries a surprising amount of information.' },
     { b: ['<b>Tall, peaked, narrow</b> T waves - hyperkalemia, or the hyperacute phase of an early MI.', '<b>Deep symmetric inversions</b> in V2 to V3 - Wellens pattern, a warning of critical proximal LAD stenosis.', '<b>Flattening with a following U wave</b> - hypokalemia.', '<b>Inversions</b> more broadly - ischemia, strain, or sometimes a normal variant.'] },
     { p: 'Always read the T wave together with the ST segment and the QT interval - they are one repolarization story.' }],
    { type: 'none' },
    { type: 'hotspot', params: P.normal, lead: 'II', target: 't', dur: 1.7, prompt: 'Click the T wave.', explain: 'The rounded deflection after the ST segment - ventricular repolarization.' });

  // ---------- RATE ----------
  add('Rate', 'The rule of 300',
    [{ p: 'For a regular rhythm, the fastest way to estimate rate is the rule of 300: count the number of large boxes between two consecutive R waves and divide 300 by that number. Memorize the sequence for one through six boxes: <b>300, 150, 100, 75, 60, 50</b>.' },
     { p: 'If you need more precision, use the 1500 method: 1500 divided by the number of <i>small</i> boxes between R waves. Both work only when the rhythm is regular, because they assume the next R-R interval will match the one you measured.' }],
    { type: 'strip', params: P.normal, lead: 'II', dur: 2.6 },
    { type: 'mcq', question: 'Regular rhythm with about 4 large boxes between R waves. What is the rate?', options: ['~150 bpm', '~100 bpm', '~75 bpm', '~50 bpm'], correct: 2, explain: '300 divided by 4 large boxes is about 75 bpm. This is normal sinus territory.' });

  add('Rate', 'Bradycardia',
    [{ p: 'Bradycardia is a rate under 60. Widen the R-R spacing and the rule of 300 still applies - here the boxes between beats stretch out, and 300 divided by that larger number gives a small rate.' },
     { p: 'A slow rate is a finding, not a diagnosis. Ask why: is it sinus bradycardia (a P before every QRS), a junctional or ventricular escape (no normal P), or a high-grade AV block? The answer changes everything about management.' }],
    { type: 'strip', params: P.brady, lead: 'II', dur: 3.2 },
    { type: 'mcq', question: 'Rate about 40, regular, with a normal P before every QRS. Best label?', options: ['Sinus bradycardia', 'Complete heart block', 'Junctional rhythm', 'Atrial fibrillation'], correct: 0, explain: 'A consistent upright P before every QRS with a fixed PR is sinus. Under 60 makes it sinus bradycardia.' });

  add('Rate', 'Tachycardia and the 6-second method',
    [{ p: 'Tachycardia is a rate over 100. When the rhythm is <b>irregular</b>, the rule of 300 fails because no two R-R intervals match. Instead, use the 6-second method: the standard strip is 10 seconds long, so count the R waves across 30 large boxes (6 seconds) and multiply by 10 - or count across the whole strip and multiply by 6.' },
     { p: 'This is the go-to method for atrial fibrillation and other irregular rhythms, where you want an average ventricular rate rather than a single-interval estimate.' }],
    { type: 'strip', params: P.afib, lead: 'II', dur: 3.6, caption: 'Irregular rhythm - count over a fixed window, do not use the rule of 300.' },
    { type: 'mcq', question: 'The rhythm is irregular and fast. Which method gives the most reliable rate?', options: ['Rule of 300 on one R-R interval', 'The 6-second (or full-strip) count', '1500 method on one interval', 'It cannot be estimated'], correct: 1, explain: 'For irregular rhythms, average the rate over a fixed time window. Single-interval methods assume regularity.' });

  // ---------- RHYTHM ----------
  add('Rhythm', 'Is it sinus?',
    [{ p: 'Sinus rhythm means the sinoatrial node is the pacemaker. Three criteria confirm it:' },
     { b: ['A <b>P wave before every QRS</b>, and a QRS after every P.', 'The P wave is <b>upright in leads I and II</b> (and inverted in aVR), because the impulse travels down and to the left.', 'The PR interval is constant.'] },
     { p: 'The best leads to interrogate atrial activity are <b>II and V1</b> - II because the P wave is usually tallest and clearest there, and V1 because it can reveal biphasic P waves and flutter or fibrillatory activity.' }],
    { type: 'strip', params: P.normal, lead: 'II', dur: 2.6, caption: 'Normal sinus: an upright P before each QRS, constant PR.' }, null);

  add('Rhythm', 'Sinus bradycardia',
    [{ p: 'Sinus bradycardia is a normal sinus mechanism at a rate under 60. Every P wave conducts, the PR is normal, and the only abnormality is the slow rate. It is extremely common and often physiologic - athletes, sleep, high vagal tone.' },
     { p: 'It becomes clinically important when it is symptomatic (fatigue, presyncope), drug-induced (beta blockers, calcium channel blockers, digoxin), or a sign of sinus node disease. Always reconcile the rhythm with the patient in front of you.' }],
    { type: 'strip', params: P.brady, lead: 'II', dur: 3.2 }, null);

  add('Rhythm', 'Sinus tachycardia',
    [{ p: 'Sinus tachycardia is a normal sinus mechanism at a rate over 100. There is still a P before every QRS; the P waves simply come faster and may start to merge with the preceding T wave. It is almost always a <b>response</b> to something - pain, fever, hypovolemia, anemia, hypoxia, anxiety, thyrotoxicosis, or a drug.' },
     { p: 'The clinical move is to treat the cause, not the number. A regular narrow tachycardia in the 150s should always prompt a second thought (flutter with 2:1 block often sits right at 150), but a gradually varying sinus tach that speeds up and slows with the clinical situation is usually just the heart doing its job.' }],
    { type: 'strip', params: P.tachy, lead: 'II', dur: 2.4 }, null);

  add('Rhythm', 'Premature beats and irregularity',
    [{ p: 'Not every irregular rhythm is atrial fibrillation. Premature atrial contractions (PACs) and premature ventricular contractions (PVCs) interrupt an otherwise regular sinus rhythm with an early beat, and are extremely common and usually benign.' },
     { b: ['<b>PAC</b>: an early, often abnormally-shaped P wave, followed by a normal narrow QRS.', '<b>PVC</b>: an early, wide, bizarre QRS with no preceding P, usually followed by a compensatory pause.', '<b>Regularly irregular</b> (a repeating pattern) suggests grouped beating or a block; <b>irregularly irregular</b> (no pattern at all) suggests atrial fibrillation.'] },
     { p: 'When you see irregularity, decide first whether it is patterned or chaotic - that single distinction narrows the differential dramatically.' }],
    { type: 'strip', params: P.normal, lead: 'II', dur: 3.0, caption: 'Reference sinus rhythm. On a real tracing, watch for early or wide interruptions.' }, null);

  // ---------- AXIS ----------
  add('Axis', 'How to read the axis',
    [{ p: 'The QRS axis is the net direction of ventricular depolarization in the frontal plane. A fast, reliable estimate comes from just two leads - <b>I and aVF</b> - by asking whether the net QRS in each is positive (mostly up) or negative (mostly down).' },
     { b: ['I <b>up</b>, aVF <b>up</b> - <b>normal</b> axis.', 'I <b>up</b>, aVF <b>down</b> - <b>left</b> axis deviation.', 'I <b>down</b>, aVF <b>up</b> - <b>right</b> axis deviation.', 'Both <b>down</b> - extreme (northwest) axis.'] },
     { p: 'Lead II helps refine borderline left axis: if II is also net negative, left axis deviation is confirmed.' }],
    { type: 'twelve', params: P.axisNormal, caption: 'Normal axis: I and aVF are both net positive.' }, null);

  add('Axis', 'Normal axis',
    [{ p: 'When both lead I and lead aVF are net positive, the depolarization vector points down and to the left - into the bulk of the left ventricle - which is normal. The formal range is roughly -30 to +90 degrees.' },
     { p: 'Practice reading it directly off the two leads below rather than doing arithmetic. With repetition, the pattern becomes instant.' }],
    { type: 'none' },
    { type: 'axis', params: P.axisNormal, answer: 0, note: 'Lead I positive and aVF positive - the vector points down and to the left - normal axis.' });

  add('Axis', 'Left axis deviation',
    [{ p: 'In left axis deviation, lead I stays positive but aVF turns negative - the vector has swung upward and to the left. The most common cause is <b>left anterior fascicular block</b>; inferior MI (with loss of inferior forces) is another classic cause, as are some conduction and structural abnormalities.' },
     { p: 'Confirm borderline cases with lead II: a negative II supports true LAD (an axis more negative than -30 degrees).' }],
    { type: 'none' },
    { type: 'axis', params: P.axisLAD, answer: 1, note: 'Lead I positive, aVF negative - left axis deviation. Check lead II (also negative here) to confirm. Think LAFB or inferior MI.' });

  add('Axis', 'Right axis deviation',
    [{ p: 'In right axis deviation, lead I turns negative while aVF stays positive - the vector points down and to the right. Causes include <b>right ventricular hypertrophy</b>, acute right heart strain (as in pulmonary embolism), lateral MI, and left posterior fascicular block. In tall thin young people a mildly rightward axis can be a normal variant.' },
     { p: 'Right axis plus a dominant R in V1 is a useful RVH signature; right axis in a breathless, tachycardic patient should raise PE.' }],
    { type: 'none' },
    { type: 'axis', params: P.axisRAD, answer: 2, note: 'Lead I negative, aVF positive - right axis deviation. Think RVH, PE, or lateral MI.' });

  // ---------- P WAVE & CHAMBERS ----------
  add('P wave', 'The normal P wave',
    [{ p: 'A normal P wave is under 0.12 s wide (under three small boxes) and under 2.5 mm tall in lead II. It is upright in I and II and inverted in aVR. Because the right atrium depolarizes first and the left atrium second, the P wave is really two overlapping humps - and each atrium, when enlarged, distorts its own half of the wave.' }],
    { type: 'strip', params: P.normal, lead: 'II', dur: 2.0, amp: 70, caption: 'Normal P wave in lead II - small, rounded, under 2.5 mm and under 0.12 s.' }, null);

  add('P wave', 'Left atrial enlargement',
    [{ p: 'Left atrial enlargement broadens and often notches the <b>second</b> hump of the P wave - the left-atrial portion. In lead II the P becomes wide (over 0.12 s, three small boxes) and bifid, a pattern historically called <b>P-mitrale</b>. In V1 it produces a deep, wide terminal negative deflection.' },
     { p: 'Causes track with left atrial pressure or volume load: mitral valve disease, left ventricular failure, and long-standing hypertension.' }],
    { type: 'strip', params: P.lae, lead: 'II', dur: 2.0, amp: 70, caption: 'Broad, notched P wave (P-mitrale) - left atrial enlargement.' }, null);

  add('P wave', 'Right atrial enlargement',
    [{ p: 'Right atrial enlargement amplifies the <b>first</b> hump - the right-atrial portion - producing a tall, peaked P wave over 2.5 mm in lead II, historically called <b>P-pulmonale</b>. The width stays normal because it is the amplitude, not the duration, that increases.' },
     { p: 'Causes reflect right heart pressure or volume load: pulmonary hypertension, chronic lung disease, tricuspid disease, and congenital lesions.' }],
    { type: 'strip', params: P.rae, lead: 'II', dur: 2.0, amp: 70, caption: 'Tall, peaked P wave (P-pulmonale) - right atrial enlargement.' }, null);

  add('P wave', 'Left ventricular hypertrophy',
    [{ p: 'Left ventricular hypertrophy shows up as large QRS <b>voltages</b>, because a thicker muscle generates a bigger electrical signal. The most-used bedside rule is <b>Sokolow-Lyon</b>: the depth of S in V1 plus the height of R in V5 or V6 exceeding 35 mm.' },
     { b: ['Deep S waves in V1 and V2.', 'Tall R waves in V5, V6, and often aVL and I.', 'Frequently a lateral "strain" pattern - down-sloping ST depression and T inversion in the lateral leads.'] },
     { p: 'LVH matters not only as a marker of hypertensive or valvular heart disease, but because its strain pattern can mask or mimic ischemia.' }],
    { type: 'twelve', params: P.lvh, tint: { V1: '#c62828', V2: '#c62828', V5: '#c62828', V6: '#c62828' }, caption: 'Deep S in V1-V2 plus tall R in V5-V6 (Sokolow-Lyon) - LVH.' },
    { type: 'mcq', question: 'Deep S in V1 plus tall R in V5-V6 exceeding 35 mm. Which criterion, and what does it indicate?', options: ['Sokolow-Lyon - LVH', 'MaRRoW - RBBB', 'WiLLiaM - LBBB', 'Sgarbossa - ischemia in LBBB'], correct: 0, explain: 'Sokolow-Lyon voltage criteria for left ventricular hypertrophy. Watch for an accompanying lateral strain pattern.' });

  add('P wave', 'Right ventricular hypertrophy',
    [{ p: 'The normal ECG is dominated by the much larger left ventricle, so V1 (which faces the right ventricle) has a small R and deep S. When the right ventricle hypertrophies, it generates enough force to reverse that: V1 develops a <b>dominant R wave</b> (R greater than S), and the axis swings <b>rightward</b>. A right-sided strain pattern (T inversion in V1 to V3) often accompanies it.' },
     { p: 'A tall R in V1 is always worth a pause - the differential is RVH, posterior MI, RBBB, and WPW, and the rest of the tracing usually tells you which.' }],
    { type: 'twelve', params: P.rvh, tint: { V1: '#c62828', I: '#1565c0' }, caption: 'Dominant R in V1 with right axis - RVH.' }, null);

  // ---------- TACHYARRHYTHMIAS ----------
  add('Tachyarrhythmias', 'The tachyarrhythmia framework',
    [{ p: 'Fast rhythms are far less intimidating when you sort them the same way every time. First, the only question that cannot wait: is the patient <b>stable or unstable</b>? An unstable tachycardia (hypotension, ischemia, altered mentation, heart failure) goes to electrical cardioversion regardless of the exact mechanism.' },
     { p: 'Once you have decided a rhythm is stable enough to analyze, sort it on two axes:' },
     { b: ['<b>QRS width</b>: narrow (under 120 ms, supraventricular) versus wide (over 120 ms).', '<b>Regularity</b>: regular versus irregular.'] },
     { c: 'Golden rule: a <b>wide-complex tachycardia is ventricular tachycardia until proven otherwise</b>, especially in a patient with prior MI or structural heart disease. Do not talk yourself out of it.' }],
    { type: 'none' }, null);

  add('Tachyarrhythmias', 'Atrial fibrillation',
    [{ p: 'Atrial fibrillation is the most common sustained arrhythmia. The atria are not contracting in an organized way, so there are <b>no P waves</b> - just a fibrillatory baseline - and the AV node passes impulses through erratically, giving an <b>irregularly irregular</b> ventricular response with a narrow QRS.' },
     { b: ['<b>Etiology</b> to screen for: metabolic (hyperthyroid, acute illness), drugs (alcohol, stimulants, salbutamol), cardiac (valvular, ischemic), and cardiopulmonary (PE, OSA, COPD).', '<b>Rate versus rhythm control</b>: often rate control first, with rhythm control in selected patients.', '<b>Anticoagulation</b>: driven by stroke risk (CHADS2-VASc), the decision that most affects long-term outcome.'] }],
    { type: 'strip', params: P.afib, lead: 'II', dur: 3.6, caption: 'No P waves, irregularly irregular - atrial fibrillation.' },
    { type: 'mcq', question: 'Irregularly irregular, narrow QRS, no discernible P waves. Diagnosis?', options: ['Atrial flutter', 'Atrial fibrillation', 'Multifocal atrial tachycardia', 'Sinus arrhythmia'], correct: 1, explain: 'No organized atrial activity plus an irregularly irregular ventricular response is atrial fibrillation.' });

  add('Tachyarrhythmias', 'Atrial flutter',
    [{ p: 'Atrial flutter is an organized macro-reentrant atrial rhythm, usually circling the cavotricuspid isthmus of the right atrium at about <b>300/min</b>. This produces a continuous <b>sawtooth</b> baseline of flutter (F) waves, best seen in the inferior leads (II, III, aVF) and V1.' },
     { p: 'The AV node cannot pass every flutter wave, so it conducts in a ratio - commonly <b>2:1</b>, giving a ventricular rate right around 150. That is why any regular narrow tachycardia at almost exactly 150 should make you hunt for flutter waves. Flutter is difficult to rate-control but responds very well to cardioversion and ablation.' }],
    { type: 'strip', params: P.flutter, lead: 'II', dur: 3.2, caption: 'Sawtooth flutter waves; every second one conducts (2:1), rate about 150.' },
    { type: 'mcq', question: 'A regular narrow tachycardia at exactly 150 with a sawtooth baseline. Most likely?', options: ['Sinus tachycardia', 'Atrial flutter with 2:1 block', 'AVNRT', 'Atrial fibrillation'], correct: 1, explain: 'Sawtooth F waves at 300 with 2:1 conduction give a ventricular rate of 150 - classic atrial flutter.' });

  add('Tachyarrhythmias', 'AVNRT',
    [{ p: 'AV nodal reentrant tachycardia is the most common paroxysmal SVT. A reentry circuit forms within or around the AV node, producing a <b>regular, narrow-complex tachycardia</b> typically between 140 and 280. It starts and stops abruptly ("paroxysmal") and often presents in young, otherwise healthy patients with sudden palpitations.' },
     { p: 'P waves are usually buried in the QRS or appear as a small distortion at its end (a pseudo-R in V1), because the atria and ventricles depolarize almost simultaneously. Vagal maneuvers or adenosine, which transiently block the AV node, terminate it or unmask the underlying atrial activity.' }],
    { type: 'strip', params: P.avnrt, lead: 'II', dur: 2.4, caption: 'Regular, narrow, fast, no clearly visible P waves - AVNRT.' }, null);

  add('Tachyarrhythmias', 'AVRT and Wolff-Parkinson-White',
    [{ p: 'In AV reentrant tachycardia, the reentry circuit uses an <b>accessory pathway</b> - an extra muscular connection between atria and ventricles - in addition to the AV node. The classic substrate is Wolff-Parkinson-White.' },
     { b: ['At baseline (in sinus rhythm), WPW shows a <b>short PR interval</b> (under 120 ms) and a <b>delta wave</b> - a slurred, early upstroke to the QRS - because the accessory pathway pre-excites the ventricle before the AV node catches up.', 'During tachycardia the rhythm is a regular SVT.', 'The danger is atrial fibrillation conducting rapidly down the accessory pathway, which can degenerate into ventricular fibrillation - a reason AV-nodal blocking drugs can be hazardous in pre-excited AF.'] }],
    { type: 'strip', params: P.wpw, lead: 'II', dur: 2.2, caption: 'Short PR with a slurred delta-wave upstroke (synthesized) - WPW pre-excitation.' }, null);

  add('Tachyarrhythmias', 'Multifocal atrial tachycardia',
    [{ p: 'Multifocal atrial tachycardia (MAT) is an <b>irregular</b> narrow-complex tachycardia defined by <b>at least three different P-wave morphologies</b>, reflecting several competing atrial ectopic foci, with varying PR intervals. If the rate is under 100 the same picture is called a wandering atrial pacemaker.' },
     { p: 'MAT is a rhythm of the sick chest - it is strongly associated with severe COPD, pulmonary hypertension, and acute illness with high catecholamine states. It is frequently mistaken for atrial fibrillation; the tell is that MAT has clear (if varied) P waves, whereas AF has none. Treatment centres on the underlying disease.' }],
    { type: 'strip', params: P.mat, lead: 'II', dur: 3.4, caption: 'Irregular with varying P morphology (synthesized) - MAT. Look for at least three P shapes.' }, null);

  add('Tachyarrhythmias', 'Monomorphic ventricular tachycardia',
    [{ p: 'Ventricular tachycardia is a <b>wide, regular</b> tachycardia arising below the AV node. In monomorphic VT every beat looks the same, reflecting a fixed reentry circuit - most often around the scar of an old infarct. Sustained VT (over 30 s) is a medical emergency.' },
     { b: ['Clues that a wide tachycardia is VT rather than SVT with aberrancy: <b>AV dissociation</b> (P waves marching through independently), <b>fusion and capture beats</b>, very wide QRS, and a concordant precordial pattern.', 'Management: <b>unstable</b> to synchronized cardioversion; <b>stable</b> to antiarrhythmics (amiodarone, procainamide) with pads on.', '<b>Polymorphic</b> VT (varying morphology) points instead to acute ischemia or, in the setting of a long QT, torsades de pointes.'] }],
    { type: 'strip', params: P.vt, lead: 'II', dur: 2.4, amp: 40, caption: 'Wide, fast, regular, uniform beats - monomorphic VT.' },
    { type: 'mcq', question: 'A wide-complex regular tachycardia in a 70-year-old with a prior anterior MI. Safest working diagnosis?', options: ['SVT with aberrancy', 'Ventricular tachycardia', 'Sinus tachycardia', 'Artifact'], correct: 1, explain: 'A wide-complex tachycardia with structural heart disease is VT until proven otherwise. Treat it as VT.' });

  add('Tachyarrhythmias', 'Wide-complex tachycardia: VT vs SVT with aberrancy',
    [{ p: 'Not every wide tachycardia is VT, but you should assume it is until the evidence is overwhelming. SVT with aberrancy is a supraventricular rhythm conducted with a bundle branch block pattern, which widens the QRS and can mimic VT.' },
     { b: ['Features favouring <b>VT</b>: AV dissociation, capture or fusion beats, QRS wider than 140 ms, extreme axis, and a history of structural heart disease or prior MI.', 'Features favouring <b>aberrancy</b>: a typical RBBB or LBBB morphology, a known baseline bundle branch block that matches, and onset with a preceding P wave.', 'When in doubt, treat as VT. Giving an AV-nodal blocker to VT can be catastrophic; treating VT as if it were VT is safe.'] }],
    { type: 'none' }, null);

  // ---------- BRADYCARDIA & BLOCK ----------
  add('Bradycardia & block', 'Approach to bradycardia',
    [{ p: 'When the rate is slow, work through cause and level. First separate <b>reversible</b> from likely-permanent causes. A useful memory aid for reversible causes is DIMS:' },
     { b: ['<b>D</b>rugs - beta blockers, calcium channel blockers, digoxin, amiodarone, clonidine, even glaucoma eye drops.', '<b>I</b>schemia and Infection (Lyme, endocarditis).', '<b>M</b>etabolic - hyperkalemia, hypothyroidism, hypothermia, hypoxia.', '<b>S</b>tructural - raised intracranial pressure, post-cardiac-surgery, infiltrative disease.'] },
     { p: 'Then localize the problem: is the sinus node slow (sinus bradycardia), or is conduction failing at the AV node or below (heart block)? The PR interval and the P-to-QRS relationship answer that.' }],
    { type: 'strip', params: P.brady, lead: 'II', dur: 3.2 }, null);

  add('Bradycardia & block', 'First-degree AV block',
    [{ p: 'First-degree AV block is really a <b>conduction delay</b>, not a true block: every P wave still conducts to a QRS, but the PR interval is uniformly prolonged beyond 200 ms (one large box). Nothing is dropped, and the rhythm is regular.' },
     { p: 'In isolation it is usually benign and often needs no treatment beyond reviewing AV-nodal drugs and electrolytes. It becomes relevant when it accompanies other conduction disease or is markedly prolonged.' }],
    { type: 'strip', params: P.firstDeg, lead: 'II', dur: 3.0, caption: 'Every P conducts, but the PR is long (over 200 ms) - first-degree AV block.' },
    { type: 'mcq', question: 'Every P is followed by a QRS with a fixed, long PR interval. No dropped beats. Which block?', options: ['First-degree AV block', 'Mobitz I', 'Mobitz II', 'Complete heart block'], correct: 0, explain: 'A constant, prolonged PR with 1:1 conduction and no dropped beats is first-degree AV block.' });

  add('Bradycardia & block', 'Second-degree AV block: Mobitz I (Wenckebach)',
    [{ p: 'In Mobitz I (Wenckebach) the AV node fatigues progressively: the <b>PR interval lengthens beat to beat</b> until a P wave finally fails to conduct and a QRS is dropped, after which the cycle resets. The dropped beat produces group beating - clusters of beats separated by a pause.' },
     { p: 'The block is at the level of the AV node itself, it is usually benign, and it frequently reflects high vagal tone or AV-nodal drugs. The single distinguishing feature from the more dangerous Mobitz II is that <b>progressive PR lengthening</b> before the drop.' },
     { c: 'Note: the strip below shows a dropped beat to illustrate the pause. On a real Wenckebach tracing, measure the PR on each conducted beat before the drop - you should see it stretch.' }],
    { type: 'strip', params: P.mobitz, lead: 'II', dur: 3.6, caption: 'A dropped beat with group beating - in true Wenckebach the PR lengthens before the drop.' }, null);

  add('Bradycardia & block', 'Second-degree AV block: Mobitz II',
    [{ p: 'In Mobitz II the PR interval on conducted beats stays <b>constant</b>, and then a QRS is dropped <b>without warning</b> - no progressive lengthening. The block is <b>infranodal</b> (in the His-Purkinje system), which makes it unstable and prone to sudden progression to complete heart block.' },
     { p: 'This is the dangerous second-degree block. In a symptomatic patient, or after an anterior MI, Mobitz II is a pacemaker conversation - do not wait for it to declare itself as complete block.' }],
    { type: 'strip', params: P.mobitz, lead: 'II', dur: 3.6, caption: 'Constant PR on conducted beats, then a sudden dropped QRS - Mobitz II.' },
    { type: 'mcq', question: 'Constant PR, then an unexpected dropped QRS, in a patient with a recent anterior MI. Concern and action?', options: ['Benign - reassure', 'Mobitz II - consider pacing', 'First-degree - review meds only', 'Normal variant'], correct: 1, explain: 'Constant PR with sudden dropped beats is Mobitz II - infranodal and unpredictable. It trends toward a pacemaker.' });

  add('Bradycardia & block', 'Third-degree (complete) heart block',
    [{ p: 'In complete heart block, <b>no</b> atrial impulses reach the ventricles. The atria and ventricles beat entirely independently: the P waves march out at their own (usually faster) rate, the QRS complexes appear at their own slow <b>escape</b> rate, and the PR interval is random because there is no relationship between them - this is <b>AV dissociation</b>.' },
     { b: ['A narrow escape (around 40 to 50) suggests a junctional pacemaker - relatively reliable.', 'A wide, very slow escape (20 to 40) suggests a ventricular pacemaker - unreliable and dangerous.', 'The diagnosis is a relationship finding: map every P and every QRS and confirm they ignore each other.'] },
     { p: 'Symptomatic complete heart block needs pacing - transcutaneous as a bridge, then transvenous or permanent.' }],
    { type: 'strip', params: P.chb, lead: 'II', dur: 4.0, caption: 'P waves and QRS complexes at independent rates - complete AV dissociation.' }, null);

  add('Bradycardia & block', 'Junctional and escape rhythms',
    [{ p: 'When the sinus node fails or is blocked, lower pacemakers take over to keep the heart beating - these are <b>escape rhythms</b>, a safety mechanism rather than a primary problem.' },
     { b: ['<b>Junctional escape</b> (around 40 to 60): a narrow QRS with either no P wave, or an inverted P just before or after the QRS, because the impulse originates near the AV junction.', '<b>Ventricular escape</b> (around 20 to 40): a wide, slow QRS arising from the ventricle itself - the last-resort pacemaker.'] },
     { p: 'Escape rhythms are the appropriate response to a pause; the clinical task is to find and treat why the higher pacemaker stopped, not to suppress the escape.' }],
    { type: 'strip', params: P.junctional, lead: 'II', dur: 3.2, caption: 'Narrow QRS, no preceding P - a junctional escape rhythm.' }, null);

  // ---------- BUNDLE BRANCH BLOCKS ----------
  add('Bundle branch blocks', 'RBBB - look at V1',
    [{ p: 'A bundle branch block widens the QRS beyond 120 ms because one ventricle is activated late, cell-to-cell, rather than through the fast conduction system. To tell which branch is blocked, look at V1.' },
     { p: 'In right bundle branch block, the right ventricle depolarizes late, producing the characteristic <b>rSR-prime</b> ("bunny ears") in V1 and a wide terminal S wave in the lateral leads (I, V6). The mnemonic is <b>MaRRoW</b>: an M-shaped complex in V1 equals Right bundle. Isolated RBBB can be a normal finding.' }],
    { type: 'strip', params: P.rbbb, lead: 'V1', dur: 1.9, caption: 'rSR-prime in V1 - the bunny ears of RBBB.' },
    { type: 'mcq', question: 'Wide QRS with an rSR-prime ("bunny ears") in V1. Which is it?', options: ['LBBB', 'RBBB', 'Ventricular paced', 'Normal'], correct: 1, explain: 'rSR-prime in the right-sided lead V1 is RBBB (MaRRoW). Isolated RBBB is often benign, unlike a new LBBB.' });

  add('Bundle branch blocks', 'LBBB - look laterally',
    [{ p: 'In left bundle branch block, the left ventricle depolarizes late, producing a <b>broad, notched, monophasic R wave</b> in the lateral leads (I, aVL, V5, V6) and a deep, wide QS complex in V1. The mnemonic is <b>WiLLiaM</b>: a W in V1 and an M in V6 equals Left bundle. The ST segments and T waves are normally <b>discordant</b> - pointing opposite to the main QRS deflection.' },
     { c: 'A <b>new</b> LBBB is always significant - unlike isolated RBBB, it should never be dismissed and, with ischemic symptoms, is treated as a STEMI equivalent in the right context. LBBB also distorts the ST segments so much that ordinary STEMI criteria fail; use the <b>Sgarbossa</b> criteria instead.' }],
    { type: 'strip', params: P.lbbb, lead: 'V6', dur: 1.9, caption: 'Broad, monophasic R in V6 - LBBB.' }, null);

  add('Bundle branch blocks', 'RBBB across the 12-lead',
    [{ p: 'Seeing a block on the full 12-lead helps you register the whole pattern rather than a single lead. In RBBB, scan for the wide QRS, then confirm the rSR-prime in V1 (and often V2), and the slurred wide terminal S in I and V6.' },
     { p: 'The frontal-plane axis in isolated RBBB is usually normal - if it is markedly deviated, suspect an additional fascicular block (bifascicular block), which carries more weight, especially with syncope.' }],
    { type: 'twelve', params: P.rbbb, tint: { V1: '#c62828', V6: '#c62828', I: '#c62828' }, caption: 'RBBB: rSR-prime in V1, wide terminal S in I and V6.' }, null);

  add('Bundle branch blocks', 'LBBB across the 12-lead and Sgarbossa',
    [{ p: 'On the full 12-lead, LBBB gives broad monophasic R waves marching across the lateral leads and deep QS complexes in the right precordial leads, with discordant ST/T throughout. Because this baseline already distorts the ST segments, you cannot read ischemia the usual way.' },
     { b: ['<b>Concordant</b> ST elevation of 1 mm or more (ST in the same direction as the QRS) is highly specific for infarction.', '<b>Concordant</b> ST depression of 1 mm in V1 to V3.', '<b>Excessively discordant</b> ST elevation (disproportionate to the QRS).'] },
     { p: 'These Sgarbossa findings are how you catch an MI hiding under an LBBB.' }],
    { type: 'twelve', params: P.lbbb, tint: { V1: '#1565c0', V6: '#c62828', I: '#c62828' }, caption: 'LBBB: deep QS in V1, broad R laterally, discordant ST/T.' }, null);

  // ---------- ISCHEMIA ----------
  add('Ischemia', 'ST elevation, depression, and the spectrum',
    [{ p: 'Acute coronary syndromes live on a spectrum, and the ST segment separates them. Complete occlusion of an epicardial artery injures the full thickness of the wall and lifts the ST segment - a <b>STEMI</b>, the leads facing the infarct showing elevation. Partial occlusion or demand ischemia typically causes ST <b>depression</b> and T inversion without elevation - the <b>NSTEMI / unstable angina</b> end of the spectrum, distinguished by troponin.' },
     { b: ['<b>ST elevation</b> in two or more contiguous leads, with a convincing story, is a STEMI - activate the cath lab.', '<b>ST depression</b> can be primary ischemia, a reciprocal change, or drug/strain effect.', '<b>Reciprocal depression</b> in the mirror territory raises the specificity of a STEMI and helps localize the culprit.'] }],
    { type: 'none' }, null);

  add('Ischemia', 'Anterior STEMI (LAD)',
    [{ p: 'The anterior wall is supplied by the left anterior descending artery, and its leads are the <b>precordials V1 to V4</b> (septal V1 to V2, anterior V3 to V4). ST elevation here, maximal in V2 to V3, is an anterior STEMI - the LAD is nicknamed the widow-maker because it subtends a large territory.' },
     { p: 'Look for reciprocal ST depression inferiorly (II, III, aVF), and remember that tall, hyperacute T waves in V2 to V3 can precede the elevation in the earliest minutes.' }],
    { type: 'twelve', params: P.anterior, tint: { V1: '#e65100', V2: '#e65100', V3: '#e65100', V4: '#e65100' }, caption: 'ST elevation V1-V4 - anterior STEMI, LAD territory.' },
    { type: 'hotspot', params: P.anterior, lead: 'V2', target: 'st', dur: 1.7, prompt: 'This is lead V2. Click the abnormally elevated segment.', explain: 'The ST segment is lifted off the baseline - anterior injury from an LAD occlusion.' });

  add('Ischemia', 'Inferior STEMI (RCA)',
    [{ p: 'The inferior wall is usually supplied by the right coronary artery, and its leads are <b>II, III, and aVF</b>. ST elevation there, classically with III taller than II, is an inferior STEMI. The reciprocal change lives in the high-lateral leads I and aVL.' },
     { p: 'Two additional moves matter in inferior MI: check <b>V1 and right-sided leads</b> for right ventricular involvement (which makes nitrates dangerous), and watch for bradycardia and AV block, since the RCA often supplies the AV node.' }],
    { type: 'twelve', params: P.inferior, tint: { II: '#e65100', III: '#e65100', aVF: '#e65100', I: '#1565c0', aVL: '#1565c0' }, caption: 'ST elevation II, III, aVF with reciprocal depression in I, aVL - inferior STEMI.' },
    { type: 'mcq', question: 'ST elevation in II, III, and aVF. Territory and usual culprit artery?', options: ['Anterior - LAD', 'Lateral - circumflex', 'Inferior - RCA', 'Septal - LAD'], correct: 2, explain: 'II, III, aVF are the inferior leads, usually the RCA. Check for RV involvement and reciprocal change in I and aVL.' });

  add('Ischemia', 'Lateral STEMI (circumflex)',
    [{ p: 'The lateral wall is supplied by the circumflex (and diagonal branches), and its leads are <b>I and aVL</b> (high lateral) and <b>V5 to V6</b> (low lateral). ST elevation across these leads is a lateral STEMI, with reciprocal depression inferiorly.' },
     { p: 'Circumflex occlusions are notorious for being electrocardiographically <b>quiet</b> - a normal-looking ECG in a patient with ongoing ischemic pain should not reassure you, and may warrant posterior leads or early cardiology involvement.' }],
    { type: 'twelve', params: P.lateral, tint: { I: '#e65100', aVL: '#e65100', V5: '#e65100', V6: '#e65100' }, caption: 'ST elevation I, aVL, V5-V6 - lateral STEMI, circumflex territory.' }, null);

  add('Ischemia', 'Posterior STEMI',
    [{ p: 'The posterior wall has no direct leads on a standard 12-lead, so its infarct shows up as a <b>mirror image</b> in the anterior leads. In V1 to V3 you see the reverse of what elevation would look like: <b>ST depression</b>, <b>tall R waves</b> (the reverse of a deep Q), and <b>upright T waves</b>.' },
     { p: 'Confirm by placing <b>posterior leads V7 to V9</b> around the left scapula, where you will find the actual ST elevation. Posterior STEMI is a true STEMI and an easy one to miss - anterior ST depression with tall R waves is the clue, and "no STEMI" on the front of the chest does not mean no STEMI.' }],
    { type: 'twelve', params: P.posterior, tint: { V1: '#1565c0', V2: '#1565c0', V3: '#1565c0' }, caption: 'ST depression with tall R waves in V1-V3 - the mirror of a posterior STEMI.' },
    { type: 'mcq', question: 'Marked ST depression with tall R waves in V1-V3 in an ischemic patient. Next step?', options: ['Reassure - it is just anterior ischemia', 'Obtain posterior leads V7-V9', 'Repeat in 6 hours only', 'Treat as pericarditis'], correct: 1, explain: 'This is the mirror of posterior STEMI. Posterior leads confirm it; treat as a STEMI.' });

  add('Ischemia', 'Anterolateral STEMI',
    [{ p: 'When anterior elevation extends into the lateral leads - V3 to V6 plus I and aVL - the infarct is <b>anterolateral</b>, typically a proximal LAD occlusion (sometimes with a large diagonal). This is a big territory, and reciprocal inferior depression usually accompanies it.' },
     { p: 'Naming the full territory matters because it signals the size of the infarct and the artery involved, which shapes urgency and expected complications.' }],
    { type: 'twelve', params: P.anterolateral, tint: { V3: '#e65100', V4: '#e65100', V5: '#e65100', V6: '#e65100', I: '#e65100', aVL: '#e65100', III: '#1565c0' }, caption: 'ST elevation V3-V6 plus I and aVL - anterolateral STEMI.' }, null);

  add('Ischemia', 'Wellens syndrome',
    [{ p: 'Wellens syndrome is a warning pattern, not an acute occlusion: <b>deep, symmetric T-wave inversions</b> (Type B) or biphasic T waves (Type A) in <b>V2 to V3</b>, seen in a pain-free patient who recently had chest pain. It signals a critical stenosis of the proximal LAD.' },
     { p: 'The danger is that the ECG can look almost normal between episodes and the patient feels well, yet they are at high risk of a large anterior infarct. Recognizing Wellens means <b>not</b> stress-testing them and instead referring for early angiography.' }],
    { type: 'twelve', params: P.wellens, tint: { V2: '#6a1b9a', V3: '#6a1b9a' }, caption: 'Deep symmetric T-wave inversions in V2-V3 - Wellens (critical proximal LAD).' }, null);

  add('Ischemia', 'Pericarditis versus STEMI',
    [{ p: 'Pericarditis also elevates the ST segment, but the pattern is different from a STEMI in ways you can use at the bedside.' },
     { b: ['The elevation is <b>diffuse</b> - across many territories at once (limb and precordial) - rather than confined to one artery.', 'There is <b>no reciprocal depression</b> (aside from the expected changes in aVR).', '<b>PR depression</b> is characteristic.', 'The elevation is typically <b>concave</b> ("saddle-shaped"), and the clinical story is pleuritic, positional pain, often post-viral.'] },
     { p: 'The one-line contrast: a STEMI is territorial with reciprocal change; pericarditis is diffuse without it.' }],
    { type: 'twelve', params: P.pericarditis, tint: { I: '#e65100', II: '#e65100', V3: '#e65100', V4: '#e65100', V5: '#e65100', V6: '#e65100' }, caption: 'Diffuse concave ST elevation, no reciprocal change - pericarditis.' },
    { type: 'mcq', question: 'Diffuse ST elevation across many territories with no reciprocal depression, and pleuritic positional pain. Most likely?', options: ['Anterior STEMI', 'Pericarditis', 'Inferior STEMI', 'Hyperkalemia'], correct: 1, explain: 'Diffuse concave elevation without reciprocal change (often with PR depression) is pericarditis, not a territorial STEMI.' });

  // ---------- ELECTROLYTES & QT ----------
  add('Electrolytes & QT', 'Hyperkalemia',
    [{ p: 'Hyperkalemia changes the ECG in a fairly ordered sequence as potassium climbs, and recognizing the early changes can be life-saving because the ECG sometimes moves faster than the lab.' },
     { b: ['<b>Early</b>: tall, narrow, peaked ("tented") T waves, best seen in the precordial leads.', '<b>Then</b>: the P waves flatten and the PR lengthens.', '<b>Then</b>: the QRS widens.', '<b>Late</b>: the QRS and T merge into a sine wave, the doorstep of arrest.'] },
     { c: 'Treatment order: <b>calcium first</b> to stabilize the myocardial membrane (it buys time but does not lower K), then insulin with dextrose and salbutamol to shift potassium into cells, then dialysis or other means to remove it.' }],
    { type: 'twelve', params: P.hyperK, tint: { V2: '#6a1b9a', V3: '#6a1b9a', V4: '#6a1b9a' }, caption: 'Tall, peaked, tented T waves - hyperkalemia.' }, null);

  add('Electrolytes & QT', 'Hypokalemia',
    [{ p: 'Hypokalemia does the opposite to repolarization: the T waves <b>flatten</b>, and a prominent <b>U wave</b> appears just after the T (best seen in V2 to V4), so that the "T wave" seems to have a second, low, broad hump trailing it. There is often mild ST depression, and the apparent "long QT" is frequently a QU interval as the T and U merge.' },
     { p: 'The risk is torsades de pointes, and hypokalemia potentiates digoxin toxicity. Critically, potassium replacement often fails until <b>magnesium</b> is also corrected, because low magnesium drives ongoing renal potassium wasting - replace both.' }],
    { type: 'twelve', params: P.hypoK, tint: { V2: '#6a1b9a', V3: '#6a1b9a', V4: '#6a1b9a' }, caption: 'Flattened T waves with prominent U waves - hypokalemia.' }, null);

  add('Electrolytes & QT', 'The long QT and torsades',
    [{ p: 'The QT interval spans the whole of ventricular electrical activity, and because it shortens as heart rate rises, it is corrected for rate to give the <b>QTc</b> (Bazett: QT divided by the square root of the RR interval). A normal QTc is under about 0.44 s in men and 0.46 s in women.' },
     { b: ['<b>Congenital</b> long QT syndromes raise the lifelong risk of sudden cardiac death.', '<b>Acquired</b> causes are common and often stack: low potassium, magnesium, or calcium; many drugs (antiarrhythmics, antipsychotics, antidepressants, some antibiotics and antiemetics); bradycardia; and ischemia.'] },
     { p: 'The feared consequence is <b>torsades de pointes</b>, a polymorphic VT that twists around the baseline. Management is removing offenders, repleting electrolytes (magnesium especially), and treating the substrate.' }],
    { type: 'twelve', params: P.longQT, tint: { V3: '#6a1b9a', V4: '#6a1b9a' }, caption: 'T waves displaced late - a prolonged QT interval.' }, null);

  return L;
}

// ================================================================
// LEARN SHELL
// ================================================================
function LearnModule(props) {
  var onHome = props.onHome, onPractice = props.onPractice;
  var lessons = useMemo(buildLessons, []);
  var _i = useState(0); var idx = _i[0], setIdx = _i[1];
  var lesson = lessons[idx];
  var _os = useState(lessons[0].sec); var openSec = _os[0], setOpenSec = _os[1];

  var sections = [];
  lessons.forEach(function (l, i) {
    var last = sections[sections.length - 1];
    if (!last || last.name !== l.sec) sections.push({ name: l.sec, items: [{ i: i, title: l.title }] });
    else last.items.push({ i: i, title: l.title });
  });

  var atEnd = idx >= lessons.length - 1, atStart = idx <= 0;
  var progress = (idx + 1) / lessons.length;
  // Scroll only the lesson column back to the top; keep the sticky sidebar in place.
  useEffect(function () { var el = document.getElementById('learn-content'); if (el) el.scrollIntoView({ block: 'start', behavior: 'auto' }); }, [idx]);
  // Keep the section containing the current lesson expanded as you page through.
  useEffect(function () { setOpenSec(lessons[idx].sec); }, [idx]);

  var renderBody = function (blocks) {
    return blocks.map(function (blk, i) {
      if (blk.p) return <Para key={i}>{blk.p}</Para>;
      if (blk.b) return <Bullets key={i} items={blk.b} />;
      if (blk.c) return <Callout key={i}>{blk.c}</Callout>;
      return null;
    });
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--paper)', padding: '18px 16px 70px', fontFamily: 'var(--sans)' }}>
      <div style={{ maxWidth: 1120, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <button onClick={onHome} style={{ background: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--ink)', borderRadius: 6, padding: '8px 14px', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>&larr; Home</button>
            <div>
              <div style={{ fontFamily: 'var(--serif)', fontSize: 21, fontWeight: 500, color: 'var(--ink)', letterSpacing: '-0.01em' }}>Learn ECGs</div>
              <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>Interactive lessons and worked examples</div>
            </div>
          </div>
          <button onClick={onPractice} style={{ background: 'var(--green)', border: 'none', color: '#fff', borderRadius: 6, padding: '9px 16px', cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>Skip to Practice &rarr;</button>
        </div>

        <div style={{ height: 4, background: 'var(--line)', borderRadius: 3, overflow: 'hidden', marginBottom: 18 }}>
          <div style={{ height: '100%', width: (progress * 100) + '%', background: 'var(--green)', borderRadius: 3, transition: 'width 0.4s' }} />
        </div>

        <style>{'@media (max-width:760px){.learn-nav{position:static !important;max-height:none !important;overflow:visible !important;}}'}</style>
        <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <nav className="learn-nav" style={{ flex: '0 0 250px', minWidth: 210, maxWidth: '100%', position: 'sticky', top: 16, maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', alignSelf: 'flex-start', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10, padding: 8 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.8px', textTransform: 'uppercase', color: 'var(--ink-faint)', padding: '6px 8px 8px' }}>Jump to a topic</div>
            {sections.map(function (sec) {
              var open = openSec === sec.name;
              var hasActive = sec.items.some(function (it) { return it.i === idx; });
              return (
                <div key={sec.name} style={{ marginBottom: 3 }}>
                  <button onClick={function () { setOpenSec(open ? null : sec.name); }}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, width: '100%', textAlign: 'left', padding: '8px 10px', borderRadius: 7, border: 'none', cursor: 'pointer', fontSize: 12.5, fontWeight: 700, letterSpacing: '0.2px', background: hasActive ? 'var(--green-soft)' : 'transparent', color: hasActive ? 'var(--green-deep)' : 'var(--ink)' }}>
                    <span>{sec.name}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                      <span style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--ink-faint)' }}>{sec.items.length}</span>
                      <span style={{ fontSize: 10, color: 'var(--ink-faint)', transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 0.18s' }}>&#9656;</span>
                    </span>
                  </button>
                  {open && (
                    <div style={{ padding: '2px 0 6px' }}>
                      {sec.items.map(function (it) {
                        var active = it.i === idx;
                        return <button key={it.i} onClick={function () { setIdx(it.i); }}
                          style={{ display: 'block', width: '100%', textAlign: 'left', padding: '7px 10px 7px 20px', marginBottom: 1, borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12, lineHeight: 1.35, fontWeight: active ? 700 : 400, background: active ? 'var(--green-soft)' : 'transparent', color: active ? 'var(--green-deep)' : 'var(--ink-soft)' }}>
                          {it.title}
                        </button>;
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div id="learn-content" style={{ flex: '1 1 460px', minWidth: 0, scrollMarginTop: 16 }}>
            <div style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8, padding: 'clamp(20px, 4vw, 34px)' }}>
              <div style={UI.eyebrow}>{lesson.sec}</div>
              <div style={UI.h2}>{lesson.title}</div>
              {renderBody(lesson.body)}
              <ECGBlock ecg={lesson.ecg} />
              <Interactive it={lesson.it} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
              <button onClick={function () { if (!atStart) setIdx(idx - 1); }} disabled={atStart}
                style={{ background: 'var(--surface)', border: '1px solid var(--line)', color: atStart ? 'var(--ink-faint)' : 'var(--ink)', borderRadius: 100, padding: '10px 20px', cursor: atStart ? 'default' : 'pointer', fontSize: 13.5, fontWeight: 600 }}>&larr; Previous</button>
              <span style={{ fontSize: 12.5, color: 'var(--ink-faint)' }}>{idx + 1} / {lessons.length}</span>
              {atEnd
                ? <button onClick={onPractice} style={{ background: 'var(--green-deep)', border: 'none', color: '#fff', borderRadius: 100, padding: '10px 22px', cursor: 'pointer', fontSize: 13.5, fontWeight: 700 }}>Start practicing &rarr;</button>
                : <button onClick={function () { setIdx(idx + 1); }} style={{ background: 'var(--green)', border: 'none', color: '#fff', borderRadius: 100, padding: '10px 22px', cursor: 'pointer', fontSize: 13.5, fontWeight: 700 }}>Next &rarr;</button>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { LearnModule });
