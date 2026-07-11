// App.jsx - top-level shell for the ECG trainer.
// Home screen lets students choose Learn (interactive lessons) or
// Practice (intro reference ECG, guided cases, and timed test).
const { useState } = React;

function HomeScreen(props) {
  var go = props.onSelect;
  var Card = function (opts) {
    var _h = useState(false); var hov = _h[0], setHov = _h[1];
    return (
      <button onMouseEnter={function () { setHov(true); }} onMouseLeave={function () { setHov(false); }}
        onClick={opts.onClick}
        style={{
          textAlign: 'left', background: '#fff', border: '1px solid ' + (hov ? opts.accent : '#e3e7ec'),
          borderRadius: 18, padding: '28px 26px', cursor: 'pointer', width: '100%',
          boxShadow: hov ? '0 18px 50px rgba(0,0,0,0.12)' : '0 6px 24px rgba(0,0,0,0.06)',
          transform: hov ? 'translateY(-4px)' : 'none', transition: 'all 0.25s',
          display: 'flex', flexDirection: 'column', gap: 12,
        }}>
        <div style={{ width: 52, height: 52, borderRadius: 14, background: opts.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26 }}>{opts.icon}</div>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#111', letterSpacing: '-0.4px', marginBottom: 5 }}>{opts.title}</div>
          <div style={{ fontSize: 13.5, color: '#556', lineHeight: 1.6 }}>{opts.desc}</div>
        </div>
        <div style={{ marginTop: 4 }}>
          {opts.tags.map(function (t, i) {
            return <span key={i} style={{ display: 'inline-block', fontSize: 11, fontWeight: 600, color: opts.accentText, background: opts.accent + '18', padding: '4px 10px', borderRadius: 20, marginRight: 6, marginBottom: 6 }}>{t}</span>;
          })}
        </div>
        <div style={{ fontSize: 13.5, fontWeight: 700, color: opts.accentText, marginTop: 2, transform: hov ? 'translateX(4px)' : 'none', transition: 'transform 0.25s' }}>{opts.cta} →</div>
      </button>
    );
  };

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(180deg,#eef1f4,#e6ebf0)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 18px', fontFamily: "'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" }}>
      <div style={{ maxWidth: 820, width: '100%', textAlign: 'center', marginBottom: 34 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
          <div style={{ width: 40, height: 40, borderRadius: 12, background: 'linear-gradient(135deg,#c62828,#e53935)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>❤️</div>
          <span style={{ fontSize: 20, fontWeight: 800, color: '#111', letterSpacing: '-0.4px' }}>ECG Trainer</span>
        </div>
        <h1 style={{ fontSize: 'clamp(30px, 5vw, 46px)', fontWeight: 800, color: '#0d1117', letterSpacing: '-1px', lineHeight: 1.08, margin: '0 0 12px' }}>
          Learn to read the 12-lead,<br />then prove it.
        </h1>
        <p style={{ fontSize: 15.5, color: '#556', lineHeight: 1.6, maxWidth: 560, margin: '0 auto', fontWeight: 300 }}>
          A self-contained ECG teaching tool built on the Queen's Expanded Clinical Skills curriculum. Work through the interactive lessons, then sharpen up on real-style cases and a timed test.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18, maxWidth: 720, width: '100%' }}>
        <Card icon="📚" accent="#1976d2" accentText="#1565c0" title="Learn"
          desc="Interactive lessons that build from the grid up: rate, rhythm, axis, P waves, blocks, bundle branches, and ischemia — with click-to-identify checkpoints throughout."
          tags={['Rate · Rhythm · Axis', 'Blocks & BBB', 'Ischemia & QT']}
          cta="Start learning"
          onClick={function () { go('learn'); }} />
        <Card icon="🏋️" accent="#c62828" accentText="#c62828" title="Practice"
          desc="An intro reference 12-lead, a bank of guided cases with a step-by-step tutor, and a timed test mode with selectable difficulty and length."
          tags={['Intro reference ECG', 'Guided cases', 'Timed test']}
          cta="Start practicing"
          onClick={function () { go('practice'); }} />
      </div>

      <div style={{ marginTop: 30, fontSize: 12, color: '#8b949e', textAlign: 'center' }}>
        Runs entirely in your browser · no login, no data leaves this device.
      </div>
    </div>
  );
}

function ECGApp() {
  var _s = useState('home'); var screen = _s[0], setScreen = _s[1];
  var home = function () { setScreen('home'); window.scrollTo(0, 0); };

  if (screen === 'learn') return <LearnModule onHome={home} onPractice={function () { setScreen('practice'); window.scrollTo(0, 0); }} />;
  if (screen === 'practice') return <EKGViewer onHome={home} />;
  return <HomeScreen onSelect={function (s) { setScreen(s); window.scrollTo(0, 0); }} />;
}

Object.assign(window, { ECGApp });
