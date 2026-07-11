// Learn.jsx - interactive ECG lessons, converted from the Queen's
// "Expanded Clinical Skills - ECG" teaching deck (2024). Renders the same
// synthesized waveforms as the practice viewer (via window.ECG_CORE) and
// layers interactive checkpoints on top: identify a waveform, estimate a
// rate, determine an axis, spot ST elevation, name a territory, read a block.
const { useState, useRef, useMemo, useCallback, useEffect } = React;

// ================================================================
// SHARED ECG RENDERING (reuses the practice viewer's generator)
// ================================================================
var CORE = window.ECG_CORE;
var L_NRM = CORE.NRM, L_mkP = CORE.mkP, L_gen = CORE.genWave, L_toPath = CORE.toPath;
var L_SEGS = CORE.SEGS, L_LEADS = CORE.LEADS, L_GRID = CORE.GRID_L;
var L_PXS = CORE.PX_S, L_PXMV = CORE.PX_MV, L_CYC = CORE.CYC;
var LSM = 6, LLG = LSM * 5; // small / large grid boxes in px

// A single rhythm strip for one lead. Optional interactive hotspots (one
// clickable zone per SEG per cycle) and static highlight overlays.
function Strip(props) {
  var params = props.params, lead = props.lead || 'II', dur = props.dur || 2.4;
  var height = props.height || 150, amp = props.amp || L_PXMV;
  var hotspots = props.hotspots || null;    // { onPick(segId), picked, correctId }
  var highlights = props.highlights || null; // [{ s, e, color, label }] in seconds
  var showGrid = props.showGrid !== false;

  var W = Math.round(dur * L_PXS) + 20;
  var baseY = height * 0.62;

  var pts = useMemo(function () { return L_gen(params, lead, dur); }, [params, lead, dur]);
  var path = L_toPath(pts, 10, baseY, L_PXS, amp);

  var numCyc = Math.floor(dur / L_CYC);
  var uid = 'lg' + lead + Math.round(dur * 10);

  return (
    <svg viewBox={'0 0 ' + W + ' ' + height} style={{ width: '100%', maxWidth: W * 1.4, display: 'block', background: '#fff8f6', borderRadius: 8, border: '1px solid #f0dede' }}>
      <defs>
        <pattern id={uid + 's'} width={LSM} height={LSM} patternUnits="userSpaceOnUse">
          <path d={'M' + LSM + ' 0L0 0 0 ' + LSM} fill="none" stroke="#f2cccc" strokeWidth="0.3" />
        </pattern>
        <pattern id={uid + 'l'} width={LLG} height={LLG} patternUnits="userSpaceOnUse">
          <rect width={LLG} height={LLG} fill={'url(#' + uid + 's)'} />
          <path d={'M' + LLG + ' 0L0 0 0 ' + LLG} fill="none" stroke="#dCa8a8" strokeWidth="0.6" />
        </pattern>
      </defs>
      {showGrid && <rect x="0" y="0" width={W} height={height} fill={'url(#' + uid + 'l)'} />}

      {highlights && highlights.map(function (h, i) {
        return (
          <g key={'hl' + i}>
            <rect x={10 + h.s * L_PXS} y={4} width={(h.e - h.s) * L_PXS} height={height - 8}
              fill={h.color + '22'} stroke={h.color} strokeWidth="1" strokeDasharray="3,2" rx="3" />
            {h.label && <text x={10 + h.s * L_PXS + 3} y={16} fontSize="9" fontWeight="700" fill={h.color}>{h.label}</text>}
          </g>
        );
      })}

      <text x="6" y="14" fontSize="9" fontWeight="700" fill="#555" fontFamily="monospace">{lead}</text>
      <path d={path} fill="none" stroke="#111" strokeWidth="1.3" />

      {hotspots && Array.from({ length: numCyc }, function (_, c) {
        return L_SEGS.map(function (seg) {
          var x = 10 + (c * L_CYC + seg.s) * L_PXS;
          var w = (seg.e - seg.s) * L_PXS;
          var isPicked = hotspots.picked && hotspots.picked.cyc === c && hotspots.picked.id === seg.id;
          var fill = 'transparent', stroke = 'none';
          if (isPicked) {
            var right = seg.id === hotspots.correctId;
            fill = (right ? '#2e7d32' : '#c62828') + '22';
            stroke = right ? '#2e7d32' : '#c62828';
          }
          return (
            <rect key={'h' + c + seg.id} x={x} y={4} width={w} height={height - 8}
              fill={fill} stroke={stroke} strokeWidth={isPicked ? 1.2 : 0} rx="3"
              style={{ cursor: 'pointer' }}
              onClick={function () { hotspots.onPick(seg.id, c); }}>
              <title>{'Click to identify'}</title>
            </rect>
          );
        });
      })}
    </svg>
  );
}

