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
          textAlign: 'left', background: 'var(--surface)', border: '1px solid ' + (hov ? 'var(--green)' : 'var(--line)'),
          borderRadius: 4, padding: '30px 28px', cursor: 'pointer', width: '100%',
          transition: 'border-color 0.25s, transform 0.25s', transform: hov ? 'translateY(-2px)' : 'none',
          display: 'flex', flexDirection: 'column', gap: 14, minHeight: 260,
        }}>
        <div style={{ width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--green)' }}>{opts.icon}</div>
        <div>
          <div style={{ fontFamily: 'var(--serif)', fontSize: 26, fontWeight: 500, color: 'var(--ink)', letterSpacing: '-0.01em', marginBottom: 8 }}>{opts.title}</div>
          <div style={{ fontSize: 14, color: 'var(--ink-soft)', lineHeight: 1.65 }}>{opts.desc}</div>
        </div>
        <div style={{ marginTop: 'auto', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {opts.tags.map(function (t, i) {
            return <div key={i} style={{ fontSize: 12.5, color: 'var(--ink-faint)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--green-mid)', display: 'inline-block' }} />{t}
            </div>;
          })}
        </div>
        <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--green)', marginTop: 6, letterSpacing: '0.01em', transform: hov ? 'translateX(3px)' : 'none', transition: 'transform 0.25s' }}>{opts.cta} &rarr;</div>
      </button>
    );
  };

  // Simple line-art marks (no emoji)
  var bookIcon = (<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5z" /><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5z" /></svg>);
  var pulseIcon = (<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12h4l2-6 4 12 2.5-7 1.5 3H22" /></svg>);
  var logoMark = (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12h4l2-6 4 12 2.5-7 1.5 3H22" /></svg>);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--paper)', display: 'flex', flexDirection: 'column', fontFamily: 'var(--sans)' }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '64px 20px 40px' }}>
        <div style={{ maxWidth: 760, width: '100%', textAlign: 'center', marginBottom: 44 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 9, marginBottom: 26 }}>
            {logoMark}
            <span style={{ fontFamily: 'var(--sans)', fontSize: 15, fontWeight: 600, color: 'var(--ink)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>ECG Trainer</span>
          </div>
          <h1 style={{ fontFamily: 'var(--serif)', fontSize: 'clamp(34px, 5.5vw, 54px)', fontWeight: 500, color: 'var(--ink)', letterSpacing: '-0.02em', lineHeight: 1.1, margin: '0 0 18px' }}>
            Learn to read the 12-lead,<br />then prove it.
          </h1>
          <p style={{ fontSize: 16, color: 'var(--ink-soft)', lineHeight: 1.7, maxWidth: 540, margin: '0 auto' }}>
            A self-contained ECG teaching tool built on the Queen's Expanded Clinical Skills curriculum. Work through the interactive lessons, then sharpen up on real-style cases and a timed test.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, maxWidth: 700, width: '100%' }}>
          <Card icon={bookIcon} title="Learn"
            desc="Interactive lessons that build from the grid up: rate, rhythm, axis, P waves, blocks, bundle branches, and ischemia, with click-to-identify checkpoints and worked examples throughout."
            tags={['Rate, rhythm, axis', 'Blocks and bundle branches', 'Ischemia and QT']}
            cta="Start learning"
            onClick={function () { go('learn'); }} />
          <Card icon={pulseIcon} title="Practice"
            desc="An intro reference 12-lead, a bank of guided cases with a step-by-step tutor, and a timed test mode with selectable difficulty and length."
            tags={['Intro reference ECG', 'Guided cases', 'Timed test']}
            cta="Start practicing"
            onClick={function () { go('practice'); }} />
        </div>
      </div>

      <footer style={{ padding: '22px 20px 30px', textAlign: 'center', borderTop: '1px solid var(--line)' }}>
        <p style={{ fontSize: 13, color: 'var(--ink-soft)', lineHeight: 1.6, maxWidth: 640, margin: '0 auto' }}>
          Created by Md Riaz Mahmud and Prey Patel (Medicine Class of 2028) under the supervision of Dr. Amar Thakrar.
        </p>
      </footer>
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