// Compact 12-lead grid (for axis / territory lessons). Optional per-lead tint.
function Twelve(props) {
  var params = props.params, tint = props.tint || {}, dur = props.dur || 1.6;
  var cellW = 150, cellH = 96, cols = 4, rows = 3;
  var W = cols * cellW + 8, H = rows * cellH + 8;
  return (
    <svg viewBox={'0 0 ' + W + ' ' + H} style={{ width: '100%', background: '#fff8f6', borderRadius: 8, border: '1px solid #f0dede', display: 'block' }}>
      {L_GRID.map(function (row, ri) {
        return row.map(function (lead, ci) {
          var x = 4 + ci * cellW, y = 4 + ri * cellH;
          var pts = L_gen(params, lead, dur);
          var path = L_toPath(pts, x + 4, y + cellH * 0.55, L_PXS * 0.62, L_PXMV * 0.62);
          var t = tint[lead];
          return (
            <g key={lead}>
              {t && <rect x={x} y={y} width={cellW} height={cellH} fill={t + '18'} stroke={t} strokeWidth="1" rx="3" />}
              <text x={x + 6} y={y + 13} fontSize="9" fontWeight="700" fill="#555" fontFamily="monospace">{lead}</text>
              <path d={path} fill="none" stroke="#111" strokeWidth="1" />
            </g>
          );
        });
      })}
    </svg>
  );
}

// ================================================================
// PARAM PRESETS FOR LESSONS
// ================================================================
var LP = {
  normal: L_mkP({}),
  brady: L_mkP({}, { cyc: 1.5 }),         // ~40 bpm
  tachy: L_mkP({}, { cyc: 0.5 }),         // ~120 bpm
  firstDeg: L_mkP({ 'II': { p: [.18, .02, .025] } }, { p: [.14, .02, .025] }), // long PR (P early)
  lae: L_mkP({ 'II': { p: [.16, .10, .045] } }),  // wide notched-ish P
  rae: L_mkP({ 'II': { p: [.36, .10, .020] } }),  // tall peaked P
  lbbb: L_mkP({
    'V1': { q: [0, .175, .001], r: [.10, .19, .006], s: [-1.2, .24, .030], t: [.35, .38, .045] },
    'V6': { q: [0, .175, .001], r: [.70, .195, .020], rPrime: [.65, .245, .020], s: [-.02, .30, .004], t: [-.18, .38, .04] },
    'I': { q: [0, .175, .001], r: [.70, .195, .020], rPrime: [.65, .245, .020], s: [-.02, .30, .004], t: [-.18, .38, .04] },
  }),
  rbbb: L_mkP({
    'V1': { r: [.20, .195, .006], s: [-.50, .215, .015], rPrime: [.60, .245, .016], t: [-.15, .38, .035] },
    'V6': { s: [-.30, .245, .015] }, 'I': { s: [-.30, .245, .015] },
  }),
  anteriorSTEMI: L_mkP({
    'V1': { stE: .22 }, 'V2': { stE: .35, t: [.55, .36, .05] }, 'V3': { stE: .38, t: [.55, .36, .05] }, 'V4': { stE: .25 },
    'II': { stD: -.08 }, 'III': { stD: -.12 }, 'aVF': { stD: -.10 },
  }),
  inferiorSTEMI: L_mkP({
    'II': { stE: .28 }, 'III': { stE: .34 }, 'aVF': { stE: .30 },
    'I': { stD: -.12 }, 'aVL': { stD: -.18 },
  }),
  axisNormal: L_mkP({}),
  axisLAD: L_mkP({ 'aVF': { r: [.15, .20, .010], s: [-.85, .24, .016] }, 'II': { r: [.20, .20, .010], s: [-.70, .24, .015] }, 'III': { r: [.10, .20, .008], s: [-.80, .24, .015] } }),
  axisRAD: L_mkP({ 'I': { r: [.15, .20, .010], s: [-.80, .24, .015] }, 'aVL': { r: [.10, .20, .008], s: [-.70, .24, .014] } }),
};

// ================================================================
// SMALL UI PRIMITIVES
// ================================================================
var S = {
  wrap: { fontFamily: "'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif", maxWidth: 1100, margin: '0 auto' },
  card: { background: '#fff', borderRadius: 14, boxShadow: '0 6px 30px rgba(0,0,0,0.08)', overflow: 'hidden' },
  eyebrow: { fontSize: 11, fontWeight: 700, letterSpacing: '0.6px', textTransform: 'uppercase', color: '#1976d2' },
  h2: { fontSize: 25, fontWeight: 800, letterSpacing: '-0.4px', color: '#111', margin: '6px 0 4px' },
  body: { fontSize: 14.5, color: '#374151', lineHeight: 1.65 },
  bullet: { fontSize: 13.5, color: '#374151', lineHeight: 1.5 },
  pill: { display: 'inline-block', fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20, letterSpacing: '0.4px' },
};

function Bullets(props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, margin: '10px 0' }}>
      {props.items.map(function (it, i) {
        return (
          <div key={i} style={{ display: 'flex', gap: 9, alignItems: 'flex-start' }}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: props.color || '#1976d2', flexShrink: 0, marginTop: 7 }} />
            <span style={S.bullet} dangerouslySetInnerHTML={{ __html: it }} />
          </div>
        );
      })}
    </div>
  );
}

// Interactive: click the requested waveform on a strip.
function HotspotLesson(props) {
  var _p = useState(null); var picked = _p[0], setPicked = _p[1];
  var target = props.target; // seg id
  var correct = picked && picked.id === target;
  var targetLabel = (L_SEGS.filter(function (s) { return s.id === target; })[0] || {}).label || target;
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <span style={Object.assign({}, S.pill, { background: '#e3f2fd', color: '#1565c0' })}>Try it</span>
        <span style={{ fontSize: 14, fontWeight: 600, color: '#111' }}>{props.prompt}</span>
      </div>
      <Strip params={props.params} lead={props.lead || 'II'} dur={props.dur || 1.7}
        hotspots={{ onPick: function (id, cyc) { setPicked({ id: id, cyc: cyc }); }, picked: picked, correctId: target }} />
      {picked && (
        <div style={{ marginTop: 10, padding: '10px 14px', borderRadius: 10, background: correct ? '#e8f5e9' : '#fff3e0', border: '1px solid ' + (correct ? '#a5d6a7' : '#ffcc80') }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: correct ? '#2e7d32' : '#e65100' }}>
            {correct ? '✓ Correct — that is the ' + targetLabel : '✗ Not quite'}
          </span>
          <span style={{ fontSize: 13, color: '#444' }}> — {props.explain}</span>
          {!correct && <button onClick={function () { setPicked(null); }} style={{ marginLeft: 10, fontSize: 12, color: '#1976d2', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>Try again</button>}
        </div>
      )}
    </div>
  );
}

// Interactive: multiple choice.
function MCQLesson(props) {
  var _s = useState(null); var sel = _s[0], setSel = _s[1];
  var done = sel !== null;
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <span style={Object.assign({}, S.pill, { background: '#e3f2fd', color: '#1565c0' })}>Check yourself</span>
        <span style={{ fontSize: 14, fontWeight: 600, color: '#111' }}>{props.question}</span>
      </div>
      {props.strip}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginTop: 10 }}>
        {props.options.map(function (opt, i) {
          var isSel = sel === i, isCorrect = i === props.correct;
          var bg = '#fff', bd = '#e0e0e0', col = '#333';
          if (done) {
            if (isCorrect) { bg = '#e8f5e9'; bd = '#a5d6a7'; col = '#1b5e20'; }
            else if (isSel) { bg = '#ffebee'; bd = '#ef9a9a'; col = '#b71c1c'; }
          } else if (isSel) { bd = '#1976d2'; }
          return (
            <button key={i} onClick={function () { if (!done) setSel(i); }} disabled={done}
              style={{ textAlign: 'left', padding: '10px 14px', borderRadius: 10, border: '1.5px solid ' + bd, background: bg, color: col, cursor: done ? 'default' : 'pointer', fontSize: 13.5, fontWeight: isSel || (done && isCorrect) ? 600 : 400, display: 'flex', gap: 8 }}>
              <span style={{ fontWeight: 700, opacity: 0.6 }}>{String.fromCharCode(65 + i)}</span>
              <span>{opt}</span>
              {done && isCorrect && <span style={{ marginLeft: 'auto' }}>✓</span>}
              {done && isSel && !isCorrect && <span style={{ marginLeft: 'auto' }}>✗</span>}
            </button>
          );
        })}
      </div>
      {done && (
        <div style={{ marginTop: 10, padding: '10px 14px', borderRadius: 10, background: '#f5f7fa', border: '1px solid #e0e0e0', fontSize: 13, color: '#444', lineHeight: 1.55 }}>
          {props.explain}
        </div>
      )}
    </div>
  );
}

// Interactive: axis determination from lead I + aVF.
function AxisLesson() {
  var cases = [
    { key: 'normal', params: LP.axisNormal, answer: 0, note: 'Lead I positive and aVF positive → the vector points down-and-left → normal axis (-30° to +90°).' },
    { key: 'lad', params: LP.axisLAD, answer: 1, note: 'Lead I positive but aVF negative → left axis deviation. Check lead II: if II is also negative, it confirms LAD (think LAFB, inferior MI).' },
    { key: 'rad', params: LP.axisRAD, answer: 2, note: 'Lead I negative and aVF positive → right axis deviation (think RVH, PE, lateral MI).' },
  ];
  var _i = useState(0); var idx = _i[0], setIdx = _i[1];
  var _s = useState(null); var sel = _s[0], setSel = _s[1];
  var c = cases[idx];
  var done = sel !== null, correct = sel === c.answer;
  var opts = ['Normal axis', 'Left axis deviation (LAD)', 'Right axis deviation (RAD)'];
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <span style={Object.assign({}, S.pill, { background: '#e3f2fd', color: '#1565c0' })}>Determine the axis</span>
        <span style={{ fontSize: 13, color: '#666' }}>Look at leads I and aVF. Which way does the net QRS point?</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
        <Strip params={c.params} lead="I" dur={1.6} height={120} />
        <Strip params={c.params} lead="aVF" dur={1.6} height={120} />
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        {opts.map(function (o, i) {
          var isSel = sel === i, bd = '#e0e0e0', bg = '#fff', col = '#333';
          if (done) { if (i === c.answer) { bg = '#e8f5e9'; bd = '#a5d6a7'; col = '#1b5e20'; } else if (isSel) { bg = '#ffebee'; bd = '#ef9a9a'; col = '#b71c1c'; } }
          return <button key={i} disabled={done} onClick={function () { if (!done) setSel(i); }}
            style={{ padding: '9px 14px', borderRadius: 10, border: '1.5px solid ' + bd, background: bg, color: col, cursor: done ? 'default' : 'pointer', fontSize: 13, fontWeight: 600 }}>{o}</button>;
        })}
      </div>
      {done && (
        <div style={{ marginTop: 10, padding: '10px 14px', borderRadius: 10, background: correct ? '#e8f5e9' : '#fff3e0', border: '1px solid ' + (correct ? '#a5d6a7' : '#ffcc80'), fontSize: 13, color: '#444', lineHeight: 1.55 }}>
          <b style={{ color: correct ? '#2e7d32' : '#e65100' }}>{correct ? '✓ Correct. ' : '✗ Not quite. '}</b>{c.note}
          <button onClick={function () { setSel(null); setIdx((idx + 1) % cases.length); }} style={{ marginLeft: 10, fontSize: 12.5, color: '#1976d2', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>Next example →</button>
        </div>
      )}
    </div>
  );
}

// ================================================================
// LESSON CONTENT (from the teaching deck)
// ================================================================
// Each lesson: { section, title, render() }
function buildLessons() {
  return [
    // ---- ORIENTATION ----
    {
      section: 'Foundations', title: 'The systematic approach',
      render: function () {
        return (
          <div>
            <div style={S.eyebrow}>Foundations</div>
            <div style={S.h2}>Read every ECG the same way</div>
            <div style={S.body}>A reliable read comes from a fixed order, every time. This module walks the same sequence the cardiology teaching deck uses. Never skip a step — the abnormality you miss is usually the step you rushed.</div>
            <Bullets items={[
              '<b>Rate</b> — too fast, too slow, or normal?',
              '<b>Rhythm</b> — is it sinus? Regular or irregular?',
              '<b>Axis</b> — normal, left, or right?',
              '<b>P wave</b> — atrial enlargement?',
              '<b>PR interval</b> — AV block?',
              '<b>QRS</b> — wide (bundle branch block, ventricular origin)?',
              '<b>ST segment &amp; T wave</b> — ischemia?',
              '<b>QT interval</b> — prolonged?',
            ]} />
            <div style={{ marginTop: 12, padding: '10px 14px', background: '#e3f2fd', borderRadius: 10, borderLeft: '3px solid #1976d2', fontSize: 13, color: '#0d47a1' }}>
              Grid basics: at 25 mm/s and 10 mm/mV, one <b>small box</b> = 0.04 s and 0.1 mV; one <b>large box</b> (5 small) = 0.20 s and 0.5 mV.
            </div>
          </div>
        );
      },
    },
    {
      section: 'Foundations', title: 'Waveforms, intervals & segments',
      render: function () {
        return (
          <div>
            <div style={S.eyebrow}>Foundations</div>
            <div style={S.h2}>The cardiac cycle on the ECG</div>
            <div style={S.body}>Every beat has the same building blocks. Learn them cold before anything else.</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8, margin: '10px 0' }}>
              {[
                ['P wave', 'Atrial depolarization', '#2e7d32'],
                ['PR interval', 'AV node conduction · 120–200 ms', '#558b2f'],
                ['QRS', 'Ventricular depolarization · ≤ 120 ms', '#c62828'],
                ['ST–T', 'Ventricular repolarization', '#6a1b9a'],
                ['QT interval', 'Total ventricular activity · ≤ 460 ms (use QTc)', '#00838f'],
              ].map(function (r, i) {
                return <div key={i} style={{ background: '#fafafa', border: '1px solid #eee', borderRadius: 10, padding: '10px 12px' }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: r[2] }}>{r[0]}</div>
                  <div style={{ fontSize: 12, color: '#555', marginTop: 2 }}>{r[1]}</div>
                </div>;
              })}
            </div>
            <div style={{ marginTop: 6 }}>
              <HotspotLesson params={LP.normal} lead="II" target="p" dur={1.7}
                prompt="Click the P wave in any beat."
                explain="It is the small rounded bump before the QRS — atrial depolarization." />
            </div>
          </div>
        );
      },
    },
    {
      section: 'Foundations', title: 'Find the QRS and the ST segment',
      render: function () {
        return (
          <div>
            <div style={S.eyebrow}>Foundations</div>
            <div style={S.h2}>Two more you must spot instantly</div>
            <div style={S.body}>The QRS drives your rate and rhythm read; the ST segment is where ischemia hides.</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 10 }}>
              <HotspotLesson params={LP.normal} lead="II" target="qrs" dur={1.7}
                prompt="Click the QRS complex."
                explain="The tall sharp spike — ventricular depolarization, normally under 120 ms wide." />
              <HotspotLesson params={LP.normal} lead="II" target="st" dur={1.7}
                prompt="Now click the ST segment."
                explain="The flat stretch right after the QRS and before the T wave. Elevation or depression here signals injury or ischemia." />
            </div>
          </div>
        );
      },
    },
    // ---- RATE ----
    {
      section: 'Rate', title: 'Estimating heart rate',
      render: function () {
        return (
          <div>
            <div style={S.eyebrow}>Rate</div>
            <div style={S.h2}>Two methods</div>
            <Bullets items={[
              '<b>Rule of 300</b> (regular rhythms): count large boxes between two R waves → 300, 150, 100, 75, 60, 50…',
              '<b>1500 method</b> (precise): 1500 ÷ small boxes between R waves.',
              '<b>6-second method</b> (irregular rhythms): the whole strip is 10 s — count R waves in 30 large boxes (6 s) and × 10 (or count over the strip × 6).',
            ]} />
            <div style={{ marginTop: 8 }}>
              <MCQLesson
                question="Regular rhythm with about 4 large boxes between R waves. What is the rate?"
                strip={<Strip params={LP.normal} lead="II" dur={2.4} />}
                options={['~150 bpm', '~100 bpm', '~75 bpm', '~50 bpm']}
                correct={2}
                explain="300 ÷ 4 large boxes ≈ 75 bpm. Memorize the sequence 300–150–100–75–60–50 for one through six boxes." />
            </div>
          </div>
        );
      },
    },
    // ---- RHYTHM ----
    {
      section: 'Rhythm', title: 'Is it sinus?',
      render: function () {
        return (
          <div>
            <div style={S.eyebrow}>Rhythm</div>
            <div style={S.h2}>Sinus rhythm criteria</div>
            <Bullets items={[
              'A <b>P wave before every QRS</b>, and a QRS after every P.',
              'P wave <b>upright in leads I and II</b> (and inverted in aVR).',
              'Best leads to assess atrial activity: <b>V1 and II</b>.',
            ]} color="#2e7d32" />
            <div style={{ marginTop: 8 }}>
              <MCQLesson
                question="This rhythm strip: rate ~40, regular, a P before every QRS. Best label?"
                strip={<Strip params={LP.brady} lead="II" dur={3.0} />}
                options={['Sinus bradycardia', 'Complete heart block', 'Junctional rhythm', 'Atrial fibrillation']}
                correct={0}
                explain="Every QRS is preceded by a consistent, upright P wave with a fixed PR — that is sinus. Rate under 60 makes it sinus bradycardia. (In complete heart block the P waves would march independently of the QRS.)" />
            </div>
          </div>
        );
      },
    },
    // ---- AXIS ----
    {
      section: 'Axis', title: 'Determining the axis',
      render: function () {
        return (
          <div>
            <div style={S.eyebrow}>Axis</div>
            <div style={S.h2}>Leads I and aVF do the work</div>
            <Bullets items={[
              'I <b>up</b> + aVF <b>up</b> → <b>normal</b> axis.',
              'I <b>up</b> + aVF <b>down</b> → <b>left</b> axis deviation (confirm with lead II: also down = LAD). Causes: LAFB, inferior MI.',
              'I <b>down</b> + aVF <b>up</b> → <b>right</b> axis deviation. Causes: RVH, PE, lateral MI.',
              'Both down → extreme (northwest) axis.',
            ]} />
            <div style={{ marginTop: 10 }}><AxisLesson /></div>
          </div>
        );
      },
    },
    // ---- P WAVE ----
    {
      section: 'P wave', title: 'Atrial enlargement',
      render: function () {
        return (
          <div>
            <div style={S.eyebrow}>P wave</div>
            <div style={S.h2}>Left vs right atrial enlargement</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#1565c0', marginBottom: 6 }}>Left atrial enlargement (P-mitrale)</div>
                <Strip params={LP.lae} lead="II" dur={1.7} height={120} />
                <div style={{ fontSize: 12.5, color: '#555', marginTop: 6 }}>Broad P wave &gt; 0.08 s (2 small boxes), often notched.</div>
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#c62828', marginBottom: 6 }}>Right atrial enlargement (P-pulmonale)</div>
                <Strip params={LP.rae} lead="II" dur={1.7} height={120} />
                <div style={{ fontSize: 12.5, color: '#555', marginTop: 6 }}>Tall, peaked P wave &gt; 2.5 mm in lead II.</div>
              </div>
            </div>
          </div>
        );
      },
    },
    // ---- TACHY ----
    {
      section: 'Tachyarrhythmias', title: 'The tachyarrhythmia framework',
      render: function () {
        return (
          <div>
            <div style={S.eyebrow}>Tachyarrhythmias · &gt; 100 bpm</div>
            <div style={S.h2}>First: stable or unstable. Then two questions.</div>
            <div style={S.body}>Once you have decided a fast rhythm is stable enough to analyze, sort it on two axes:</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10, marginTop: 10 }}>
              <div style={{ background: '#fafafa', border: '1px solid #eee', borderRadius: 10, padding: '12px 14px' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#111', marginBottom: 6 }}>Narrow (QRS &lt; 120 ms)</div>
                <div style={{ fontSize: 12.5, color: '#555', lineHeight: 1.5 }}><b>Regular:</b> sinus tach, AVNRT, AVRT, atrial flutter, focal atrial tachycardia.<br /><b>Irregular:</b> atrial fibrillation, flutter with variable block, MAT.</div>
              </div>
              <div style={{ background: '#fafafa', border: '1px solid #eee', borderRadius: 10, padding: '12px 14px' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#111', marginBottom: 6 }}>Wide (QRS &gt; 120 ms)</div>
                <div style={{ fontSize: 12.5, color: '#555', lineHeight: 1.5 }}><b>Regular:</b> monomorphic VT, SVT with aberrancy, paced.<br /><b>Irregular:</b> polymorphic VT/torsades, AF with aberrancy or pre-excitation.</div>
              </div>
            </div>
            <div style={{ marginTop: 12, padding: '10px 14px', background: '#fff3e0', borderRadius: 10, borderLeft: '3px solid #ef6c00', fontSize: 13, color: '#7a3b00' }}>
              Golden rule: <b>a wide-complex tachycardia is VT until proven otherwise</b>, especially with prior MI or structural disease.
            </div>
          </div>
        );
      },
    },
    {
      section: 'Tachyarrhythmias', title: 'Atrial fibrillation',
      render: function () {
        return (
          <div>
            <div style={S.eyebrow}>Tachyarrhythmias</div>
            <div style={S.h2}>Irregularly irregular, no P waves</div>
            <Strip params={L_mkP({}, { noP: true, irregular: true, fib: true, noise: .012 })} lead="II" dur={3.4} />
            <Bullets items={[
              '<b>Irregularly irregular</b> R–R with a fibrillatory (no organized P) baseline.',
              'Narrow QRS unless there is aberrancy.',
              'Consider: <b>etiology</b> (metabolic, drugs, cardiac, cardiopulmonary), <b>rate vs rhythm control</b>, and <b>anticoagulation</b> (CHADS₂-VASc).',
            ]} color="#c62828" />
          </div>
        );
      },
    },
    // ---- BRADY / BLOCK ----
    {
      section: 'Bradycardia & block', title: 'AV block: the PR interval story',
      render: function () {
        return (
          <div>
            <div style={S.eyebrow}>Bradycardia &amp; heart block</div>
            <div style={S.h2}>Where does conduction fail?</div>
            <Bullets items={[
              '<b>First-degree:</b> every P conducts, but PR &gt; 200 ms (fixed and long).',
              '<b>Mobitz I (Wenckebach):</b> PR lengthens progressively until a QRS drops.',
              '<b>Mobitz II:</b> PR constant, then a QRS drops without warning — higher risk.',
              '<b>Third-degree (complete):</b> P waves and QRS complexes are completely dissociated — two independent rhythms.',
            ]} />
            <div style={{ marginTop: 8 }}>
              <MCQLesson
                question="Rate ~40, regular, a P before every QRS with a long but constant PR interval. Which block?"
                strip={<Strip params={LP.firstDeg} lead="II" dur={3.0} />}
                options={['First-degree AV block', 'Mobitz I', 'Mobitz II', 'Complete heart block']}
                correct={0}
                explain="Every P conducts (1:1) with a fixed, prolonged PR (> 200 ms) — that is first-degree AV block. No dropped beats, no PR lengthening." />
            </div>
          </div>
        );
      },
    },
    // ---- BBB ----
    {
      section: 'Bundle branch blocks', title: 'LBBB vs RBBB',
      render: function () {
        return (
          <div>
            <div style={S.eyebrow}>Bundle branch blocks · QRS &gt; 120 ms</div>
            <div style={S.h2}>Look at V1</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#c62828', marginBottom: 6 }}>RBBB — “bunny ears” in V1</div>
                <Strip params={LP.rbbb} lead="V1" dur={1.7} height={120} />
                <div style={{ fontSize: 12.5, color: '#555', marginTop: 6 }}>rSR′ in V1, wide terminal S in I/V6. Mnemonic <b>MaRRoW</b>.</div>
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#1565c0', marginBottom: 6 }}>LBBB — broad monophasic R laterally</div>
                <Strip params={LP.lbbb} lead="V6" dur={1.7} height={120} />
                <div style={{ fontSize: 12.5, color: '#555', marginTop: 6 }}>Deep QS in V1, broad notched R in I/aVL/V5/V6. Mnemonic <b>WiLLiaM</b>. ST/T discordant.</div>
              </div>
            </div>
            <div style={{ marginTop: 10 }}>
              <MCQLesson
                question="Wide QRS with an rSR′ (‘bunny ears’) in V1. Which is it?"
                strip={<Strip params={LP.rbbb} lead="V1" dur={1.7} height={120} />}
                options={['LBBB', 'RBBB', 'Ventricular paced', 'Normal']}
                correct={1}
                explain="rSR′ in the right-sided lead V1 = RBBB (MaRRoW: M-shaped in V1 = Right). A new LBBB, by contrast, is always significant." />
            </div>
          </div>
        );
      },
    },
    // ---- ISCHEMIA ----
    {
      section: 'Ischemia', title: 'ST elevation & the territories',
      render: function () {
        return (
          <div>
            <div style={S.eyebrow}>Ischemia</div>
            <div style={S.h2}>STEMI: elevation localizes the artery</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8, margin: '8px 0' }}>
              {[
                ['Septal', 'V1–V2', 'LAD'],
                ['Anterior', 'V3–V4', 'LAD'],
                ['Lateral', 'I, aVL, V5–V6', 'LCx'],
                ['Inferior', 'II, III, aVF', 'RCA'],
              ].map(function (r, i) {
                return <div key={i} style={{ background: '#fafafa', border: '1px solid #eee', borderRadius: 10, padding: '9px 12px' }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: '#111' }}>{r[0]}</div>
                  <div style={{ fontSize: 12, color: '#555' }}>{r[1]} · {r[2]}</div>
                </div>;
              })}
            </div>
            <div style={{ marginTop: 6 }}>
              <HotspotLesson params={LP.anteriorSTEMI} lead="V2" target="st" dur={1.7}
                prompt="This is lead V2. Click the segment that is abnormally elevated."
                explain="The ST segment is lifted off the baseline — ST elevation in V2 points to the anterior wall (LAD)." />
            </div>
          </div>
        );
      },
    },
    {
      section: 'Ischemia', title: 'Name the territory',
      render: function () {
        return (
          <div>
            <div style={S.eyebrow}>Ischemia</div>
            <div style={S.h2}>Where is the infarct?</div>
            <div style={S.body}>ST elevation is highlighted below. Which wall — and which artery?</div>
            <div style={{ margin: '10px 0' }}>
              <Twelve params={LP.inferiorSTEMI} tint={{ 'II': '#e65100', 'III': '#e65100', 'aVF': '#e65100' }} />
            </div>
            <MCQLesson
              question="Elevation in II, III and aVF (highlighted). Territory and culprit?"
              options={['Anterior — LAD', 'Lateral — circumflex', 'Inferior — RCA', 'Septal — LAD']}
              correct={2}
              explain="II, III, aVF are the inferior leads, usually the RCA. Always check I and aVL for reciprocal depression, and V1/right-sided leads for RV involvement." />
          </div>
        );
      },
    },
    {
      section: 'Ischemia', title: 'ST depression & NSTEMI',
      render: function () {
        return (
          <div>
            <div style={S.eyebrow}>Ischemia</div>
            <div style={S.h2}>Not all ischemia elevates</div>
            <Bullets items={[
              '<b>ST depression / T-wave inversion</b> without elevation → NSTEMI / unstable angina (a spectrum with troponin).',
              '<b>Reciprocal ST depression</b> in the mirror territory raises specificity for a true STEMI and helps localize the culprit.',
              'Pericarditis, by contrast, gives <b>diffuse</b> elevation with <b>no</b> reciprocal changes (and PR depression).',
            ]} color="#e65100" />
            <div style={{ marginTop: 10 }}>
              <MCQLesson
                question="Widespread ST elevation across many territories with NO reciprocal depression. Most likely?"
                options={['Anterior STEMI', 'Pericarditis', 'Inferior STEMI', 'Hyperkalemia']}
                correct={1}
                explain="Diffuse elevation without reciprocal change (often with PR depression) is the pattern of pericarditis, not a territorial STEMI." />
            </div>
          </div>
        );
      },
    },
    // ---- QT ----
    {
      section: 'QT', title: 'The QT interval',
      render: function () {
        return (
          <div>
            <div style={S.eyebrow}>QT interval</div>
            <div style={S.h2}>Long QT → torsades risk</div>
            <Bullets items={[
              'Correct for rate → <b>QTc</b> (Bazett: QT ÷ √RR). Normal &lt; 0.44 s (men), &lt; 0.46 s (women).',
              '<b>Genetic:</b> congenital long QT syndrome (risk of sudden cardiac death).',
              '<b>Acquired:</b> electrolytes (↓K, ↓Mg, ↓Ca), many drugs (anti-arrhythmics, antipsychotics, antidepressants, antibiotics), bradycardia, ischemia.',
              'The danger is <b>torsades de pointes</b> — polymorphic VT.',
            ]} color="#00838f" />
          </div>
        );
      },
    },
    // ---- SUMMARY ----
    {
      section: 'Summary', title: 'Putting it together',
      render: function () {
        return (
          <div>
            <div style={S.eyebrow}>Summary</div>
            <div style={S.h2}>One line per abnormality</div>
            <Bullets items={[
              'Always start with <b>Rate → Rhythm → Axis</b>.',
              '<b>Tachyarrhythmia?</b> Interrogate the <b>P wave</b> and QRS width.',
              '<b>Bradycardia / block?</b> Interrogate the <b>PR interval</b>.',
              '<b>Bundle branch block?</b> Look for a <b>widened QRS</b> and check V1.',
              '<b>Ischemia?</b> Interrogate the <b>ST segment and T wave</b>, then localize.',
            ]} color="#1976d2" />
            <div style={{ marginTop: 14, padding: '14px 16px', background: '#e8f5e9', borderRadius: 12, border: '1px solid #a5d6a7' }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#1b5e20', marginBottom: 4 }}>Ready to practice</div>
              <div style={{ fontSize: 13, color: '#2e5e33', lineHeight: 1.5 }}>Head to <b>Practice</b> for the guided READER cases, then the timed <b>Test</b> mode. Practice makes perfect.</div>
            </div>
          </div>
        );
      },
    },
  ];
}

// ================================================================
// LEARN MODULE SHELL
// ================================================================
function LearnModule(props) {
  var onHome = props.onHome, onPractice = props.onPractice;
  var lessons = useMemo(buildLessons, []);
  var _i = useState(0); var idx = _i[0], setIdx = _i[1];
  var lesson = lessons[idx];

  // group lessons by section for the sidebar
  var sections = [];
  lessons.forEach(function (l, i) {
    var last = sections[sections.length - 1];
    if (!last || last.name !== l.section) sections.push({ name: l.section, items: [{ i: i, title: l.title }] });
    else last.items.push({ i: i, title: l.title });
  });

  var atEnd = idx >= lessons.length - 1, atStart = idx <= 0;
  var progress = (idx + 1) / lessons.length;

  useEffect(function () { window.scrollTo(0, 0); }, [idx]);

  return (
    <div style={{ minHeight: '100vh', background: '#eef1f4', padding: '18px 16px 60px' }}>
      <div style={S.wrap}>
        {/* header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button onClick={onHome} style={{ background: '#fff', border: '1px solid #d8dee4', color: '#24292f', borderRadius: 8, padding: '8px 14px', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>← Home</button>
            <div>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#111', letterSpacing: '-0.3px' }}>Learn ECGs</div>
              <div style={{ fontSize: 12, color: '#6b7280' }}>Interactive lessons · Queen's Expanded Clinical Skills</div>
            </div>
          </div>
          <button onClick={onPractice} style={{ background: '#1976d2', border: 'none', color: '#fff', borderRadius: 8, padding: '9px 16px', cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>Skip to Practice →</button>
        </div>

        {/* progress bar */}
        <div style={{ height: 5, background: '#dfe3e8', borderRadius: 3, overflow: 'hidden', marginBottom: 16 }}>
          <div style={{ height: '100%', width: (progress * 100) + '%', background: 'linear-gradient(90deg,#1976d2,#42a5f5)', borderRadius: 3, transition: 'width 0.4s' }} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 16 }}>
          <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            {/* sidebar */}
            <div style={{ flex: '0 0 220px', minWidth: 200, maxWidth: '100%' }}>
              {sections.map(function (sec) {
                return (
                  <div key={sec.name} style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.6px', textTransform: 'uppercase', color: '#8b949e', marginBottom: 5, paddingLeft: 4 }}>{sec.name}</div>
                    {sec.items.map(function (it) {
                      var active = it.i === idx;
                      return (
                        <button key={it.i} onClick={function () { setIdx(it.i); }}
                          style={{ display: 'block', width: '100%', textAlign: 'left', padding: '7px 10px', marginBottom: 2, borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 12.5, fontWeight: active ? 700 : 400, background: active ? '#e3f2fd' : 'transparent', color: active ? '#1565c0' : '#57606a' }}>
                          {it.title}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* lesson card */}
            <div style={{ flex: '1 1 460px', minWidth: 0 }}>
              <div style={Object.assign({}, S.card, { padding: 'clamp(18px, 4vw, 30px)' })}>
                {lesson.render()}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                <button onClick={function () { if (!atStart) setIdx(idx - 1); }} disabled={atStart}
                  style={{ background: '#fff', border: '1px solid #d8dee4', color: atStart ? '#c0c0c0' : '#24292f', borderRadius: 100, padding: '10px 20px', cursor: atStart ? 'default' : 'pointer', fontSize: 13.5, fontWeight: 600 }}>← Previous</button>
                <span style={{ fontSize: 12.5, color: '#8b949e' }}>{idx + 1} / {lessons.length}</span>
                {atEnd
                  ? <button onClick={onPractice} style={{ background: '#2e7d32', border: 'none', color: '#fff', borderRadius: 100, padding: '10px 22px', cursor: 'pointer', fontSize: 13.5, fontWeight: 700 }}>Start practicing →</button>
                  : <button onClick={function () { setIdx(idx + 1); }} style={{ background: '#1976d2', border: 'none', color: '#fff', borderRadius: 100, padding: '10px 22px', cursor: 'pointer', fontSize: 13.5, fontWeight: 700 }}>Next →</button>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, { LearnModule });
