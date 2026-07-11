// EKGViewer.jsx - Interactive EKG Learning Module
const { useState, useRef, useMemo, useCallback, useEffect } = React;

// ================================================================
// CONSTANTS & LAYOUT
// ================================================================
const SM=6,LG=SM*5,PX_S=SM*25,PX_MV=55;
const CYC=0.8,CDUR=2.5,CW=Math.round(CDUR*PX_S),CH=140;
const ML=55,MT=12,COLS=4,ROWS=3;
const VBW=ML+COLS*CW+20,VBH=MT+(ROWS+1)*CH+30;
const LEADS=['I','II','III','aVR','aVL','aVF','V1','V2','V3','V4','V5','V6'];
const GRID_L=[['I','aVR','V1','V4'],['II','aVL','V2','V5'],['III','aVF','V3','V6']];

const SEGS=[
  {id:'p',label:'P Wave',desc:'Atrial depolarization - SA node fires, both atria contract',color:'#2e7d32',s:.05,e:.145},
  {id:'pr',label:'PR Segment',desc:'AV node conduction delay (normal 0.12\u20130.20s)',color:'#558b2f',s:.145,e:.168},
  {id:'qrs',label:'QRS Complex',desc:'Ventricular depolarization (normal <0.12s)',color:'#c62828',s:.168,e:.248},
  {id:'st',label:'ST Segment',desc:'Early repolarization plateau - elevation/depression is significant',color:'#e65100',s:.248,e:.330},
  {id:'t',label:'T Wave',desc:'Ventricular repolarization',color:'#6a1b9a',s:.330,e:.480},
];

// ================================================================
// WAVEFORM PARAMETERS
// ================================================================
const NRM={
  'I':{p:[.12,.10,.025],q:[-.04,.175,.008],r:[.75,.20,.012],s:[-.10,.225,.008],t:[.20,.38,.04]},
  'II':{p:[.18,.10,.025],q:[-.05,.175,.008],r:[1.2,.20,.014],s:[-.15,.225,.008],t:[.30,.38,.04]},
  'III':{p:[.06,.10,.025],q:[-.02,.175,.006],r:[.45,.20,.010],s:[-.08,.225,.006],t:[.10,.38,.035]},
  'aVR':{p:[-.10,.10,.025],q:[0,.175,.008],r:[-.40,.20,.012],s:[.05,.225,.008],t:[-.20,.38,.04]},
  'aVL':{p:[.06,.10,.025],q:[-.03,.175,.006],r:[.40,.20,.010],s:[-.06,.225,.006],t:[.12,.38,.035]},
  'aVF':{p:[.12,.10,.025],q:[-.03,.175,.008],r:[.80,.20,.012],s:[-.10,.225,.008],t:[.20,.38,.04]},
  'V1':{p:[.08,.10,.025],q:[0,.175,.006],r:[.25,.20,.008],s:[-.90,.225,.012],t:[-.10,.38,.035]},
  'V2':{p:[.10,.10,.025],q:[0,.175,.006],r:[.45,.20,.010],s:[-.70,.225,.010],t:[.30,.38,.04]},
  'V3':{p:[.10,.10,.025],q:[-.02,.175,.006],r:[.70,.20,.012],s:[-.45,.225,.010],t:[.30,.38,.04]},
  'V4':{p:[.10,.10,.025],q:[-.04,.175,.008],r:[1.0,.20,.012],s:[-.25,.225,.008],t:[.30,.38,.04]},
  'V5':{p:[.10,.10,.025],q:[-.05,.175,.008],r:[1.2,.20,.014],s:[-.12,.225,.006],t:[.25,.38,.04]},
  'V6':{p:[.08,.10,.025],q:[-.04,.175,.006],r:[.90,.20,.012],s:[-.06,.225,.006],t:[.20,.38,.035]},
};

function mkP(overrides,globalMods){
  globalMods=globalMods||{};
  var r={};
  LEADS.forEach(function(l){r[l]=Object.assign({},NRM[l],globalMods);});
  Object.entries(overrides).forEach(function(entry){r[entry[0]]=Object.assign({},r[entry[0]],entry[1]);});
  return r;
}

var TEACH=mkP({
  'V1':{stE:.10},'V2':{stE:.25,r:[.30,.20,.010],s:[-.50,.225,.010],t:[.55,.36,.05]},
  'V3':{stE:.30,q:[-.10,.175,.008],r:[.50,.20,.012],s:[-.25,.225,.010],t:[.50,.36,.05]},
  'V4':{stE:.20,q:[-.10,.175,.008],r:[.70,.20,.012],s:[-.15,.225,.008],t:[.45,.36,.045]},
  'II':{stD:-.08},'III':{stD:-.12},'aVF':{stD:-.10},
});

var P1=mkP({
  'II':{stE:.25,t:[.45,.36,.05]},'III':{stE:.30,q:[-.08,.175,.008],t:[.40,.36,.05]},
  'aVF':{stE:.20,q:[-.06,.175,.008],t:[.35,.36,.045]},
  'I':{stD:-.10},'aVL':{stD:-.18,t:[-.15,.38,.035]},
});

var P2=mkP({},{noP:true,irregular:true,fib:true,noise:.012});

var P3=mkP({
  'V1':{r:[.20,.195,.006],s:[-.50,.215,.015],rPrime:[.55,.240,.016]},
  'V2':{rPrime:[.15,.242,.010]},
  'I':{s:[-.30,.240,.015]},'V5':{s:[-.25,.240,.013]},'V6':{s:[-.25,.240,.013]},
});

// ================================================================
// PRACTICE CASES
// ================================================================
var CASES=[
  {
    title:'Case 1',
    difficulty:'easy',
    dx:/(inferior).{0,40}(stemi|mi\b|infarct)|(stemi|mi\b|infarct).{0,40}(inferior)/i,
    dxLabel:'Inferior STEMI',
    clinical:'68F \u2022 Crushing substernal chest pain \u2192 jaw \u2022 Diaphoretic \u2022 BP 95/60',
    params:P1,
    summary:'\u2705 **Case Complete: Acute Inferior STEMI**\n\n\u2022 Rate: ~75 bpm, NSR\n\u2022 Axis: Normal\n\u2022 ST elevation: II, III, aVF\n\u2022 Reciprocal depression: I, aVL\n\u2022 Culprit: RCA\n\u2022 Action: Cath lab NOW\n\n\ud83d\udca1 **Pearl:** Reciprocal changes distinguish STEMI from pericarditis (diffuse elevation, NO reciprocal changes).',
    steps:[
      {prompt:'New patient. 68-year-old woman - crushing chest pain, jaw radiation, diaphoretic, pressure 95/60. EKG is up.\n\nRate and rhythm. Go.',
        check:function(i){var l=i.toLowerCase();var rt=/7[0-9]|80|seventy/.test(l);var rh=/sinus|regular|nsr|normal/.test(l);return rt&&rh?'y':rt||rh?'p':'n'},
        y:'About 75, normal sinus. Fine.',p:'I need BOTH. Rate AND rhythm. Don\'t make me ask twice.',
        n:'Rhythm strip. Bottom of the page. R-R regular? Count large boxes. 300 divided by that number.',
        give:'It\'s ~75, normal sinus rhythm. P before every QRS. You know this.'},
      {prompt:'Axis. Leads I and aVF. Quick.',
        check:function(i){return/normal|positive|zero/.test(i.toLowerCase())?'y':'n'},
        y:'Normal axis. Both positive. Good.',n:'Lead I - QRS mostly up or down? Same for aVF. Both positive means what?',
        give:'Normal axis. Both leads net positive.'},
      {prompt:'Now the important part. Walk me through the ST segments. Every lead. What do you see?',
        check:function(i){var l=i.toLowerCase();var e=/elevat|raise|st.{0,3}\u2191|lift/.test(l);var f=/ii|iii|avf|inferior|2,.*3|3,.*2/.test(l);return e&&f?'y':e||f?'p':'n'},
        y:'ST elevation in II, III, aVF. Good eye.',p:'You\'re seeing something but I need specifics. WHICH leads? Elevation or depression?',
        n:'Look at II, III, and aVF. Compare the ST segment to baseline. Really look.',
        give:'ST elevation in II, III, and aVF. You cannot miss this on a real patient.'},
      {prompt:'What else? Look at the OTHER leads. Anything reciprocal?',
        check:function(i){var l=i.toLowerCase();var d=/depress|reciproc|st.{0,3}\u2193|down/.test(l);var t=/avl|lead.?i\b|lateral/.test(l);return d&&t?'y':d||t?'p':'n'},
        y:'Reciprocal ST depression in I and aVL. Most people miss that.',p:'Close. Elevation inferiorly - what do you expect in the opposite territory?',
        n:'When you see elevation in one territory, check the opposite leads. Look at I and aVL.',
        give:'Reciprocal ST depression in I and aVL.'},
      {prompt:'Put it all together. Diagnosis.',
        check:function(i){var l=i.toLowerCase();return/inferior/.test(l)&&/stemi|mi\b|infarct/.test(l)?'y':/stemi|mi\b|infarct|inferior/.test(l)?'p':'n'},
        y:'Inferior STEMI. Correct.',p:'What TYPE? What TERRITORY? Be specific.',
        n:'ST elevation in II, III, aVF with reciprocal depression. That\'s a _____ STEMI.',
        give:'Inferior STEMI.'},
      {prompt:'Last question. What artery, and what are you doing right now?',
        check:function(i){var l=i.toLowerCase();var a=/rca|right coronary/.test(l);var c=/cath|pci|intervent|stent/.test(l);return a&&c?'y':a||c?'p':'n'},
        y:'RCA. Cath lab. Now. Time is muscle.\n\n\ud83c\udf89 Excellent work on this case.',p:'I need both - which artery AND what\'s the emergent intervention?',
        n:'What artery feeds the inferior wall? And this patient needs an emergent procedure.',
        give:'Right coronary artery. Activate the cath lab immediately.'},
    ],
  },
  {
    title:'Case 2',
    difficulty:'easy',
    dx:/a.?fib|atrial fib/i,
    dxLabel:'AFib with RVR',
    clinical:'72M \u2022 Palpitations \u00d7 3 hours \u2022 Heart jumping around \u2022 PMH: HTN \u2022 BP 138/85',
    params:P2,
    summary:'\u2705 **Case Complete: AFib with RVR**\n\n\u2022 Rhythm: Irregularly irregular, no P waves\n\u2022 Rate: ~130-140 bpm\n\u2022 QRS: Narrow (supraventricular)\n\u2022 Dx: Atrial fibrillation with rapid ventricular response\n\u2022 Rx: IV rate control (diltiazem/metoprolol)\n\n\ud83d\udca1 **Pearl:** Irregularly irregular = AFib until proven otherwise.',
    steps:[
      {prompt:'Next. 72-year-old man - palpitations for 3 hours, says his heart is jumping around. Hypertension history. BP 138/85.\n\nFirst impression. What jumps out?',
        check:function(i){return/irreg|afib|a.?fib|fibrillat|no p/.test(i.toLowerCase())?'y':/fast|rapid|tach/.test(i.toLowerCase())?'p':'n'},
        y:'Irregularly irregular. You see it. Good.',p:'It IS fast. But tell me about the RHYTHM. Are the R-R intervals all the same?',
        n:'Look at the R-R intervals. Are they evenly spaced? Compare several in a row.',
        give:'R-R intervals are completely irregular - irregularly irregular. That\'s your hallmark finding.'},
      {prompt:'Look at the baseline between QRS complexes. What\'s missing?',
        check:function(i){return/no p|absent|p wave|fibrillat|can.?t find|missing|where/.test(i.toLowerCase())?'y':'n'},
        y:'No organized P waves. Fibrillatory baseline. Good.',n:'Between each QRS you should see something. Can you identify clear, consistent P waves?',
        give:'No P waves. Instead of organized atrial activity, you see chaotic fibrillatory waves.'},
      {prompt:'QRS width - narrow or wide? And tell me why it matters.',
        check:function(i){var l=i.toLowerCase();return/narrow/.test(l)&&/supra|above|not vent|svt|atri/.test(l)?'y':/narrow/.test(l)?'p':'n'},
        y:'Narrow QRS - supraventricular origin. Not VT. Important distinction.',p:'It IS narrow. Now tell me why that matters. Where does this rhythm come from?',
        n:'Measure the QRS. Less than 3 small boxes? If narrow, the arrhythmia originates where?',
        give:'Narrow QRS - under 120ms. Supraventricular origin. Wide QRS would make you worry about VT.'},
      {prompt:'Diagnosis.',
        check:function(i){return/a.?fib|atrial fib|fibrillation/.test(i.toLowerCase())?'y':/svt|tach/.test(i.toLowerCase())?'p':'n'},
        y:'Atrial fibrillation. Rate\'s up around 130-140. What\'s the full name?',p:'More specific. Irregularly irregular, no P waves, narrow QRS. Classic for what?',
        n:'Most common sustained arrhythmia in the world. Irregularly irregular. No P waves.',
        give:'Atrial fibrillation.'},
      {prompt:'The rate is fast. What\'s the complete diagnosis with the rate qualifier?',
        check:function(i){return/rvr|rapid ventricular/.test(i.toLowerCase())?'y':/rapid|fast/.test(i.toLowerCase())?'p':'n'},
        y:'AFib with RVR - rapid ventricular response. Correct.',p:'Close. Rapid ventricular... what?',
        n:'When ventricular rate in AFib exceeds 100, there\'s a specific term. RV_?',
        give:'AFib with RVR - rapid ventricular response.'},
      {prompt:'Management. What are you ordering?',
        check:function(i){return/rate.?control|metoprolol|diltiazem|beta.?block|calcium.?ch|cardizem|lopressor/.test(i.toLowerCase())?'y':/slow|control|iv/.test(i.toLowerCase())?'p':'n'},
        y:'Rate control - IV diltiazem or metoprolol. Get it under 110.\n\n\ud83c\udf89 Well done.',p:'Right idea. Give me a specific drug.',
        n:'First priority in AFib with RVR - rate control or rhythm control? Which drug?',
        give:'Rate control. IV diltiazem or metoprolol.'},
    ],
  },
  {
    title:'Case 3',
    difficulty:'medium',
    dx:/rbbb|right bundle/i,
    dxLabel:'RBBB',
    clinical:'55M \u2022 Pre-operative EKG \u2022 Asymptomatic \u2022 No cardiac history \u2022 Routine surgery',
    params:P3,
    summary:'\u2705 **Case Complete: Right Bundle Branch Block**\n\n\u2022 Rate: ~75, NSR\n\u2022 QRS: Wide (>120ms)\n\u2022 V1: rsR\' pattern\n\u2022 I, V5, V6: Wide slurred S waves\n\u2022 Dx: RBBB\n\u2022 Clinical: Can be normal in isolation\n\n\ud83d\udca1 **Pearl:** MaRRoW - M-shaped in V1 = Right. Isolated RBBB can be benign. New LBBB is ALWAYS significant.',
    steps:[
      {prompt:'Last case. 55-year-old man - routine pre-op EKG. Asymptomatic. No cardiac history.\n\nGo.',
        check:function(i){var l=i.toLowerCase();var rt=/7[0-9]|80/.test(l);var rh=/sinus|regular|nsr|normal/.test(l);return rt&&rh?'y':rt||rh?'p':'n'},
        y:'~75, sinus. Good. Now look at the QRS carefully.',p:'Rate AND rhythm. Both.',
        n:'Basics. Regular rhythm? What rate?',give:'~75 bpm, normal sinus. Now for the interesting part.'},
      {prompt:'Look at the QRS duration. What do you notice?',
        check:function(i){return/wide|broad|prolong|>.*120|thick|long/.test(i.toLowerCase())?'y':'n'},
        y:'Wide QRS - over 120ms. Good catch. Now figure out WHY.',n:'Count small boxes across the QRS. More than 3 small boxes?',
        give:'QRS is wide - over 120ms. When you see this, you need to determine the cause.'},
      {prompt:'Wide QRS. Look at V1 specifically. Describe the morphology.',
        check:function(i){return/rsr|r.?prime|rabbit|two.?peak|m.?shape|double|second.*r/.test(i.toLowerCase())?'y':/tall|posit/.test(i.toLowerCase())?'p':'n'},
        y:'rsR\' - the rabbit ears in V1. Textbook.',p:'Describe the SHAPE more specifically. How many peaks?',
        n:'In V1 - trace the QRS. Small r up, S down, then... what? Second upward deflection?',
        give:'rsR\' pattern - small r, S wave, then tall R prime. Rabbit ears in V1.'},
      {prompt:'Now lateral leads - I, V5, V6. What do you see?',
        check:function(i){return/wide s|deep s|slurred s|broad s|big s/.test(i.toLowerCase())?'y':/s wave/.test(i.toLowerCase())?'p':'n'},
        y:'Wide slurred S waves laterally. Completes the picture.',p:'There IS an S wave - what\'s special about it?',
        n:'Look at the terminal portion of QRS in I and V6.',give:'Wide, slurred S waves in I, V5, V6.'},
      {prompt:'Wide QRS. rsR\' in V1. Wide S laterally. Diagnosis.',
        check:function(i){return/rbbb|right.?bundle/.test(i.toLowerCase())?'y':/bbb|bundle|block/.test(i.toLowerCase())?'p':'n'},
        y:'Right bundle branch block. Correct.',p:'Which SIDE? rsR\' in V1 points to which bundle?',
        n:'MaRRoW. M-shaped in V1 = R for Right. What\'s the diagnosis?',give:'Right bundle branch block - RBBB.'},
      {prompt:'Clinical question. Pre-op EKG, asymptomatic 55-year-old. How worried are you?',
        check:function(i){return/normal|benign|not.?worr|okay|no.?concern|proceed|fine|variant/.test(i.toLowerCase())?'y':/worr|significant|delay|cancel/.test(i.toLowerCase())?'p':'n'},
        y:'Isolated RBBB, asymptomatic - often a normal variant. Surgery proceeds.\n\n\ud83c\udf89 Nice work. All cases complete!',
        p:'Is RBBB always pathologic? Does it carry the same weight as LBBB?',
        n:'Isolated RBBB in a healthy patient - should this delay surgery?',
        give:'Isolated RBBB can be completely normal. Unlike new LBBB (always significant), RBBB alone doesn\'t necessarily indicate pathology.'},
    ],
  },

  // ── Cases 4-15: expanded bank. All waveforms are synthesized from the
  //    generator's parameter model (no reproduced tracings); vignettes and
  //    teaching points are original.
  {
    title:'Case 4',
    difficulty:'easy',
    dx:/(anterior).{0,40}(stemi|mi\b|infarct)|(stemi|mi\b|infarct).{0,40}(anterior)/i,
    dxLabel:'Anterior STEMI',
    clinical:'54M • Crushing chest pain × 45 min • Diaphoretic, nauseated • Smoker • BP 145/92',
    params:mkP({
      'V1':{stE:.22,r:[.15,.20,.008],q:[-.06,.175,.008]},
      'V2':{stE:.35,r:[.20,.20,.008],q:[-.15,.175,.010],t:[.60,.36,.05]},
      'V3':{stE:.38,q:[-.20,.175,.010],r:[.30,.20,.010],t:[.60,.36,.05]},
      'V4':{stE:.28,q:[-.15,.175,.010],r:[.55,.20,.012],t:[.50,.36,.05]},
      'II':{stD:-.10},'III':{stD:-.14},'aVF':{stD:-.12},
    }),
    summary:'**Case Complete: Acute Anterior STEMI**\n\n• Rate: ~75, NSR\n• ST elevation: V1-V4 (max V2-V3)\n• Reciprocal depression: II, III, aVF\n• Culprit: LAD - "the widow-maker"\n• Action: Cath lab NOW\n\nPearl: ** Anterior STEMIs carry the largest territory at risk. Hyperacute T waves in V2-V3 can precede the elevation - look for them.',
    steps:[
      {prompt:'54-year-old man, crushing chest pain for 45 minutes, diaphoretic, smoker. EKG is up.\n\nRate and rhythm first. Go.',
        check:function(i){var l=i.toLowerCase();var rt=/7[0-9]|80|seventy/.test(l);var rh=/sinus|regular|nsr|normal/.test(l);return rt&&rh?'y':rt||rh?'p':'n'},
        y:'~75, sinus. Now the part that matters.',p:'Rate AND rhythm. Both, every time.',
        n:'Rhythm strip, bottom. Regular R-R? 300 divided by large boxes.',
        give:'~75 bpm, normal sinus rhythm. Now look at the ST segments.'},
      {prompt:'ST segments. Walk every lead. What do you see and WHERE?',
        check:function(i){var l=i.toLowerCase();var e=/elevat|raise|lift/.test(l);var f=/v1|v2|v3|v4|anterior|precordial/.test(l);return e&&f?'y':e||f?'p':'n'},
        y:'ST elevation across V1-V4. Correct.',p:'You\'re close - be specific. WHICH leads are elevated?',
        n:'Look at the precordial leads. Compare each ST segment to the baseline. V1 through V4. Really look.',
        give:'ST elevation in V1 through V4, maximal in V2-V3.'},
      {prompt:'Now the limb leads. Anything moving the other way?',
        check:function(i){var l=i.toLowerCase();return/(depress|reciproc|down).{0,40}(ii|iii|avf|inferior)|((ii|iii|avf|inferior).{0,40}(depress|reciproc|down))/.test(l)?'y':/depress|reciproc/.test(l)?'p':'n'},
        y:'Reciprocal depression in the inferior leads. Good.',p:'There IS depression - which territory?',
        n:'Elevation anteriorly - so check the inferior leads: II, III, aVF.',
        give:'Reciprocal ST depression in II, III, and aVF.'},
      {prompt:'Diagnosis. Full name.',
        check:function(i){var l=i.toLowerCase();return/anterior/.test(l)&&/stemi|mi\b|infarct/.test(l)?'y':/stemi|mi\b|infarct/.test(l)?'p':'n'},
        y:'Anterior STEMI. Correct.',p:'What TERRITORY? The leads tell you.',
        n:'ST elevation V1-V4 with inferior reciprocal changes. That territory is called what?',
        give:'Acute anterior STEMI.'},
      {prompt:'Which artery - and what do people call it? Then tell me what happens next.',
        check:function(i){var l=i.toLowerCase();var a=/lad|left anterior descending|widow/.test(l);var c=/cath|pci|stent|intervent/.test(l);return a&&c?'y':a||c?'p':'n'},
        y:'LAD - the widow-maker - and the cath lab, now. Exactly.\n\nStrong work.',p:'I need the artery AND the intervention.',
        n:'V1-V4 is the anterior wall. Which artery runs down the front? And this is a STEMI - where does he go?',
        give:'Left anterior descending - the "widow-maker." Activate the cath lab immediately.'},
    ],
  },
  {
    title:'Case 5',
    difficulty:'medium',
    dx:/(inferior).{0,60}(stemi|mi\b|infarct)|(stemi|mi\b|infarct).{0,60}(inferior)/i,
    dxLabel:'Inferior STEMI + RV involvement',
    clinical:'61F • Chest pain + lightheaded • BP dropped to 84/50 after nitro at home • HR 68',
    params:mkP({
      'II':{stE:.28,t:[.45,.36,.05]},'III':{stE:.34,q:[-.10,.175,.008],t:[.42,.36,.05]},
      'aVF':{stE:.30,q:[-.08,.175,.008]},
      'I':{stD:-.12},'aVL':{stD:-.20,t:[-.18,.38,.035]},
      'V1':{stE:.12,t:[.15,.38,.04]},
    }),
    summary:'**Case Complete: Inferior STEMI with RV Involvement**\n\n• ST elevation: II, III, aVF (III > II)\n• Reciprocal depression: I, aVL\n• V1 elevation → right ventricle\n• Culprit: proximal RCA\n• Action: right-sided leads (V4R), NO nitrates, fluids, cath lab\n\nPearl: ** Hypotension after nitroglycerin in an inferior STEMI is the classic tell of RV involvement - that ventricle is preload-dependent.',
    steps:[
      {prompt:'61-year-old woman. Chest pain, lightheaded - and her pressure crashed to 84/50 after a nitro at home. Remember that.\n\nStart with the ST survey. Go.',
        check:function(i){var l=i.toLowerCase();var e=/elevat/.test(l);var f=/ii|iii|avf|inferior/.test(l);return e&&f?'y':e||f?'p':'n'},
        y:'ST elevation in II, III, aVF. Inferior territory.',p:'Specifics. Which leads are elevated?',
        n:'Look at II, III, and aVF. Compare ST to baseline.',
        give:'ST elevation in II, III, and aVF - with III taller than II. File that detail away.'},
      {prompt:'Reciprocal changes. Where?',
        check:function(i){var l=i.toLowerCase();return/(i\b|avl|lateral|high lateral).{0,30}(depress|down)|(depress|down).{0,30}(i\b|avl|lateral)/.test(l)||/avl/.test(l)?'y':/depress|reciproc/.test(l)?'p':'n'},
        y:'Depression in I and aVL. Textbook mirror.',p:'Inferior elevation - the mirror is in which leads?',
        n:'The reciprocal territory for inferior is high-lateral: leads I and aVL.',
        give:'Reciprocal ST depression in I and aVL.'},
      {prompt:'Now V1. Most people skip it. What do you see?',
        check:function(i){var l=i.toLowerCase();return/elevat/.test(l)&&/v1/.test(l)?'y':/v1|right|rv/.test(l)?'p':'n'},
        y:'ST elevation in V1 in an inferior STEMI. That means something specific.',p:'Look at V1\'s ST segment specifically. Up or down?',
        n:'V1 sits over the right ventricle. Its ST segment - elevated or not?',
        give:'Subtle ST elevation in V1 - in an inferior STEMI, that points at the right ventricle.'},
      {prompt:'Put it together: inferior elevation, III > II, V1 up, and her pressure tanked after nitro. Full diagnosis.',
        check:function(i){var l=i.toLowerCase();return/inferior/.test(l)&&/(rv|right vent|right-sided)/.test(l)?'y':/inferior/.test(l)?'p':'n'},
        y:'Inferior STEMI with right ventricular involvement. Exactly.',p:'Inferior, yes - but what does V1 plus the nitro story add?',
        n:'The RV is preload-dependent. Nitro drops preload. Her BP crashed after nitro. So: inferior STEMI plus…?',
        give:'Inferior STEMI with RV involvement - proximal RCA territory.'},
      {prompt:'Management. Three things - one lead set, one drug class to avoid, one destination.',
        check:function(i){var l=i.toLowerCase();var r=/v4r|right.?sided|right sided lead/.test(l);var n2=/no nitro|avoid nitro|hold nitro|no ntg/.test(l);var c=/cath|pci/.test(l);return(r?1:0)+(n2?1:0)+(c?1:0)>=2?'y':(r||n2||c)?'p':'n'},
        y:'Right-sided leads, no more nitrates - fluids for the pressure - and the cath lab.\n\nThat V1 catch saves lives.',p:'More - leads, the drug to avoid, and where she goes.',
        n:'Confirm with V4R. Nitrates are now contraindicated - the RV needs preload; give fluids. And activate the cath lab.',
        give:'Get right-sided leads (V4R), avoid nitrates and support preload with fluids, and activate the cath lab.'},
    ],
  },
  {
    title:'Case 6',
    difficulty:'medium',
    dx:/(lateral).{0,40}(stemi|mi\b|infarct)|(stemi|mi\b|infarct).{0,40}(lateral)/i,
    dxLabel:'Lateral STEMI',
    clinical:'58M • Chest pain radiating to left arm × 1 hour • HTN, diabetes • BP 152/88',
    params:mkP({
      'I':{stE:.20,t:[.35,.36,.045]},'aVL':{stE:.26,q:[-.08,.175,.008],t:[.35,.36,.045]},
      'V5':{stE:.22,t:[.45,.36,.05]},'V6':{stE:.20,t:[.40,.36,.045]},
      'II':{stD:-.08},'III':{stD:-.14},'aVF':{stD:-.11},
    }),
    summary:'**Case Complete: Lateral STEMI**\n\n• ST elevation: I, aVL, V5, V6\n• Reciprocal depression: II, III, aVF\n• Culprit: circumflex (or a diagonal branch for high-lateral)\n• Action: Cath lab\n\nPearl: ** The lateral wall is the circumflex\'s home turf - and circumflex infarcts are the ones most often electrocardiographically quiet. When you do see them, move.',
    steps:[
      {prompt:'58-year-old man, an hour of chest pain into the left arm, hypertensive and diabetic.\n\nRate, rhythm, then straight into the ST survey. Go.',
        check:function(i){var l=i.toLowerCase();var e=/elevat/.test(l);var f=/avl|v5|v6|lateral|\bi\b/.test(l);return e&&f?'y':e||f?'p':'n'},
        y:'Elevation in I, aVL, V5, V6. You found the wall.',p:'You see elevation - name every lead that has it.',
        n:'Check I and aVL, then V5 and V6. Compare each ST to baseline.',
        give:'Sinus at ~75, with ST elevation in I, aVL, V5, and V6.'},
      {prompt:'Those four leads - what wall of the heart are you looking at?',
        check:function(i){return/lateral/.test(i.toLowerCase())?'y':'n'},
        y:'The lateral wall. Correct.',n:'I, aVL = high lateral. V5, V6 = low lateral. Together they cover which wall?',
        give:'The lateral wall of the left ventricle.'},
      {prompt:'Reciprocal check. Where\'s the mirror?',
        check:function(i){var l=i.toLowerCase();return/(ii|iii|avf|inferior)/.test(l)&&/depress|down|reciproc/.test(l)?'y':/depress|reciproc/.test(l)?'p':'n'},
        y:'Inferior depression - II, III, aVF. Confirms it.',p:'Lateral elevation mirrors into which territory?',
        n:'The electrical opposite of lateral is inferior. Look at II, III, aVF.',
        give:'Reciprocal ST depression in II, III, and aVF.'},
      {prompt:'Diagnosis, and the most likely culprit vessel.',
        check:function(i){var l=i.toLowerCase();var d=/lateral/.test(l)&&/stemi|mi\b|infarct/.test(l);var a=/circumflex|lcx|diagonal/.test(l);return d&&a?'y':d||a?'p':'n'},
        y:'Lateral STEMI, circumflex territory. Correct.',p:'I want the diagnosis AND the artery.',
        n:'Lateral wall belongs to the circumflex (high-lateral alone can be a diagonal). So this is a …?',
        give:'Lateral STEMI - circumflex culprit. Cath lab.'},
      {prompt:'Last one. Circumflex occlusions are famous for something on the 12-lead. What is it, and why does it matter?',
        check:function(i){var l=i.toLowerCase();return/silent|quiet|normal|miss|subtle|non.?diagnostic|electrocardiographically/.test(l)?'y':'n'},
        y:'They can be electrically silent - a normal-looking ECG with a dying lateral wall. High suspicion beats a reassuring tracing.\n\nWell read.',
        n:'Of the three majors, the circumflex is the one that most often occludes WITHOUT diagnostic ST elevation. What does that do to your trust in a "normal" ECG?',
        give:'Circumflex occlusions are often electrocardiographically silent - ongoing ischemic pain with a non-diagnostic ECG still deserves urgent cardiology.'},
    ],
  },
  {
    title:'Case 7',
    difficulty:'hard',
    dx:/(posterior).{0,40}(stemi|mi\b|infarct)|(stemi|mi\b|infarct).{0,40}(posterior)/i,
    dxLabel:'Posterior STEMI',
    clinical:'66F • Chest heaviness + nausea × 2 hrs • Triage read: "no STEMI" • BP 128/76',
    params:mkP({
      'V1':{stD:-.22,r:[.65,.20,.012],s:[-.35,.225,.010],t:[.40,.37,.045]},
      'V2':{stD:-.30,r:[.85,.20,.012],s:[-.30,.225,.010],t:[.45,.37,.05]},
      'V3':{stD:-.18,r:[.80,.20,.012],s:[-.25,.225,.010]},
      'II':{stE:.06},'III':{stE:.08},'aVF':{stE:.07},
    }),
    summary:'**Case Complete: Posterior STEMI**\n\n• V1-V3: marked ST depression + tall R waves + upright T\n• That triad is a MIRROR of posterior elevation\n• Confirm: posterior leads V7-V9\n• Culprit: circumflex or RCA (posterolateral branches)\n• Action: treat as STEMI - cath lab\n\nPearl: ** Flip the paper over: anterior depression with tall R waves IS the posterior elevation. "No STEMI" on the front of the chest is not "no STEMI."',
    steps:[
      {prompt:'66-year-old woman. Two hours of chest heaviness and nausea. Triage already stamped it "no STEMI."\n\nYour job is to decide if they\'re right. Start with the ST survey - everywhere.',
        check:function(i){var l=i.toLowerCase();return/depress/.test(l)&&/v1|v2|v3|anterior|precordial|septal/.test(l)?'y':/depress|no elevat|nothing/.test(l)?'p':'n'},
        y:'ST depression in V1-V3. Now decide what it means.',p:'Something IS there. Look hard at V1 through V3.',
        n:'No obvious elevation anywhere - agreed. But look at V1-V3 and tell me about their ST segments.',
        give:'Marked ST depression in V1-V3. In this story, that is not "ischemia somewhere" - keep going.'},
      {prompt:'Same leads, V1-V3. Look at the R waves. Anything unusual for those leads?',
        check:function(i){var l=i.toLowerCase();return/tall|big|large|prominent|dominant/.test(l)&&/r wave|r\b/.test(l)?'y':/r wave/.test(l)?'p':'n'},
        y:'Tall, dominant R waves where you\'d expect small ones. That\'s the second clue.',p:'Compare to a normal V1-V2 - the R should be small there. Is it?',
        n:'V1-V2 normally have small R waves and deep S waves. These R waves are tall and dominant. Note it.',
        give:'Tall dominant R waves in V1-V2 - abnormal for those leads, and the second clue.'},
      {prompt:'Depression + tall R + upright T, all in V1-V3. There\'s a classic trick for this pattern. What is it telling you?',
        check:function(i){var l=i.toLowerCase();return/posterior|mirror|flip|invert|reciprocal of/.test(l)?'y':'n'},
        y:'It\'s a mirror. Flip it and you\'re looking at posterior ST elevation with Q waves.',
        n:'Imagine turning the paper over or flipping V1-V3 upside down: depression becomes elevation, tall R becomes a deep Q. What wall would that represent?',
        give:'V1-V3 are showing you the posterior wall in a mirror: this is posterior ST elevation viewed from the front.'},
      {prompt:'How do you CONFIRM it - and what\'s your diagnosis?',
        check:function(i){var l=i.toLowerCase();var c=/v7|v8|v9|posterior lead/.test(l);var d=/posterior/.test(l)&&/stemi|mi\b|infarct/.test(l);return c&&d?'y':c||d?'p':'n'},
        y:'Posterior leads V7-V9, and the diagnosis is posterior STEMI.',p:'Both - the confirming lead set AND the diagnosis.',
        n:'There are leads for the back: V7-V9, placed around the left scapula. Elevation there confirms what diagnosis?',
        give:'Place posterior leads V7-V9 - elevation ≥0.5mm there confirms posterior STEMI.'},
      {prompt:'Triage said "no STEMI." Final call - what happens to this patient, and which vessels are on your list?',
        check:function(i){var l=i.toLowerCase();var c=/cath|pci|stemi pathway|activate/.test(l);var a=/circumflex|lcx|rca/.test(l);return c&&a?'y':c||a?'p':'n'},
        y:'Cath lab, circumflex or RCA territory. Triage was wrong - and you caught it.\n\nThis is the one everyone misses. You didn\'t.',p:'Destination AND culprit vessels.',
        n:'A posterior STEMI is a STEMI. Where does she go, and which arteries feed the posterior wall?',
        give:'Activate the cath lab - posterior STEMI, circumflex or RCA culprit. "No STEMI" on the front of the chest is not "no STEMI."'},
    ],
  },
  {
    title:'Case 8',
    difficulty:'easy',
    dx:/v.?tach|ventricular tach|\bvt\b/i,
    dxLabel:'Ventricular tachycardia',
    clinical:'70M • Ischemic cardiomyopathy, EF 30% • Palpitations + presyncope • BP 92/60 • Awake, talking',
    params:mkP({
      'I':{p:[0,.10,.01],q:[0,.05,.001],r:[.95,.12,.05],s:[-.55,.24,.055],t:[0,.30,.01]},
      'II':{p:[0,.10,.01],q:[0,.05,.001],r:[-.85,.12,.05],s:[.45,.24,.05],t:[0,.30,.01]},
      'III':{p:[0,.10,.01],q:[0,.05,.001],r:[-.90,.12,.05],s:[.40,.24,.05],t:[0,.30,.01]},
      'aVR':{p:[0,.10,.01],q:[0,.05,.001],r:[.75,.12,.05],s:[-.30,.24,.05],t:[0,.30,.01]},
      'aVL':{p:[0,.10,.01],q:[0,.05,.001],r:[.60,.12,.045],s:[-.30,.24,.05],t:[0,.30,.01]},
      'aVF':{p:[0,.10,.01],q:[0,.05,.001],r:[-.85,.12,.05],s:[.40,.24,.05],t:[0,.30,.01]},
      'V1':{p:[0,.10,.01],q:[0,.05,.001],r:[1.0,.12,.05],s:[-.40,.24,.05],t:[0,.30,.01]},
      'V2':{p:[0,.10,.01],q:[0,.05,.001],r:[1.05,.12,.05],s:[-.45,.24,.055],t:[0,.30,.01]},
      'V3':{p:[0,.10,.01],q:[0,.05,.001],r:[.95,.12,.05],s:[-.50,.24,.055],t:[0,.30,.01]},
      'V4':{p:[0,.10,.01],q:[0,.05,.001],r:[.85,.12,.05],s:[-.60,.24,.055],t:[0,.30,.01]},
      'V5':{p:[0,.10,.01],q:[0,.05,.001],r:[.70,.12,.05],s:[-.70,.24,.055],t:[0,.30,.01]},
      'V6':{p:[0,.10,.01],q:[0,.05,.001],r:[.60,.12,.05],s:[-.75,.24,.055],t:[0,.30,.01]},
    },{noP:true,cyc:.36,noise:.010}),
    summary:'**Case Complete: Monomorphic Ventricular Tachycardia**\n\n• Rate: ~165, regular\n• QRS: very wide, uniform beat-to-beat\n• No visible P waves; positive aVR\n• Substrate: ischemic cardiomyopathy (scar)\n• Action: pads on; amiodarone if stable, synchronized cardioversion the moment he isn\'t\n\nPearl: ** Wide-complex tachycardia in a patient with prior MI is VT until proven otherwise - treat the patient, not your doubt.',
    steps:[
      {prompt:'70-year-old, old infarcts, EF 30%. Palpitations and nearly passed out. BP 92/60 but he\'s talking to you.\n\nFirst impression - rate and regularity. Go.',
        check:function(i){var l=i.toLowerCase();var rt=/1[4-8][0-9]|fast|tach/.test(l);var rg=/regular/.test(l);return rt&&rg?'y':rt||rg?'p':'n'},
        y:'~165 and regular. Good.',p:'Rate AND regularity - both matter enormously here.',
        n:'R-R spacing - even or chaotic? And count: 300 over large boxes.',
        give:'~165 bpm and regular as a metronome.'},
      {prompt:'QRS width. Narrow or wide? Measure, don\'t vibe.',
        check:function(i){return/wide|broad|>.*120|big/.test(i.toLowerCase())?'y':'n'},
        y:'Very wide. That single finding drives everything now.',n:'More than 3 small boxes across? That\'s wide.',
        give:'Very wide - well over 120ms in every lead.'},
      {prompt:'Hunt for P waves. And glance at aVR while you\'re there.',
        check:function(i){var l=i.toLowerCase();return/no p|absent|can.?t (see|find)|dissoc/.test(l)?'y':/p wave/.test(l)?'p':'n'},
        y:'No visible P waves - and aVR is positive. Both point the same direction.',p:'Can you actually identify consistent P waves? Be honest.',
        n:'Look between complexes - organized atrial activity? And is aVR positive or negative?',
        give:'No discernible P waves, and a positive aVR - both favor a ventricular origin.'},
      {prompt:'Wide, fast, regular, no Ps, scarred heart. Call it.',
        check:function(i){var l=i.toLowerCase();return/ventricular tach|vtach|vt\b|monomorphic/.test(l)?'y':/svt|aberran/.test(l)?'p':'n'},
        y:'Monomorphic VT. Correct call.',p:'SVT with aberrancy exists - but in a 70-year-old with scar? Play the odds. What do you TREAT it as?',
        n:'Wide-complex tachycardia + structural heart disease = ? until proven otherwise.',
        give:'Monomorphic ventricular tachycardia - and any wide-complex tachycardia gets treated as VT until proven otherwise.'},
      {prompt:'He still has a pulse and a pressure of 92. Management - now, and if he deteriorates.',
        check:function(i){var l=i.toLowerCase();var s=/amiodarone|procainamide|antiarrhythm/.test(l);var u=/cardiovert|shock|synchroniz/.test(l);return s&&u?'y':s||u?'p':'n'},
        y:'Pads on, amiodarone while he\'s stable - synchronized cardioversion the second he isn\'t.\n\nClean case.',p:'Two arms: the stable plan AND the unstable trigger.',
        n:'Stable VT with a pulse: antiarrhythmic (amiodarone). Any instability - pressure, mentation, pain: synchronized cardioversion. And pads go on NOW either way.',
        give:'Pads on immediately. Amiodarone infusion while stable; synchronized cardioversion at the first sign of deterioration.'},
    ],
  },
  {
    title:'Case 9',
    difficulty:'hard',
    dx:/complete heart block|third.?degree|3rd.?degree|\bchb\b|complete.{0,10}block/i,
    dxLabel:'Complete (third-degree) heart block',
    clinical:'78F • Syncope this morning • "Dizzy all week" • On metoprolol • HR 40 • BP 104/62',
    params:mkP({},{cyc:1.5,pCyc:.75}),
    summary:'**Case Complete: Complete (Third-Degree) Heart Block**\n\n• Atrial rate ~80, ventricular rate ~40 - independent\n• P waves march through; PR completely variable\n• Narrow escape → junctional pacemaker\n• Action: pads on, hold AV-nodal blockers, pacing pathway (transcutaneous → transvenous → permanent)\n\nPearl: ** The diagnosis is a RELATIONSHIP finding - two regular rhythms ignoring each other. Map every P and every QRS before you call anything.',
    steps:[
      {prompt:'78-year-old, syncope this morning, dizzy for a week, on metoprolol. HR 40.\n\nVentricular rate and regularity first. Go.',
        check:function(i){var l=i.toLowerCase();var rt=/40|38|42|slow|brady/.test(l);var rg=/regular/.test(l);return rt&&rg?'y':rt||rg?'p':'n'},
        y:'~40 and regular. A slow, steady ventricle.',p:'Rate AND regularity of the QRS complexes.',
        n:'Count QRS complexes on the rhythm strip. 300 over large boxes between R waves.',
        give:'Ventricular rate ~40, perfectly regular.'},
      {prompt:'Now ONLY the P waves. Find every one on the rhythm strip. What\'s the atrial rate, and are they regular?',
        check:function(i){var l=i.toLowerCase();var rt=/80|75|85|faster|more p/.test(l);var rg=/regular|march/.test(l);return rt&&rg?'y':rt||rg?'p':'n'},
        y:'Atrial rate ~80, regular - twice the ventricular rate. Two clocks.',p:'Count the Ps - including ones hiding in QRS complexes and T waves.',
        n:'Some P waves are buried in QRS complexes and T waves. March them out with calipers - the atrial rhythm is its own clock.',
        give:'P waves march regularly at ~80 - including ones buried in QRSs and T waves. Two P waves for every QRS.'},
      {prompt:'Now the money question: what is the RELATIONSHIP between those P waves and the QRS complexes?',
        check:function(i){var l=i.toLowerCase();return/no relation|dissoc|independen|variable pr|unrelated|ignor/.test(l)?'y':/pr/.test(l)?'p':'n'},
        y:'None. The PR interval is different every beat - AV dissociation.',p:'Measure the PR on consecutive beats. Is it constant?',
        n:'Measure P-to-QRS on several beats. Constant? Lengthening? Or completely random?',
        give:'There is no relationship - the PR is different every beat. Atria and ventricles are running independently.'},
      {prompt:'Two independent regular rhythms, atria faster than ventricles. Diagnosis - and what\'s driving the ventricles?',
        check:function(i){var l=i.toLowerCase();var d=/complete|third.?degree|3rd/.test(l);var e=/junctional|escape/.test(l);return d&&e?'y':d?'p':'n'},
        y:'Complete heart block with a junctional escape - the narrow QRS at 40 gives the escape away.',p:'Right block. Now: the QRS is narrow at ~40 - where is that escape rhythm coming from?',
        n:'AV dissociation with atria faster than ventricles = complete (third-degree) heart block. Narrow QRS escape at 40 = junctional.',
        give:'Complete (third-degree) heart block, with a narrow junctional escape at ~40.'},
      {prompt:'She\'s on metoprolol and she fainted. Management - the whole pathway.',
        check:function(i){var l=i.toLowerCase();var h=/hold|stop|discontinu/.test(l)&&/metoprolol|beta|av.?nodal/.test(l);var p2=/pac/.test(l);return h&&p2?'y':h||p2?'p':'n'},
        y:'Hold the metoprolol, pads on, pacing pathway: transcutaneous if unstable, transvenous bridge, permanent pacemaker conversation.\n\nHard case, well mapped.',p:'Two arms - the drug AND the electricity.',
        n:'First: stop the AV-nodal blocker. Then: this is a pacing indication - transcutaneous pads now, transvenous if needed, and she\'s earned a permanent pacemaker workup. Atropine rarely helps at this level of block.',
        give:'Hold the metoprolol, put pads on, and move down the pacing pathway - transcutaneous → transvenous → permanent pacemaker evaluation.'},
    ],
  },
  {
    title:'Case 10',
    difficulty:'medium',
    dx:/lbbb|left bundle/i,
    dxLabel:'LBBB',
    clinical:'63M • New exertional dyspnea • Sent in from clinic with "abnormal ECG" • No prior tracing',
    params:mkP({
      'V1':{q:[0,.175,.001],r:[.10,.19,.006],s:[-1.2,.24,.030],t:[.35,.38,.045]},
      'V2':{q:[0,.175,.001],r:[.15,.19,.008],s:[-1.0,.24,.028],t:[.30,.38,.045]},
      'V3':{q:[0,.175,.001],r:[.25,.20,.010],s:[-.70,.245,.025],t:[.25,.38,.04]},
      'I':{q:[0,.175,.001],r:[.70,.195,.020],rPrime:[.65,.245,.020],s:[-.02,.30,.004],t:[-.18,.38,.04]},
      'aVL':{q:[0,.175,.001],r:[.50,.195,.018],rPrime:[.45,.245,.018],s:[-.02,.30,.004],t:[-.14,.38,.035]},
      'V5':{q:[0,.175,.001],r:[.80,.195,.020],rPrime:[.75,.248,.020],s:[-.02,.30,.004],t:[-.20,.38,.04]},
      'V6':{q:[0,.175,.001],r:[.75,.195,.020],rPrime:[.70,.248,.020],s:[-.02,.30,.004],t:[-.18,.38,.04]},
    }),
    summary:'**Case Complete: Left Bundle Branch Block**\n\n• QRS wide (>120ms)\n• V1-V2: deep, wide QS complexes\n• I, aVL, V5, V6: broad notched R, NO septal Q waves\n• Discordant ST/T (opposite the QRS)\n• Mnemonic: WiLLiaM - W in V1, M in V6 = Left\n• New LBBB is ALWAYS significant - workup required\n\nPearl: ** LBBB rewrites the whole ECG - ischemia reads differently underneath it (Sgarbossa criteria). And a NEW LBBB with chest pain is treated as a STEMI equivalent in the right clinical context.',
    steps:[
      {prompt:'63-year-old man, new shortness of breath on exertion, sent in with an "abnormal ECG" and no old tracing to compare.\n\nRate, rhythm, and the first abnormality. Go.',
        check:function(i){var l=i.toLowerCase();var rh=/sinus|regular|nsr/.test(l);var w=/wide|broad/.test(l);return rh&&w?'y':rh||w?'p':'n'},
        y:'Sinus, ~75 - and a wide QRS. Now explain the width.',p:'Rhythm AND the QRS - look at its duration.',
        n:'P before every QRS? Then measure the QRS - more than 3 small boxes?',
        give:'Normal sinus at ~75 with a wide QRS - over 120ms. Now we find out why.'},
      {prompt:'Wide QRS - so look at V1. Describe what you see.',
        check:function(i){var l=i.toLowerCase();return/qs|deep|negative|down|no r/.test(l)?'y':/rsr|rabbit/.test(l)?'p':'n'},
        y:'A deep, wide, negative QS complex - no rabbit ears here.',p:'Look again - is there a tall second R peak in V1, or is it all negative?',
        n:'In V1: is the QRS dominantly positive with two peaks, or one deep negative deflection?',
        give:'V1 shows a deep, wide QS - dominantly negative. That is the opposite of RBBB\'s rabbit ears.'},
      {prompt:'Now the lateral leads - I, aVL, V5, V6. Shape of the R wave, and check for the little septal Q waves.',
        check:function(i){var l=i.toLowerCase();var m=/notch|m.?shape|broad r|slurred r|wide r|two peak/.test(l);var q2=/no q|absent q|missing q/.test(l);return m&&q2?'y':m||q2?'p':'n'},
        y:'Broad notched R waves - the "M" - and the septal Qs are gone. Classic.',p:'Two things there: the R wave shape AND whether small Q waves are present.',
        n:'Lateral leads: is the R broad and notched like an M? And the tiny normal Q waves in V5-V6 - there or gone?',
        give:'Broad, notched (M-shaped) R waves in I, aVL, V5, V6 - with absent septal Q waves.'},
      {prompt:'W in V1, M in V6. Diagnosis.',
        check:function(i){return/lbbb|left bundle/.test(i.toLowerCase())?'y':/bundle|block|bbb/.test(i.toLowerCase())?'p':'n'},
        y:'Left bundle branch block. WiLLiaM.',p:'Which side? W in V1, M in V6 spells…?',
        n:'WiLLiaM vs MaRRoW: W-V1/M-V6 = Left. M-V1/W-V6 = Right. So?',
        give:'Left bundle branch block - WiLLiaM.'},
      {prompt:'No prior ECG, new symptoms. How seriously do you take a NEW LBBB - and what does it do to ischemia reading?',
        check:function(i){var l=i.toLowerCase();var s=/serious|significant|always|workup|patholog|never normal|echo|cardiology/.test(l);var g=/sgarbossa|discordan|harder|mask|can.?t read|obscure/.test(l);return s&&g?'y':s||g?'p':'n'},
        y:'New LBBB is always significant - this man gets a workup. And underneath LBBB, ordinary ST rules break: you need Sgarbossa criteria.\n\nExactly right.',p:'Two parts: the significance of NEW LBBB, and what it does to reading ischemia.',
        n:'Unlike isolated RBBB, new LBBB is never dismissed - it demands a structural and ischemic workup. And it distorts ST/T so much that STEMI reading requires special (Sgarbossa) criteria.',
        give:'New LBBB is always significant - echo and ischemic workup. And remember: with LBBB, standard STEMI criteria fail; use Sgarbossa.'},
    ],
  },
  {
    title:'Case 11',
    difficulty:'hard',
    dx:/bifascicular|rbbb.{0,60}(lafb|left ant|left axis|hemiblock)|(lafb|left ant).{0,60}rbbb/i,
    dxLabel:'Bifascicular block (RBBB + LAFB)',
    clinical:'74M • Two syncopal episodes this month • No chest pain • HR 72 • BP 136/80',
    params:mkP({
      'V1':{r:[.20,.195,.006],s:[-.50,.215,.015],rPrime:[.60,.245,.016],t:[-.15,.38,.035]},
      'V2':{rPrime:[.18,.246,.010]},
      'I':{r:[.85,.20,.012],s:[-.30,.245,.015]},
      'aVL':{r:[.75,.20,.012],q:[-.08,.175,.006]},
      'V5':{s:[-.28,.245,.013]},'V6':{s:[-.28,.245,.013]},
      'II':{r:[.25,.20,.010],s:[-.60,.23,.012]},
      'III':{r:[.15,.20,.008],s:[-.75,.23,.012]},
      'aVF':{r:[.18,.20,.009],s:[-.68,.23,.012]},
    }),
    summary:'**Case Complete: Bifascicular Block (RBBB + LAFB)**\n\n• Wide QRS, rsR\' in V1, wide S in I/V6 → RBBB\n• Left axis deviation (I up, aVF down) → LAFB\n• Two of three fascicles down + syncope\n• Concern: intermittent complete heart block\n• Action: admit to monitoring, EP referral - likely pacemaker workup\n\nPearl: ** RBBB alone can be benign. RBBB + LAFB + syncope is a different animal - the conduction system is running on its last fascicle.',
    steps:[
      {prompt:'74-year-old man. Two syncopal episodes this month, no chest pain, normal vitals.\n\nStart simple: rate, rhythm, QRS width.',
        check:function(i){var l=i.toLowerCase();var rh=/sinus|regular|nsr/.test(l);var w=/wide|broad/.test(l);return rh&&w?'y':rh||w?'p':'n'},
        y:'Sinus ~72, wide QRS. Now dissect the width.',p:'All three: rate, rhythm, and QRS duration.',
        n:'P before each QRS? R-R regular? QRS more than 3 small boxes?',
        give:'Sinus at ~72 with a wide QRS. Two findings are hiding in it - find both.'},
      {prompt:'V1 first. Morphology?',
        check:function(i){return/rsr|rabbit|r prime|m.?shape|two peak|double/.test(i.toLowerCase())?'y':/positive|tall/.test(i.toLowerCase())?'p':'n'},
        y:'rsR′ - rabbit ears. RBBB, finding one.',p:'Describe the shape - how many upward peaks?',
        n:'Trace V1: small r, S dip, then a second taller R′. Recognize it?',
        give:'rsR′ in V1 with wide lateral S waves - right bundle branch block. That\'s finding one.'},
      {prompt:'Now the AXIS. Lead I and aVF - net up or net down in each?',
        check:function(i){var l=i.toLowerCase();var la=/left axis|lad\b/.test(l);var det=/i.{0,20}(up|positive)/.test(l)&&/avf.{0,20}(down|negative)/.test(l);return la||det?'y':/axis/.test(l)?'p':'n'},
        y:'I up, aVF down - left axis deviation. Finding two.',p:'Lead I: net positive or negative? aVF: net positive or negative? Then name the axis.',
        n:'Lead I is strongly positive; aVF is dominantly negative. Positive-I/negative-aVF places the axis where?',
        give:'Left axis deviation - lead I positive, aVF negative. Finding two.'},
      {prompt:'RBBB plus left axis deviation with no other cause. Put a name on the combination.',
        check:function(i){var l=i.toLowerCase();return/bifascicular/.test(l)?'y':/lafb|hemiblock|fascic/.test(l)?'p':'n'},
        y:'Bifascicular block - RBBB + left anterior fascicular block.',p:'The LAD here IS a fascicular block. RBBB + LAFB together are called…?',
        n:'The left axis means the left anterior fascicle is down. Right bundle down too. Two of three pathways dead = ?',
        give:'Bifascicular block: RBBB plus left anterior fascicular block.'},
      {prompt:'Now connect it to the story: two of three fascicles down, and he\'s fainting. What are you afraid of, and what do you do?',
        check:function(i){var l=i.toLowerCase();var f=/complete|third|chb|high.?grade|intermittent.{0,20}block/.test(l);var m=/monitor|admit|ep|electrophys|pacemaker|pacing/.test(l);return f&&m?'y':f||m?'p':'n'},
        y:'Intermittent complete heart block dropping him to the floor - admit on a monitor, EP referral, and he\'s probably leaving with a pacemaker.\n\nThat\'s attending-level synthesis.',p:'Two parts - the feared rhythm AND the disposition.',
        n:'One fascicle is the only thing keeping his AV conduction alive. If it flickers: complete heart block = syncope. So: monitored admission, EP consult, pacemaker evaluation.',
        give:'Fear intermittent complete heart block - syncope in bifascicular block is pacemaker territory. Admit to telemetry with EP referral.'},
    ],
  },
  {
    title:'Case 12',
    difficulty:'medium',
    dx:/hyperkal|hyper.?k\b|high potassium/i,
    dxLabel:'Hyperkalemia',
    clinical:'52M • Missed dialysis × 2 sessions • Weakness + nausea • Point-of-care K: 7.1 • HR 78',
    params:mkP({
      'aVR':{p:[-.03,.10,.030],t:[-.25,.37,.02]},
      'I':{t:[.40,.37,.016]},'II':{t:[.55,.37,.018]},'III':{t:[.35,.37,.016]},
      'aVL':{t:[.25,.37,.015]},'aVF':{t:[.45,.37,.018]},
      'V1':{t:[.30,.37,.016]},'V2':{t:[.75,.37,.018]},'V3':{t:[.80,.37,.018]},
      'V4':{t:[.70,.37,.018]},'V5':{t:[.60,.37,.018]},'V6':{t:[.50,.37,.018]},
    },{p:[.05,.10,.030]}),
    summary:'**Case Complete: Hyperkalemia (K 7.1)**\n\n• Tall, narrow, "tented" T waves - best in V2-V4\n• Flattened, broad P waves - the atria drown first\n• Next stages: QRS widening → sine wave → arrest\n• Action: CALCIUM FIRST (stabilize membranes), then insulin/D50, salbutamol - and dialysis\n\nPearl: ** The T waves look like they\'d hurt to sit on. And the ECG can move faster than the lab - treat the tracing, not just the number.',
    steps:[
      {prompt:'52-year-old dialysis patient who missed two sessions. Weak, nauseated. The iSTAT already says K 7.1 - but I want you to read the ECG like you didn\'t know.\n\nWhat grabs you first?',
        check:function(i){var l=i.toLowerCase();return/t wave/.test(l)&&/tall|peak|tent|narrow|pointy|sharp/.test(l)?'y':/t wave/.test(l)?'p':'n'},
        y:'Tall, narrow, tented T waves. The classic.',p:'Something about the T waves - describe their shape precisely.',
        n:'Look at V2-V4. The T waves - tall? Narrow? Symmetric? Like a tent pole?',
        give:'Tall, narrow, symmetric "tented" T waves - sharpest in V2-V4.'},
      {prompt:'Now the P waves. Compare them to a normal tracing.',
        check:function(i){var l=i.toLowerCase();return/flat|small|broad|low|barely|diminish|hard to see/.test(l)?'y':'n'},
        y:'Flattened and broad - the atria are the first casualty of potassium.',n:'P waves in II - normal amplitude, or shrinking into the baseline?',
        give:'P waves are flattened and broadened - rising potassium silences the atria first.'},
      {prompt:'If this potassium keeps climbing, walk me through what happens to this ECG, in order.',
        check:function(i){var l=i.toLowerCase();var w=/qrs.{0,20}(wide|broad)|wide.{0,10}qrs/.test(l);var s=/sine/.test(l);return w&&s?'y':w||s?'p':'n'},
        y:'QRS widens, P waves vanish, then the sine wave - then arrest. Exactly the march.',p:'More - what happens to the QRS, and what\'s the terminal pattern called?',
        n:'The sequence: tented T → P flattening → QRS widening → sine wave → VF/asystole. Say it back.',
        give:'Progressive QRS widening, loss of P waves, then the sine-wave pattern - the doorstep of arrest.'},
      {prompt:'Treatment. First drug in, and WHY that one first.',
        check:function(i){var l=i.toLowerCase();var c=/calcium/.test(l);var w=/stabiliz|membrane|protect/.test(l);return c&&w?'y':c?'p':'n'},
        y:'Calcium first - it stabilizes the myocardial membrane immediately. It buys the time everything else needs.',p:'Right drug. Now tell me what calcium actually does - does it lower the potassium?',
        n:'The first drug doesn\'t lower potassium at all - it protects the heart while you work. Which one?',
        give:'IV calcium (gluconate) first - it stabilizes cardiac membranes within minutes. It buys time; it does not lower K.'},
      {prompt:'Calcium\'s in. Finish the sequence - shift it, then get rid of it.',
        check:function(i){var l=i.toLowerCase();var s=/insulin/.test(l);var d=/dialysis/.test(l);return s&&d?'y':s||d?'p':'n'},
        y:'Insulin with D50 (± salbutamol) shifts it in; dialysis takes it out. He needs the machine today.\n\nTextbook management.',p:'Two phases: the temporary SHIFT, and the definitive REMOVAL.',
        n:'Shift: insulin + dextrose, nebulized salbutamol. Remove: this is a dialysis patient - what removes it definitively?',
        give:'Insulin/D50 and salbutamol to shift potassium into cells; urgent dialysis to remove it. Serial ECGs throughout.'},
    ],
  },
  {
    title:'Case 13',
    difficulty:'hard',
    dx:/hypokal|hypo.?k\b|low potassium/i,
    dxLabel:'Hypokalemia',
    clinical:'38F • Prolonged vomiting × 5 days • Palpitations + leg cramps • K 2.3 • HR 82',
    params:mkP({
      'aVR':{t:[-.08,.36,.030]},
      'II':{rPrime:[.15,.52,.032],stD:-.04},
      'V2':{rPrime:[.22,.52,.035],stD:-.05},
      'V3':{rPrime:[.25,.52,.035],stD:-.05},
      'V4':{rPrime:[.20,.52,.032],stD:-.04},
      'V5':{rPrime:[.18,.52,.030],stD:-.04},
      'V6':{rPrime:[.14,.52,.028]},
    },{t:[.09,.36,.030]}),
    summary:'**Case Complete: Hypokalemia (K 2.3)**\n\n• Flattened T waves everywhere\n• Prominent U waves after the T (best V2-V4) - the giveaway\n• Mild ST depression; long "QT" is often QU\n• Risk: torsades de pointes, digoxin toxicity potentiation\n• Action: replace K - AND magnesium; cardiac monitoring\n\nPearl: ** If the "T wave" seems to have a shadow following it, that shadow is a U wave. Potassium won\'t stay in until magnesium is replaced too.',
    steps:[
      {prompt:'38-year-old woman, five days of vomiting, palpitations, cramps. K is 2.3.\n\nRead it cold: what happened to the T waves?',
        check:function(i){var l=i.toLowerCase();return/flat|small|low|diminish/.test(l)?'y':'n'},
        y:'Flattened, low-amplitude T waves across the tracing.',n:'Compare T amplitude to a normal ECG - tall and healthy, or barely there?',
        give:'T waves are flattened nearly everywhere - opposite problem to the last case.'},
      {prompt:'Now look immediately AFTER each T wave in V2-V4. Slowly. What do you see?',
        check:function(i){var l=i.toLowerCase();return/u wave/.test(l)||/second (hump|wave|bump)|extra (hump|wave|bump)|another wave|shadow/.test(l)?'y':'n'},
        y:'A second hump after the T - the U wave. That\'s the diagnosis hiding in plain sight.',
        n:'There\'s an extra low, broad hump after each T wave - easiest to see in V2-V4. It has a one-letter name.',
        give:'Prominent U waves - a distinct hump following each T wave, classic for hypokalemia.'},
      {prompt:'Flat T, prominent U, a whisper of ST depression. Why does the "long QT" on the machine read lie to you here?',
        check:function(i){var l=i.toLowerCase();return/qu|u wave.{0,40}(qt|measure)|(qt|measure).{0,40}u wave|merg|fus/.test(l)?'y':/qt/.test(l)?'p':'n'},
        y:'The machine is measuring to the end of the U - a QU interval, not QT. Either way, repolarization is stretched and vulnerable.',p:'What is the computer including in its "QT" measurement when U waves are big?',
        n:'When T flattens and U grows, they merge - the caliper lands on the U\'s end. The measured interval is really QU.',
        give:'The T and U merge, so the machine measures a QU interval - but the vulnerability of prolonged repolarization is real either way.'},
      {prompt:'What rhythm are you actually afraid of in severe hypokalemia?',
        check:function(i){var l=i.toLowerCase();return/torsade|polymorphic vt|tdp/.test(l)?'y':/vt|ventricular|arrhythm/.test(l)?'p':'n'},
        y:'Torsades de pointes. Prolonged repolarization is its runway.',p:'A specific POLYMORPHIC ventricular tachycardia - the twisting one.',
        n:'Long repolarization + early afterdepolarizations = the twisting-of-points VT. Name it.',
        give:'Torsades de pointes - and hypokalemia also potentiates digoxin toxicity. She goes on a monitor.'},
      {prompt:'Replacement plan - and there\'s a second electrolyte you MUST address. Which, and why?',
        check:function(i){var l=i.toLowerCase();var m=/magnesium|mg\b/.test(l);var w=/won.?t (stay|hold|correct)|refractor|cofactor|retain|waste|keep.{0,15}(k|potassium)/.test(l);return m&&w?'y':m?'p':'n'},
        y:'Magnesium - without it the kidneys keep wasting potassium and the K just won\'t stick. Replace both, monitor, recheck.\n\nSharp eye on those U waves.',p:'Right electrolyte. Why does potassium replacement fail without it?',
        n:'There\'s an electrolyte that gates renal potassium handling. Hypo-K is refractory until you fix hypo-what?',
        give:'Replace potassium AND magnesium - hypokalemia is refractory until magnesium is corrected. Monitor and recheck.'},
    ],
  },
  {
    title:'Case 14',
    difficulty:'easy',
    dx:/paced|pacemaker|pacing/i,
    dxLabel:'Ventricular-paced rhythm',
    clinical:'81M • Routine follow-up • Device implanted 2019 for "slow heart" • Asymptomatic • HR 75',
    params:mkP({
      // p:[…] here is the pacing spike - deliberately taller than every QRS and
      // ultra-narrow, placed just before QRS onset, so it reads as a spike, not a wave.
      'I':{p:[1.3,.150,.002],q:[0,.17,.001],r:[.50,.230,.055],s:[-.12,.33,.030],t:[-.16,.42,.050]},
      'II':{p:[1.3,.150,.002],q:[0,.17,.001],r:[.32,.230,.052],s:[-.48,.33,.045],t:[.12,.42,.050]},
      'III':{p:[1.3,.150,.002],q:[0,.17,.001],r:[.18,.230,.050],s:[-.58,.33,.045],t:[.10,.42,.045]},
      'aVR':{p:[1.3,.150,.002],q:[0,.17,.001],r:[-.42,.230,.052],s:[.05,.33,.026],t:[.14,.42,.050]},
      'aVL':{p:[1.3,.150,.002],q:[0,.17,.001],r:[.42,.230,.052],s:[-.06,.33,.024],t:[-.12,.42,.045]},
      'aVF':{p:[1.3,.150,.002],q:[0,.17,.001],r:[.22,.230,.050],s:[-.52,.33,.045],t:[.10,.42,.046]},
      'V1':{p:[1.5,.150,.002],q:[0,.17,.001],r:[.06,.205,.012],s:[-1.15,.30,.070],t:[.32,.44,.052]},
      'V2':{p:[1.5,.150,.002],q:[0,.17,.001],r:[.08,.205,.014],s:[-1.05,.305,.068],t:[.30,.44,.052]},
      'V3':{p:[1.5,.150,.002],q:[0,.17,.001],r:[.14,.215,.020],s:[-.82,.31,.062],t:[.24,.44,.048]},
      'V4':{p:[1.4,.150,.002],q:[0,.17,.001],r:[.26,.230,.045],s:[-.58,.31,.050],t:[.16,.44,.048]},
      'V5':{p:[1.3,.150,.002],q:[0,.17,.001],r:[.52,.230,.052],s:[-.28,.33,.042],t:[-.14,.42,.048]},
      'V6':{p:[1.3,.150,.002],q:[0,.17,.001],r:[.62,.230,.055],s:[-.16,.33,.036],t:[-.16,.42,.048]},
    }),
    summary:'**Case Complete: Ventricular-Paced Rhythm**\n\n• Sharp pacing spike immediately before every QRS\n• QRS wide with LBBB-like morphology (RV apical lead)\n• Discordant ST/T - expected, not ischemia\n• Interpretation limits: standard ischemia criteria don\'t apply\n• Action: none - device functioning; routine device check\n\nPearl: ** Before you call a wide QRS a bundle branch block, hunt for spikes. A paced ECG is read on its own rules.',
    steps:[
      {prompt:'81-year-old in for routine follow-up. Had a device put in back in 2019 for "a slow heart." Feels fine.\n\nLook at this tracing - what\'s the very first thing you notice, right before each QRS?',
        check:function(i){var l=i.toLowerCase();return/spike|pac/.test(l)?'y':/line|deflection|blip|artifact/.test(l)?'p':'n'},
        y:'Pacing spikes. One crisp vertical line before every QRS.',p:'Those thin vertical deflections - what device makes those?',
        n:'Immediately before each QRS: a razor-thin vertical line. His history tells you exactly what it is.',
        give:'Pacing spikes - a sharp, narrow deflection immediately before every QRS. His pacemaker is driving the rhythm.'},
      {prompt:'Now the QRS that follows each spike. Width and shape - and does the shape remind you of anything?',
        check:function(i){var l=i.toLowerCase();var w=/wide|broad/.test(l);var m=/lbbb|left bundle/.test(l);return w&&m?'y':w?'p':'n'},
        y:'Wide with an LBBB-like pattern - because the lead sits in the right ventricle and depolarizes it first.',p:'It\'s wide, yes - now compare its morphology to the bundle branch blocks you know.',
        n:'Wide QRS, deep negative V1-V3, broad positive lateral leads - which bundle branch block does that mimic, and why would an RV lead do that?',
        give:'Wide, LBBB-like QRS - the pacing lead sits in the right ventricle, so activation spreads RV-first, mimicking LBBB.'},
      {prompt:'The ST segments and T waves point opposite to the QRS in most leads. Concerning?',
        check:function(i){var l=i.toLowerCase();return/discordan|expected|normal for paced|not concern|appropriate/.test(l)?'y':/ischemia|concern|abnormal/.test(l)?'p':'n'},
        y:'Discordance is EXPECTED in a paced rhythm - abnormal depolarization begets abnormal repolarization.',p:'In a wide, abnormally depolarized complex, which way SHOULD the ST/T point?',
        n:'When depolarization is abnormal (paced, LBBB), repolarization goes opposite - discordant ST/T is the baseline state, not injury.',
        give:'No - discordant ST/T is expected with ventricular pacing. It is not ischemia.'},
      {prompt:'Full interpretation, and the trap this tracing sets for the unwary.',
        check:function(i){var l=i.toLowerCase();var d=/paced|pacemaker|v.?paced/.test(l);var t2=/can.?t.{0,20}(read|call|interpret)|mask|hide|don.?t apply|sgarbossa|misread|mistake.{0,20}lbbb|call.{0,20}lbbb/.test(l);return d&&t2?'y':d?'p':'n'},
        y:'Ventricular-paced rhythm - and the trap is calling it LBBB or reading ischemia off standard criteria. Paced ECGs play by their own rules.\n\nClean read.',p:'Right rhythm. Now: what mistake do people make reading ischemia - or bundle blocks - on this tracing?',
        n:'Name the rhythm, then the pitfall: standard ST criteria are void here (modified Sgarbossa if truly needed), and this is not a "new LBBB."',
        give:'Ventricular-paced rhythm, device functioning. Pitfalls: don\'t call it LBBB, and don\'t apply standard ischemia criteria - discordance is expected.'},
    ],
  },
  {
    title:'Case 15',
    difficulty:'easy',
    dx:/a.?fib|atrial fib/i,
    dxLabel:'AFib with RVR (post-op)',
    clinical:'67F • Post-op day 1 hip replacement • Sudden palpitations + SOB • BP 112/74 • HR ~135',
    params:mkP({},{noP:true,irregular:true,fib:true,noise:.016}),
    summary:'**Case Complete: Postoperative AFib with RVR**\n\n• Irregularly irregular, no P waves, narrow QRS\n• Rate ~130-140 - use the 6-second method on irregular rhythms\n• Post-op triggers: pain, hypovolemia, electrolytes, inflammation\n• Action: hunt and treat triggers + rate control; anticoagulation decision; sync cardioversion only if unstable\n\nPearl: ** New post-op AFib is a symptom as much as a rhythm - fix the potassium, the pain, and the volume before reaching reflexively for more drugs.',
    steps:[
      {prompt:'67-year-old woman, day one after a hip replacement. Sudden palpitations and breathlessness. Pressure\'s holding at 112/74.\n\nRhythm first. What kind of irregular is this?',
        check:function(i){var l=i.toLowerCase();return/irregularly irregular|completely irregular|chaotic|no pattern/.test(l)?'y':/irregular/.test(l)?'p':'n'},
        y:'Irregularly irregular - no repeating pattern at all.',p:'Irregular HOW? Regularly irregular (grouped) or irregularly irregular (chaos)?',
        n:'Map several R-R intervals. Any pattern, or pure chaos?',
        give:'Irregularly irregular - the fingerprint of atrial fibrillation.'},
      {prompt:'Confirm it: baseline between the QRS complexes. P waves?',
        check:function(i){return/no p|absent|fibrillat|chaotic|wavy|none/.test(i.toLowerCase())?'y':'n'},
        y:'No P waves - fibrillatory baseline. Confirmed.',n:'Look for organized P waves before each QRS. Present, or a quivering baseline?',
        give:'No organized P waves - just fibrillatory undulation.'},
      {prompt:'The rate. The R-R varies beat to beat - so which counting method do you trust, and what do you get?',
        check:function(i){var l=i.toLowerCase();var m=/6.?second|six.?second|30 large|count.{0,20}multiply/.test(l);var r=/13[0-9]|140|fast|rvr/.test(l);return m&&r?'y':m||r?'p':'n'},
        y:'6-second method: count QRSs in 30 large boxes, times ten - lands around 130-140.',p:'The 300-method fails on irregular rhythms. Which method works, and what\'s the number?',
        n:'For irregular rhythms: count R waves across 30 large boxes (6 seconds), multiply by 10.',
        give:'Use the 6-second method - about 130-140 bpm. AFib with rapid ventricular response.'},
      {prompt:'Day one post-op. Before you reach for the diltiazem - what\'s on your trigger checklist?',
        check:function(i){var l=i.toLowerCase();var n2=0;if(/pain/.test(l))n2++;if(/volume|hypovol|fluid|bleed/.test(l))n2++;if(/electrolyte|potassium|k\b|mag/.test(l))n2++;if(/hypox|oxygen|sat|pe\b|embol/.test(l))n2++;if(/infect|inflam|fever/.test(l))n2++;return n2>=2?'y':n2===1?'p':'n'},
        y:'Pain, volume, electrolytes, hypoxia - and don\'t forget PE on a post-op hip. Fix the fuel, not just the fire.',p:'More - post-op AFib usually has a fuel source. List at least two.',
        n:'Post-op AFib triggers: uncontrolled pain, hypovolemia/bleeding, low K/Mg, hypoxia (think PE after a hip), infection/inflammation.',
        give:'Check pain control, volume status, potassium and magnesium, oxygenation (PE is on the list post-hip), and infection - treat the trigger.'},
      {prompt:'She stays stable. Close it out: rhythm management and the decision you must not forget.',
        check:function(i){var l=i.toLowerCase();var rc=/rate control|diltiazem|metoprolol|beta.?block/.test(l);var ac=/anticoag|chads|stroke risk|doac|heparin/.test(l);return rc&&ac?'y':rc||ac?'p':'n'},
        y:'Rate control while stable - and the anticoagulation/stroke-risk decision, weighed against her fresh surgical site with her surgeon in the loop.\n\nComplete answer.',p:'Two pieces: the rate, and the clot.',
        n:'Stable AFib with RVR: rate control (diltiazem/metoprolol). And AFib\'s real menace is stroke - the anticoagulation decision (timed against surgical bleeding risk) must be made explicitly.',
        give:'Rate control with diltiazem or metoprolol; treat triggers; and make the anticoagulation decision explicitly - balancing stroke risk against post-op bleeding, with the surgical team.'},
    ],
  },

  // ---- Cases from the teaching-deck examples ----
  {
    title:'Case 16',difficulty:'medium',
    dx:/flutter/i,dxLabel:'Atrial flutter (2:1)',
    clinical:'59M • Palpitations + mild dyspnea • ED • Regular narrow tachycardia ~150 • BP 118/74',
    params:mkP({},{noP:true,flutter:true,cyc:0.4}),
    explain:[
      {leads:['II','III','aVF'],seg:'p',color:'#2e7d32',note:'Sawtooth flutter (F) waves in the inferior leads - continuous atrial activity around 300/min with no isoelectric baseline.'},
      {leads:['V1'],seg:'qrs',color:'#c62828',note:'Narrow QRS at ~150 (every 2nd flutter wave conducts) - a regular narrow tachycardia at exactly 150 should always make you think flutter with 2:1 block.'},
    ],
    summary:'**Case Complete: Atrial Flutter with 2:1 block**\n\n• Sawtooth F waves ~300/min, best in II/III/aVF and V1\n• Ventricular rate ~150 (2:1 conduction)\n• Narrow QRS\n• Hard to rate-control; easy to cardiovert/ablate\n\nPearl: ** A regular narrow tachycardia at *exactly* 150 is flutter until proven otherwise. Vagal maneuvers or adenosine can unmask the F waves.',
    steps:[
      {prompt:'59-year-old, palpitations, regular narrow tachycardia around 150. Rate and regularity first.',
        check:function(i){var l=i.toLowerCase();return/150|fast|tach/.test(l)&&/regular/.test(l)?'y':/150|regular/.test(l)?'p':'n'},
        y:'~150 and regular. That exact number is a clue.',p:'Rate AND regularity.',n:'Count it out - a suspiciously round ~150, regular.',give:'Regular, narrow, ~150 - a number that should make you suspicious.'},
      {prompt:'Look at the baseline in II, III, aVF between QRSs. What do you see?',
        check:function(i){return/sawtooth|flutter|f wave|saw.?tooth|picket/.test(i.toLowerCase())?'y':/no p|extra|wave/.test(i.toLowerCase())?'p':'n'},
        y:'Sawtooth flutter waves. There it is.',n:'No flat baseline - a repeating saw-tooth pattern of atrial activity.',give:'Sawtooth F waves at ~300/min - atrial flutter.'},
      {prompt:'Diagnosis with the conduction ratio, and why the rate is 150.',
        check:function(i){var l=i.toLowerCase();return/flutter/.test(l)&&/2.?:?.?1|2 to 1|2:1/.test(l)?'y':/flutter/.test(l)?'p':'n'},
        y:'Atrial flutter with 2:1 block - 300 atrial ÷ 2 = 150 ventricular. Consider rate control, cardioversion, or ablation.\n\nNice.',p:'Flutter, yes - what conduction ratio gives a ventricular rate of 150?',
        n:'Atrial 300, ventricular 150 - so every ___ flutter wave conducts.',give:'Atrial flutter with 2:1 AV conduction (300→150).'},
    ],
  },
  {
    title:'Case 17',difficulty:'easy',
    dx:/first.?degree|1st.?degree|prolonged pr|long pr/i,dxLabel:'First-degree AV block',
    clinical:'70F • Routine pre-op ECG • Asymptomatic • HR 66 • On no AV-nodal drugs',
    params:mkP({'II':{p:[.20,.02,.028]}},{p:[.15,.02,.028],cyc:0.9}),
    explain:[
      {leads:['II'],seg:'pr',color:'#558b2f',note:'Every P wave conducts to a QRS, but the PR interval is uniformly long (> 200 ms / one large box). No dropped beats - that is first-degree AV block.'},
    ],
    summary:'**Case Complete: First-degree AV block**\n\n• PR interval > 200 ms (fixed and long)\n• Every P conducts 1:1 - no dropped beats\n• Usually benign; check AV-nodal drugs, ischemia, electrolytes\n\nPearl: ** First-degree block is a *conduction delay*, not a true block - nothing is dropped.',
    steps:[
      {prompt:'70-year-old, asymptomatic, HR 66. Is every P followed by a QRS?',
        check:function(i){return/yes|every|1:1|conduct/.test(i.toLowerCase())?'y':'n'},
        y:'Yes - 1:1. So no beats are dropped.',n:'Track each P into the next QRS. Any that fail to conduct?',give:'Every P conducts to a QRS - 1:1.'},
      {prompt:'Now measure the PR interval. Normal or long?',
        check:function(i){return/long|prolong|>.?200|wide|big|large/.test(i.toLowerCase())?'y':'n'},
        y:'Prolonged - more than one large box.',n:'From P onset to QRS onset - more than 200 ms (one large box)?',give:'PR is prolonged, > 200 ms.'},
      {prompt:'Diagnosis.',
        check:function(i){return/first.?degree|1st.?degree/.test(i.toLowerCase())?'y':/av block|prolonged pr/.test(i.toLowerCase())?'p':'n'},
        y:'First-degree AV block. Usually benign - review meds and electrolytes.\n\nDone.',p:'Which degree of block conducts every beat with a long PR?',
        n:'Long PR, nothing dropped = ___-degree AV block.',give:'First-degree AV block.'},
    ],
  },
  {
    title:'Case 18',difficulty:'hard',
    dx:/mobitz.?(ii|2)|second.?degree|2nd.?degree|type.?(ii|2)/i,dxLabel:'Second-degree AV block, Mobitz II',
    clinical:'68M • Presyncope • HR ~55, irregular • Anterior MI 3 months ago',
    params:mkP({},{cyc:0.85,dropEvery:4}),
    explain:[
      {leads:['II'],seg:'p',color:'#2e7d32',note:'The P waves march out regularly, but intermittently a P is NOT followed by a QRS - a dropped beat with a CONSTANT PR on the conducted beats. That is Mobitz II.'},
    ],
    summary:'**Case Complete: Mobitz II (second-degree AV block)**\n\n• Constant PR on conducted beats, then a sudden dropped QRS\n• No progressive PR lengthening (that would be Mobitz I / Wenckebach)\n• Infranodal - high risk of progression to complete block → pacemaker\n\nPearl: ** Mobitz II is the dangerous second-degree block. Post-anterior-MI with presyncope, this is a pacing conversation.',
    steps:[
      {prompt:'68-year-old, presyncope, prior anterior MI. The rhythm is regular then a beat is missing. Are the P waves regular?',
        check:function(i){return/yes|regular|march/.test(i.toLowerCase())?'y':'n'},
        y:'P waves march out regularly.',n:'Ignore the QRSs for a moment - are the P waves themselves regular?',give:'Yes, the P waves are regular and marching.'},
      {prompt:'On the conducted beats, is the PR constant or lengthening before the dropped beat?',
        check:function(i){return/constant|same|fixed|no.*chang|not lengthen/.test(i.toLowerCase())?'y':/lengthen|progress|increas/.test(i.toLowerCase())?'p':'n'},
        y:'Constant PR, then a sudden drop - that distinguishes it.',p:'Constant PR = Mobitz II; progressively lengthening = Mobitz I. Which is this?',
        n:'Compare PR on the beats before the drop - do they lengthen, or stay the same?',give:'PR is constant, then a QRS suddenly drops.'},
      {prompt:'Diagnosis and the management concern.',
        check:function(i){var l=i.toLowerCase();return/mobitz.?(ii|2)/.test(l)&&/pac|ppm|pacemaker/.test(l)?'y':/mobitz.?(ii|2)|second.?degree/.test(l)?'p':'n'},
        y:'Mobitz II - infranodal, unpredictable, high risk of complete block. This patient needs pacing.\n\nSharp.',p:'Name the block, then say what it needs.',
        n:'Constant PR + dropped beats + post-anterior-MI = Mobitz II → pacemaker.',give:'Mobitz II second-degree AV block - trend toward a pacemaker.'},
    ],
  },
  {
    title:'Case 19',difficulty:'medium',
    dx:/lvh|left ventric.*hyper|left.*hypertrophy/i,dxLabel:'Left ventricular hypertrophy',
    clinical:'62M • Long-standing hypertension • Routine ECG • Asymptomatic • HR 70',
    params:mkP({
      'V1':{s:[-1.4,.225,.013]},'V2':{s:[-1.5,.225,.013]},
      'V5':{r:[1.4,.20,.015]},'V6':{r:[1.25,.20,.015]},'aVL':{r:[1.2,.20,.014]},
      'I':{r:[.95,.20,.013]},
    }),
    explain:[
      {leads:['V1','V2'],seg:'qrs',color:'#c62828',note:'Deep S waves in V1-V2.'},
      {leads:['V5','V6'],seg:'qrs',color:'#c62828',note:'Tall R waves in V5-V6. S(V1) + R(V5/V6) > 35 mm meets Sokolow-Lyon voltage criteria for LVH.'},
    ],
    summary:'**Case Complete: Left Ventricular Hypertrophy**\n\n• Deep S in V1-V2 + tall R in V5-V6 (Sokolow-Lyon > 35 mm)\n• Often with a lateral "strain" ST/T pattern\n• Common with long-standing hypertension / aortic stenosis\n\nPearl: ** Big left-sided voltages. LVH with strain can also make ST/T changes harder to read.',
    steps:[
      {prompt:'62-year-old hypertensive, asymptomatic. Look at the precordial voltages. What stands out?',
        check:function(i){return/tall|deep|big|large|high volt|voltage/.test(i.toLowerCase())?'y':'n'},
        y:'Big voltages - deep S laterally-right, tall R laterally-left.',n:'Compare the QRS heights to normal - are they unusually large?',give:'Strikingly tall/deep QRS voltages.'},
      {prompt:'Which specific leads, and is there a criterion you can name?',
        check:function(i){var l=i.toLowerCase();return/(v1|v2).*(v5|v6)|sokolow|35/.test(l)?'y':/v5|v6|v1|v2/.test(l)?'p':'n'},
        y:'S in V1 + R in V5/V6 > 35 mm - Sokolow-Lyon.',p:'Name the leads: deep S where, tall R where?',
        n:'Sokolow-Lyon: S(V1) + R(V5 or V6) > 35 mm.',give:'Deep S in V1-V2 plus tall R in V5-V6 (Sokolow-Lyon).'},
      {prompt:'Diagnosis.',
        check:function(i){return/lvh|left ventric|left.*hypertrophy/i.test(i.toLowerCase())?'y':/hypertrophy/.test(i.toLowerCase())?'p':'n'},
        y:'Left ventricular hypertrophy - fits the hypertension history.\n\nGood.',p:'Which chamber is hypertrophied?',n:'Big LEFT-sided voltages = ___ ventricular hypertrophy.',give:'Left ventricular hypertrophy.'},
    ],
  },
  {
    title:'Case 20',difficulty:'medium',
    dx:/rvh|right ventric.*hyper|right.*hypertrophy/i,dxLabel:'Right ventricular hypertrophy',
    clinical:'48F • Progressive dyspnea • Known pulmonary hypertension • HR 84',
    params:mkP({
      'V1':{r:[1.05,.20,.010],s:[-.15,.225,.010],t:[-.14,.38,.035]},
      'V2':{r:[.70,.20,.010],s:[-.35,.225,.010]},
      'V6':{r:[.35,.20,.010],s:[-.70,.225,.013]},
      'I':{r:[.20,.20,.010],s:[-.65,.24,.015]},'aVF':{r:[.95,.20,.012]},
    }),
    explain:[
      {leads:['V1'],seg:'qrs',color:'#c62828',note:'Dominant R wave in V1 (R > S) - the right ventricle now generates rightward/anterior forces it normally does not.'},
      {leads:['I'],seg:'qrs',color:'#1565c0',note:'Right axis deviation (negative lead I) with a deep S in V6 supports RVH. Fits the pulmonary hypertension.'},
    ],
    summary:'**Case Complete: Right Ventricular Hypertrophy**\n\n• Dominant R in V1 (R > S), deep S in V6\n• Right axis deviation\n• Often a right "strain" pattern (TWI V1-V3)\n• Causes: pulmonary HTN, chronic lung disease, congenital\n\nPearl: ** A tall R in V1 is abnormal - think RVH, posterior MI, RBBB, or WPW.',
    steps:[
      {prompt:'48-year-old with pulmonary hypertension. Look at V1 - what is unusual about the QRS?',
        check:function(i){var l=i.toLowerCase();return/tall r|dominant r|big r|r.?>.?s|r wave/.test(l)&&/v1/.test(l)?'y':/v1|tall|dominant/.test(l)?'p':'n'},
        y:'Dominant R in V1 - abnormal for that lead.',n:'V1 normally has a small R and deep S. Here the R is dominant.',give:'A tall, dominant R wave in V1 (R > S).'},
      {prompt:'Check the axis with I and aVF.',
        check:function(i){return/right axis|rad/.test(i.toLowerCase())?'y':/axis/.test(i.toLowerCase())?'p':'n'},
        y:'Right axis deviation - I negative, aVF positive.',n:'Lead I net negative + aVF positive = which axis?',give:'Right axis deviation.'},
      {prompt:'Diagnosis.',
        check:function(i){return/rvh|right ventric|right.*hypertrophy/i.test(i.toLowerCase())?'y':/hypertrophy/.test(i.toLowerCase())?'p':'n'},
        y:'Right ventricular hypertrophy - consistent with her pulmonary hypertension.\n\nWell read.',p:'Which chamber?',n:'Tall R in V1 + RAD + pulmonary HTN = ___ ventricular hypertrophy.',give:'Right ventricular hypertrophy.'},
    ],
  },
  {
    title:'Case 21',difficulty:'medium',
    dx:/long qt|prolonged qt|qtc|qt prolong/i,dxLabel:'Prolonged QT',
    clinical:'34F • Syncope • On citalopram + ondansetron • K 3.2 • HR 68',
    params:mkP({},{t:[.26,.60,.075]}),
    explain:[
      {leads:['V3','V4'],seg:'t',color:'#6a1b9a',note:'The T wave sits far from the QRS - the QT (and rate-corrected QTc) is prolonged. Here from QT-prolonging drugs plus a low potassium.'},
    ],
    summary:'**Case Complete: Prolonged QT**\n\n• QT/QTc prolonged (normal QTc < 0.44 s men, < 0.46 s women)\n• Drug causes (SSRIs, antiemetics, antipsychotics, antiarrhythmics, antibiotics) + low K/Mg/Ca\n• Danger: torsades de pointes\n\nPearl: ** Stack QT-prolonging drugs on a low potassium and you build a torsades substrate. Fix the electrolytes and stop the offenders.',
    steps:[
      {prompt:'34-year-old, syncope, on citalopram and ondansetron, K 3.2. Look at the T waves - near the QRS, or far away?',
        check:function(i){return/far|late|long|prolong|stretch|wide/.test(i.toLowerCase())?'y':'n'},
        y:'Far from the QRS - repolarization is stretched out.',n:'Measure QRS-onset to T-end. Does it look long?',give:'The T wave is displaced late - a long QT.'},
      {prompt:'What is the feared consequence, and what caused it here?',
        check:function(i){var l=i.toLowerCase();return/torsade/.test(l)&&/(drug|citalopram|ondansetron|k|potassium|electrolyte)/.test(l)?'y':/torsade|drug|potassium|electrolyte/.test(l)?'p':'n'},
        y:'Torsades - driven by the QT-prolonging drugs plus hypokalemia.',p:'The arrhythmia is torsades - now name the cause(s) here.',
        n:'QT-prolonging drugs (citalopram, ondansetron) + low K = torsades risk.',give:'Torsades de pointes, from QT-prolonging drugs plus hypokalemia.'},
      {prompt:'Diagnosis / finding.',
        check:function(i){return/long qt|prolonged qt|qtc/i.test(i.toLowerCase())?'y':'n'},
        y:'Prolonged QT. Stop the offending drugs, replace K and Mg, monitor.\n\nGood catch.',n:'Name the interval abnormality.',give:'Prolonged QT (QTc).'},
    ],
  },
  {
    title:'Case 22',difficulty:'medium',
    dx:/pericarditis/i,dxLabel:'Pericarditis',
    clinical:'28M • Sharp pleuritic chest pain, better leaning forward • Recent viral URTI • HR 92',
    params:mkP({
      'I':{stE:.11},'II':{stE:.13},'aVF':{stE:.09},
      'V2':{stE:.13},'V3':{stE:.16},'V4':{stE:.15},'V5':{stE:.13},'V6':{stE:.10},
      'aVR':{stD:-.10},
    }),
    explain:[
      {leads:['I','II','V3','V4','V5','V6'],seg:'st',color:'#e65100',note:'ST elevation that is DIFFUSE - across multiple territories at once (limb + precordial) rather than one artery\'s leads.'},
      {leads:['aVR'],seg:'st',color:'#1565c0',note:'No reciprocal depression (except the usual aVR). Diffuse concave elevation with PR depression and no reciprocal change points to pericarditis, not a STEMI.'},
    ],
    summary:'**Case Complete: Pericarditis**\n\n• Diffuse, concave ST elevation across many territories\n• NO reciprocal ST depression (aside from aVR)\n• PR depression is characteristic\n• Pleuritic, positional pain; often post-viral\n\nPearl: ** STEMI is territorial *with* reciprocal change; pericarditis is diffuse *without* it.',
    steps:[
      {prompt:'28-year-old, sharp pleuritic pain better leaning forward, recent viral illness. Survey the ST segments - which leads are elevated?',
        check:function(i){var l=i.toLowerCase();return/diffuse|widespread|many|multiple|most|everywhere|global/.test(l)?'y':/elevat/.test(l)?'p':'n'},
        y:'Diffuse - many territories at once, not one artery.',p:'How many territories are elevated - one, or many?',
        n:'Look everywhere - is the elevation confined to one territory or spread across several?',give:'Diffuse ST elevation across limb and precordial leads.'},
      {prompt:'Now the key discriminator: is there reciprocal ST depression?',
        check:function(i){var l=i.toLowerCase();return/no reciproc|none|absent|no depress/.test(l)?'y':/reciproc|depress/.test(l)?'p':'n'},
        y:'No reciprocal depression - that separates it from STEMI.',p:'Is there depression mirroring the elevation (as in STEMI)?',
        n:'STEMI has reciprocal depression; this does not. Check for it.',give:'No reciprocal depression (aside from aVR).'},
      {prompt:'Diagnosis.',
        check:function(i){return/pericarditis/i.test(i.toLowerCase())?'y':'n'},
        y:'Pericarditis - diffuse concave elevation, PR depression, no reciprocal change, and a textbook history.\n\nNailed it.',n:'Diffuse STE + PR depression + no reciprocal change + pleuritic positional pain = ?',give:'Acute pericarditis.'},
    ],
  },
  {
    title:'Case 23',difficulty:'medium',
    dx:/anterolateral|(anterior.{0,15}lateral)|(lateral.{0,15}anterior)/i,dxLabel:'Anterolateral STEMI',
    clinical:'66M • Crushing chest pain × 30 min • Diaphoretic • BP 130/80 • Smoker, diabetic',
    params:mkP({
      'V3':{stE:.30,t:[.55,.36,.05]},'V4':{stE:.32,t:[.55,.36,.05]},'V5':{stE:.26},'V6':{stE:.20},
      'I':{stE:.16},'aVL':{stE:.18},
      'II':{stD:-.08},'III':{stD:-.11},'aVF':{stD:-.08},
    }),
    explain:[
      {leads:['V3','V4','V5','V6'],seg:'st',color:'#e65100',note:'ST elevation across the anterior AND lateral precordial leads (V3-V6).'},
      {leads:['I','aVL'],seg:'st',color:'#e65100',note:'Elevation in the high-lateral leads I and aVL too - an anterolateral STEMI, typically a proximal LAD (± diagonal).'},
      {leads:['III','aVF'],seg:'st',color:'#1565c0',note:'Reciprocal inferior depression confirms it.'},
    ],
    summary:'**Case Complete: Anterolateral STEMI**\n\n• ST elevation V3-V6 plus I and aVL\n• Reciprocal inferior depression (III, aVF)\n• Culprit: proximal LAD (± diagonal) - large territory\n• Action: cath lab NOW\n\nPearl: ** When anterior elevation extends into I/aVL and V5-V6, call it anterolateral - it is a big infarct.',
    steps:[
      {prompt:'66-year-old, crushing chest pain, diaphoretic. ST survey - which leads are elevated?',
        check:function(i){var l=i.toLowerCase();return/elevat/.test(l)&&/(v3|v4|v5|v6|i\b|avl|anterolateral|anterior|lateral)/.test(l)?'y':/elevat/.test(l)?'p':'n'},
        y:'Elevation across the anterior and lateral leads.',p:'Which leads specifically show elevation?',
        n:'Check V3-V6 and the high-lateral leads I and aVL.',give:'ST elevation in V3-V6 and I, aVL.'},
      {prompt:'Name the territory (it spans two).',
        check:function(i){var l=i.toLowerCase();return/anterolateral|(anterior.*lateral)|(lateral.*anterior)/.test(l)?'y':/anterior|lateral/.test(l)?'p':'n'},
        y:'Anterolateral - anterior (V3-V4) plus lateral (V5-V6, I, aVL).',p:'It covers anterior AND lateral - combine them into one word.',
        n:'V3-V4 anterior + V5-V6/I/aVL lateral = ___lateral.',give:'Anterolateral territory.'},
      {prompt:'Diagnosis, likely artery, and disposition.',
        check:function(i){var l=i.toLowerCase();return(/anterolateral|anterior.*lateral/.test(l))&&/(lad|cath|pci)/.test(l)?'y':/anterolateral|stemi|lad|cath/.test(l)?'p':'n'},
        y:'Anterolateral STEMI, proximal LAD, cath lab now. Large territory at risk.\n\nExcellent.',p:'Diagnosis + artery + where they go.',
        n:'Anterolateral STEMI, usually proximal LAD - activate the cath lab.',give:'Anterolateral STEMI - proximal LAD - cath lab immediately.'},
    ],
  },
];

// ================================================================
// EXPLAIN OVERLAYS - keyed by dxLabel. Each entry highlights the
// diagnostic segment(s) that drive the read/prognosis, so the "Explain"
// button can point right at them. seg matches a SEGS id (p/pr/qrs/st/t).
// ================================================================
var C = { elev: '#e65100', depr: '#1565c0', wave: '#6a1b9a', qrs: '#c62828', p: '#2e7d32' };
var EXPLAIN_BY_LABEL = {
  'Inferior STEMI': [
    { leads: ['II', 'III', 'aVF'], seg: 'st', color: C.elev, note: 'ST elevation in the inferior leads (II, III, aVF) - the infarct territory. Usually an RCA occlusion.' },
    { leads: ['I', 'aVL'], seg: 'st', color: C.depr, note: 'Reciprocal ST depression in I and aVL confirms a true STEMI and localizes the culprit.' },
  ],
  'AFib with RVR': [
    { leads: ['II'], seg: 'p', color: C.p, note: 'No organized P waves - a fibrillatory baseline. Combined with irregularly irregular R-R, this is atrial fibrillation.' },
  ],
  'RBBB': [
    { leads: ['V1'], seg: 'qrs', color: C.qrs, note: 'rSR\' ("bunny ears") in V1 with a wide QRS - the hallmark of RBBB (MaRRoW: M in V1 = Right).' },
    { leads: ['V6', 'I'], seg: 'qrs', color: C.qrs, note: 'Wide terminal S wave in the lateral leads (I, V6) - late rightward forces.' },
  ],
  'Anterior STEMI': [
    { leads: ['V1', 'V2', 'V3', 'V4'], seg: 'st', color: C.elev, note: 'ST elevation across the anterior precordial leads (V1-V4), maximal V2-V3 - LAD territory, "the widow-maker."' },
    { leads: ['II', 'III', 'aVF'], seg: 'st', color: C.depr, note: 'Reciprocal inferior ST depression.' },
  ],
  'Inferior STEMI + RV involvement': [
    { leads: ['II', 'III', 'aVF'], seg: 'st', color: C.elev, note: 'Inferior ST elevation (III > II) - proximal RCA.' },
    { leads: ['V1'], seg: 'st', color: C.elev, note: 'ST elevation in V1 points to right ventricular involvement - avoid nitrates, the RV is preload-dependent.' },
    { leads: ['I', 'aVL'], seg: 'st', color: C.depr, note: 'Reciprocal depression in I and aVL.' },
  ],
  'Lateral STEMI': [
    { leads: ['I', 'aVL', 'V5', 'V6'], seg: 'st', color: C.elev, note: 'ST elevation in the lateral leads (I, aVL, V5, V6) - circumflex territory.' },
    { leads: ['II', 'III', 'aVF'], seg: 'st', color: C.depr, note: 'Reciprocal inferior depression.' },
  ],
  'Posterior STEMI': [
    { leads: ['V1', 'V2', 'V3'], seg: 'st', color: C.depr, note: 'Marked ST depression with tall R waves in V1-V3 - a mirror image of posterior ST elevation. Confirm with posterior leads V7-V9.' },
  ],
  'Ventricular tachycardia': [
    { leads: ['II', 'V1'], seg: 'qrs', color: C.qrs, note: 'Wide, regular, monomorphic QRS at a fast rate. In a patient with prior MI this is VT until proven otherwise; look for AV dissociation.' },
  ],
  'Complete (third-degree) heart block': [
    { leads: ['II'], seg: 'p', color: C.p, note: 'P waves march out at their own rate, independent of the QRS - complete AV dissociation. The narrow escape is junctional.' },
    { leads: ['II'], seg: 'qrs', color: C.qrs, note: 'The ventricular escape is slow (~40) and unrelated to the P waves.' },
  ],
  'LBBB': [
    { leads: ['V1'], seg: 'qrs', color: C.qrs, note: 'Deep, wide QS in V1 with a wide QRS - LBBB (WiLLiaM: W in V1 = Left).' },
    { leads: ['V6', 'I'], seg: 'qrs', color: C.qrs, note: 'Broad, notched, monophasic R in the lateral leads (I, V6), no septal Q.' },
  ],
  'Bifascicular block (RBBB + LAFB)': [
    { leads: ['V1'], seg: 'qrs', color: C.qrs, note: 'rSR\' in V1 = RBBB.' },
    { leads: ['aVF'], seg: 'qrs', color: C.depr, note: 'Left axis deviation (negative aVF) = left anterior fascicular block. RBBB + LAFB = bifascicular block - with syncope, think pacemaker.' },
  ],
  'Hyperkalemia': [
    { leads: ['V2', 'V3', 'V4'], seg: 't', color: C.wave, note: 'Tall, narrow, peaked ("tented") T waves - the earliest and most classic sign of hyperkalemia.' },
    { leads: ['II'], seg: 'qrs', color: C.qrs, note: 'As K rises the QRS widens and P waves flatten - a warning of impending arrest.' },
  ],
  'Hypokalemia': [
    { leads: ['V2', 'V3', 'V4'], seg: 't', color: C.wave, note: 'Flattened T waves with a prominent U wave following - the giveaway of hypokalemia (replace Mg too).' },
  ],
  'Ventricular-paced rhythm': [
    { leads: ['V1', 'V2'], seg: 'p', color: C.p, note: 'A sharp pacing spike immediately before each QRS.' },
    { leads: ['V1', 'V6'], seg: 'qrs', color: C.qrs, note: 'Wide, LBBB-like QRS from RV-apical pacing. Standard ischemia criteria do not apply.' },
  ],
  'AFib with RVR (post-op)': [
    { leads: ['II'], seg: 'p', color: C.p, note: 'No organized P waves and an irregularly irregular rhythm - atrial fibrillation. New post-op AF: hunt the trigger (pain, volume, electrolytes, hypoxia).' },
  ],
};

// ================================================================
// ATLAS RESPONSE BANK
// ================================================================
var ATLAS_BANK=[
  {k:['p wave','p-wave','atrial'],r:"The **P wave** represents atrial depolarization.\n\n\u2022 Upright in Lead II, inverted in aVR\n\u2022 Duration < 0.12s, Amplitude < 2.5mm (Lead II)\n\u2022 Absent \u2192 AFib\n\u2022 Peaked \u2192 RAE\n\u2022 Wide/notched \u2192 LAE"},
  {k:['qrs','ventricular depol','bundle branch'],r:"The **QRS complex** = ventricular depolarization.\n\n\u2022 Normal: 0.06\u20130.10s\n\u2022 Wide (>0.12s) \u2192 BBB or ventricular origin\n\u2022 RBBB: rsR' in V1, wide S in I/V6\n\u2022 LBBB: broad R in I/V5/V6, deep S in V1"},
  {k:['st segment','st elev','st depr','stemi','ischemia'],r:"The **ST segment** = early ventricular repolarization.\n\n\u2022 **Elevation** \u22651mm in 2+ contiguous leads \u2192 STEMI\n\u2022 **Depression** \u2192 ischemia, reciprocal changes, digitalis\n\u2022 Reciprocal changes help confirm STEMI vs pericarditis\n\u2022 Always correlate with clinical presentation!"},
  {k:['t wave','repolar','t-wave'],r:"The **T wave** = ventricular repolarization.\n\n\u2022 Normally upright in I, II, V3-V6\n\u2022 Hyperacute (tall, peaked) \u2192 early MI or hyperkalemia\n\u2022 Inversions \u2192 ischemia, strain, or normal variant\n\u2022 Wellens: deep symmetric inversions V2-V3 = critical LAD stenosis"},
  {k:['pr interval','pr-interval','av node','first degree'],r:"**PR interval** = P onset to QRS onset.\n\n\u2022 Normal: 0.12\u20130.20s (3\u20135 small boxes)\n\u2022 Prolonged \u2192 1st degree AV block\n\u2022 Short (<0.12s) \u2192 WPW or junctional\n\u2022 Variable \u2192 2nd/3rd degree block"},
  {k:['rate','heart rate','calculate','bpm'],r:"**Heart rate calculation:**\n\n1. **300 method** (regular): 300 \u00f7 large boxes between R-R\n2. **1500 method** (precise): 1500 \u00f7 small boxes\n3. **6-second method** (irregular): R waves in 30 large boxes \u00d7 10\n\n\ud83d\udccf Try the caliper tool to measure R-R intervals!"},
  {k:['axis','deviation','lad','rad'],r:"**Quick axis:**\n\n\u2022 I \u2b06 + aVF \u2b06 \u2192 **Normal** (0\u00b0 to +90\u00b0)\n\u2022 I \u2b06 + aVF \u2b07 \u2192 **LAD**\n\u2022 I \u2b07 + aVF \u2b06 \u2192 **RAD**\n\u2022 Both \u2b07 \u2192 **Extreme**\n\nLAD causes: LAFB, inferior MI\nRAD causes: RVH, PE, lateral MI"},
  {k:['qt','qtc','long qt'],r:"**QT interval** = total ventricular electrical activity.\n\n\u2022 Correct for HR \u2192 QTc (Bazett: QT \u00f7 \u221aRR)\n\u2022 Normal QTc: <0.44s (men), <0.46s (women)\n\u2022 Prolonged \u2192 Torsades risk\n\u2022 Causes: drugs, \u2193K, \u2193Mg, \u2193Ca, congenital"},
  {k:['afib','atrial fib','a-fib','fibrillation'],r:"**Atrial Fibrillation:**\n\n\u2022 Irregularly irregular rhythm\n\u2022 No organized P waves \u2192 fibrillatory baseline\n\u2022 Usually narrow QRS (unless aberrant conduction)\n\u2022 Most common sustained arrhythmia\n\u2022 RVR = rate >100; controlled = rate <100\n\u2022 Management: rate vs rhythm control + anticoagulation"},
  {k:['rbbb','right bundle','marrow'],r:"**RBBB** (Right Bundle Branch Block):\n\n\u2022 QRS >120ms\n\u2022 rsR' in V1 (rabbit ears)\n\u2022 Wide S in I, V5, V6\n\u2022 Mnemonic: **MaRRoW** - M in V1 = Right\n\u2022 Can be normal finding\n\u2022 Unlike LBBB, not always pathologic"},
  {k:['reciproc','mirror'],r:"**Reciprocal changes** = ST depression in leads opposite to ST elevation.\n\n\u2022 Increase specificity for STEMI\n\u2022 Help localize culprit vessel\n\u2022 Distinguish STEMI from pericarditis\n\u2022 Pericarditis: diffuse elevation, NO reciprocal changes\n\u2022 STEMI: territorial elevation WITH reciprocal depression"},
];

// ================================================================
// WAVEFORM GENERATION
// ================================================================
var G=function(t,a,c,w){return a*Math.exp(-((t-c)*(t-c))/(2*w*w));};
var Tri=function(t,a,c,h){var d=Math.abs(t-c);return d>=h?0:a*(1-d/h);};
var _s=42;
var sr=function(){_s=((_s*16807)%2147483647);return(_s-1)/2147483646;};

function genWave(params,lead,dur){
  var p=params[lead];
  if(!p)return[];
  _s=lead.charCodeAt(0)*1000+(lead.charCodeAt(1)||0)*100+7;
  var pts=[],dt=1/250,isIrr=p.irregular;
  var beats=null;
  if(isIrr){
    var saved=_s;_s=12345;
    beats=[0];var bt=0;
    while(bt<dur+2){bt+=0.32+sr()*0.55;beats.push(bt);}
    _s=saved;
  }
  for(var t=0;t<dur;t+=dt){
    var ct;
    if(isIrr&&beats){
      var bi=0;
      for(var b=0;b<beats.length-1;b++){if(t>=beats[b]&&t<beats[b+1]){bi=b;break;}}
      var bD=beats[bi+1]-beats[bi];
      ct=((t-beats[bi])/bD)*CYC;
    }else{ct=t%(p.cyc||CYC);}
    // dropEvery: suppress the QRS+T on every Nth beat (P marches on) - Mobitz II
    var cyi=Math.floor(t/(p.cyc||CYC));
    var dropped=p.dropEvery&&((cyi+1)%p.dropEvery===0);
    var v=0;
    if(!p.noP){var ctp=p.pCyc?(t%p.pCyc):ct;v+=G(ctp,p.p[0],p.p[1],p.p[2]);}
    if(!dropped){
      v+=Tri(ct,p.q[0],p.q[1],p.q[2]);
      v+=Tri(ct,p.r[0],p.r[1],p.r[2]);
      v+=Tri(ct,p.s[0],p.s[1],p.s[2]);
      if(p.rPrime)v+=Tri(ct,p.rPrime[0],p.rPrime[1],p.rPrime[2]);
      if(p.stE){var a1=0.24,b1=0.33;if(ct>=a1&&ct<=b1)v+=p.stE*Math.sin(Math.PI*(ct-a1)/(b1-a1));}
      if(p.stD){var a2=0.24,b2=0.33;if(ct>=a2&&ct<=b2)v+=p.stD*Math.sin(Math.PI*(ct-a2)/(b2-a2));}
      v+=G(ct,p.t[0],p.t[1],p.t[2]);
    }
    // flutter: continuous sawtooth F waves (~300/min) on the baseline
    if(p.flutter){var ff=p.flutter===true?4.8:p.flutter;var ph=(t*ff)%1;v+=p.flAmp!=null?p.flAmp*(0.5-ph):0.16*(0.5-ph);}
    if(p.fib){v+=0.03*Math.sin(t*2*Math.PI*6.7)+0.02*Math.sin(t*2*Math.PI*8.3)+0.015*Math.sin(t*2*Math.PI*11.1);}
    v+=(sr()-0.5)*(p.noise||0.007);
    pts.push([t,v]);
  }
  return pts;
}

function toPath(pts,ox,oy,sx,sy){
  if(!pts.length)return'';
  var d='M'+(ox+pts[0][0]*sx).toFixed(1)+','+(oy-pts[0][1]*sy).toFixed(1);
  for(var i=1;i<pts.length;i++)d+=' L'+(ox+pts[i][0]*sx).toFixed(1)+','+(oy-pts[i][1]*sy).toFixed(1);
  return d;
}

function renderMd(text){
  return text.split('\n').map(function(line,li){
    return React.createElement(React.Fragment,{key:li},
      li>0&&React.createElement('br'),
      line.split(/(\*\*.*?\*\*)/).map(function(part,pi){
        if(part.startsWith('**')&&part.endsWith('**'))
          return React.createElement('strong',{key:pi},part.slice(2,-2));
        return part;
      })
    );
  });
}

// ================================================================
// STYLES
// ================================================================
var ST={
  wrap:{
    fontFamily:'var(--sans)',
    maxWidth:1500,margin:'0 auto',borderRadius:6,overflow:'visible',
    border:'1px solid var(--line)',background:'var(--surface)',position:'relative',
  },
  header:{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'14px 24px',
    background:'var(--surface-2)',color:'var(--ink)',borderBottom:'1px solid var(--line)',flexWrap:'wrap',gap:12},
  hLeft:{display:'flex',alignItems:'center',gap:12},
  hIcon:{width:34,height:34,borderRadius:8,background:'var(--green-soft)',color:'var(--green)',display:'flex',alignItems:'center',justifyContent:'center'},
  hTitle:{fontFamily:'var(--serif)',fontSize:19,fontWeight:500,letterSpacing:'-0.01em',color:'var(--ink)'},
  hSub:{fontSize:11.5,color:'var(--ink-soft)',marginTop:1},
  hRight:{textAlign:'right'},
  badge:{display:'inline-block',fontSize:10,background:'var(--green-soft)',color:'var(--green-deep)',padding:'3px 10px',borderRadius:20,fontWeight:700,letterSpacing:'0.5px',marginBottom:3},
  hInfo:{fontSize:12,color:'var(--ink-soft)'},

  modeToggle:{display:'flex',background:'var(--paper-2)',borderRadius:8,padding:3,gap:2,border:'1px solid var(--line)'},
  modeBtn:{padding:'8px 18px',border:'none',borderRadius:6,background:'transparent',color:'var(--ink-soft)',cursor:'pointer',fontSize:13,fontWeight:600,transition:'all 0.2s'},
  modeBtnActive:{background:'var(--green)',color:'#fff'},
  modeBtnActiveR:{background:'var(--green)',color:'#fff'},

  toolbar:{display:'flex',alignItems:'center',gap:8,padding:'10px 20px',
    background:'var(--surface)',borderBottom:'1px solid var(--line)',flexWrap:'wrap'},
  tGroup:{display:'flex',alignItems:'center',gap:4},
  tLabel:{fontSize:12,fontWeight:600,color:'var(--ink-soft)',marginRight:2},
  tVal:{fontSize:12,fontWeight:700,color:'var(--ink)',minWidth:38,textAlign:'center',fontFamily:'monospace'},
  tBtn:{padding:'6px 11px',border:'1px solid var(--line)',borderRadius:6,background:'var(--surface)',cursor:'pointer',fontSize:13,color:'var(--ink)',fontWeight:500,lineHeight:1},
  tWide:{padding:'6px 14px'},
  tActive:{background:'var(--green)',color:'#fff',borderColor:'var(--green)'},
  tDiv:{width:1,height:26,background:'var(--line)',margin:'0 4px'},
  measBox:{display:'flex',gap:12,padding:'5px 12px',background:'var(--green-soft)',borderRadius:8,border:'1px solid var(--green-mid)'},
  measItem:{fontSize:12,color:'var(--green-deep)',whiteSpace:'nowrap'},

  mainArea:{display:'flex',flexWrap:'wrap',minHeight:620,overflow:'hidden',borderBottom:'1px solid var(--line)'},

  tooltip:{position:'fixed',background:'var(--surface)',borderRadius:10,padding:'0 14px 12px',border:'1px solid var(--line)',
    boxShadow:'0 8px 28px rgba(60,50,30,0.14)',zIndex:1000,pointerEvents:'none',maxWidth:280,overflow:'hidden'},
  ttBar:{height:3,margin:'0 -14px 10px'},
  ttTitle:{fontWeight:700,fontSize:15,marginBottom:4},
  ttDesc:{fontSize:12.5,color:'var(--ink-soft)',lineHeight:1.5},
  ttLead:{fontSize:11,color:'var(--ink-faint)',marginTop:6,fontFamily:'monospace'},

  statusBar:{padding:'8px 16px',background:'var(--surface-2)',borderTop:'1px solid var(--line)',fontSize:12,minHeight:18},

  teachBottom:{display:'flex',gap:16,padding:'16px 20px',background:'var(--surface-2)',borderTop:'1px solid var(--line)'},
  teachIcon:{flexShrink:0,color:'var(--green)'},
  teachTitle:{fontFamily:'var(--serif)',fontSize:16,fontWeight:500,color:'var(--ink)',marginBottom:4},
  teachDesc:{fontSize:13,color:'var(--ink-soft)',lineHeight:1.6},
  teachHint:{fontSize:12,color:'var(--ink-faint)',marginTop:8},

  reader:{flex:'1 1 360px',maxWidth:'100%',borderLeft:'1px solid var(--line)',display:'flex',flexDirection:'column',background:'var(--surface-2)',minHeight:520,maxHeight:640,overflow:'hidden'},
  rHead:{padding:'14px 18px',background:'var(--green)',color:'#fff',display:'flex',justifyContent:'space-between',alignItems:'center',flexShrink:0},
  rHeadTitle:{fontFamily:'var(--serif)',fontSize:17,fontWeight:500},
  rHeadSub:{fontSize:11,opacity:0.9,marginTop:1},
  rProgress:{fontSize:11,background:'rgba(255,255,255,0.22)',padding:'4px 10px',borderRadius:12,fontWeight:600},

  caseTabs:{display:'flex',flexWrap:'wrap',gap:4,padding:'10px 14px',background:'var(--paper-2)',borderBottom:'1px solid var(--line)',flexShrink:0,maxHeight:120,overflowY:'auto'},
  caseTab:{flex:'1 0 22%',padding:'7px 0',border:'1px solid var(--line)',borderRadius:6,background:'var(--surface)',cursor:'pointer',fontSize:11,fontWeight:600,color:'var(--ink-soft)',textAlign:'center',whiteSpace:'nowrap'},
  caseTabActive:{background:'var(--green)',color:'#fff',borderColor:'var(--green)'},

  clinical:{padding:'12px 16px',background:'var(--green-soft)',borderBottom:'1px solid var(--green-mid)',margin:0,flexShrink:0},
  clinLabel:{fontSize:10,fontWeight:700,color:'var(--green-deep)',textTransform:'uppercase',letterSpacing:'0.5px',marginBottom:4},
  clinText:{fontSize:12.5,color:'var(--green-deep)',lineHeight:1.5,fontWeight:500},

  rMsgs:{flex:1,overflowY:'auto',padding:'14px',display:'flex',flexDirection:'column',gap:10,minHeight:0},
  rMsg:{borderRadius:10,padding:'10px 14px',maxWidth:'95%',lineHeight:1.5,fontSize:13},
  rMsgR:{background:'var(--surface)',alignSelf:'flex-start',border:'1px solid var(--line)',borderBottomLeftRadius:4},
  rMsgU:{background:'var(--green-soft)',alignSelf:'flex-end',borderBottomRightRadius:4},
  rMsgLabel:{fontSize:9,fontWeight:700,color:'var(--green)',textTransform:'uppercase',letterSpacing:'0.5px',marginBottom:4},
  rMsgText:{color:'var(--ink)',lineHeight:1.6},

  rInputWrap:{borderTop:'1px solid var(--line)',background:'var(--surface)',padding:'12px 14px',flexShrink:0},
  rInputRow:{display:'flex',gap:8},
  rInput:{flex:1,padding:'10px 14px',border:'1px solid var(--line)',borderRadius:8,fontSize:13,outline:'none',background:'var(--surface)',color:'var(--ink)'},
  rSend:{padding:'10px 18px',background:'var(--green)',color:'#fff',border:'none',borderRadius:8,fontWeight:700,cursor:'pointer',fontSize:16},

  atlasWrap:{position:'fixed',bottom:28,left:28,zIndex:9999},
  heartBtn:{
    width:54,height:54,borderRadius:'50%',border:'1px solid var(--green-deep)',cursor:'pointer',
    background:'var(--green)',color:'#fff',
    boxShadow:'0 4px 18px rgba(67,82,57,0.32)',
    display:'flex',alignItems:'center',justifyContent:'center',
    transition:'all 0.2s',
  },
  heartBtnActive:{
    background:'var(--green-deep)',transform:'scale(1.05)',
  },

  atlasBubble:{
    position:'absolute',bottom:66,left:-10,width:260,
    background:'var(--surface)',borderRadius:12,padding:'16px 18px',border:'1px solid var(--line)',
    boxShadow:'0 8px 28px rgba(60,50,30,0.16)',animation:'fadeSlideIn 0.4s ease-out',
  },
  bubbleX:{position:'absolute',top:8,right:10,background:'none',border:'none',cursor:'pointer',fontSize:16,color:'var(--ink-faint)'},
  bubbleTitle:{fontSize:14.5,color:'var(--ink)',marginBottom:4,fontWeight:600},
  bubbleText:{fontSize:13,color:'var(--ink-soft)',lineHeight:1.5},
  bubbleArrow:{
    position:'absolute',bottom:-8,left:26,width:0,height:0,
    borderLeft:'8px solid transparent',borderRight:'8px solid transparent',borderTop:'8px solid var(--surface)',
  },

  atlasPopup:{
    position:'fixed',bottom:94,left:28,width:380,height:480,
    background:'var(--surface)',borderRadius:14,overflow:'hidden',border:'1px solid var(--line)',
    boxShadow:'0 12px 40px rgba(60,50,30,0.2)',
    display:'flex',flexDirection:'column',zIndex:9998,animation:'fadeSlideIn 0.3s ease-out',
  },
  apHead:{padding:'14px 18px',background:'var(--green)',color:'#fff',display:'flex',justifyContent:'space-between',alignItems:'center'},
  apTitle:{fontFamily:'var(--serif)',fontSize:15,fontWeight:500},
  apSub:{fontSize:11,opacity:0.9,marginTop:1},
  apX:{background:'rgba(255,255,255,0.22)',border:'none',color:'#fff',width:28,height:28,borderRadius:'50%',cursor:'pointer',fontSize:14,display:'flex',alignItems:'center',justifyContent:'center'},
  apMsgs:{flex:1,overflowY:'auto',padding:'14px',display:'flex',flexDirection:'column',gap:10,background:'var(--surface-2)'},
  apMsg:{borderRadius:10,padding:'10px 14px',maxWidth:'92%',lineHeight:1.5,fontSize:12.5},
  apMsgU:{background:'var(--green-soft)',alignSelf:'flex-end',borderBottomRightRadius:4},
  apMsgAI:{background:'var(--surface)',alignSelf:'flex-start',border:'1px solid var(--line)',borderBottomLeftRadius:4},
  apMsgLabel:{fontSize:9,fontWeight:700,textTransform:'uppercase',letterSpacing:'0.5px',marginBottom:4},
  apMsgText:{color:'var(--ink)',lineHeight:1.6},
  apInputWrap:{display:'flex',gap:8,padding:'12px 14px',borderTop:'1px solid var(--line)',background:'var(--surface)'},
  apInput:{flex:1,padding:'10px 14px',border:'1px solid var(--line)',borderRadius:8,fontSize:13,outline:'none',background:'var(--surface)',color:'var(--ink)'},
  apSend:{padding:'10px 16px',background:'var(--green)',color:'#fff',border:'none',borderRadius:8,fontWeight:600,cursor:'pointer',fontSize:13},
};

// ================================================================
// MAIN COMPONENT
// ================================================================
function EKGViewer(props) {
  var onHome=(props&&props.onHome)||null;
  var _s1=useState('teaching');var mode=_s1[0],setMode=_s1[1];
  var _s2=useState(1);var zoom=_s2[0],setZoom=_s2[1];
  var _s3=useState('pointer');var tool=_s3[0],setTool=_s3[1];
  var _s4=useState(false);var showAnn=_s4[0],setShowAnn=_s4[1];
  var _s5=useState(false);var showComp=_s5[0],setShowComp=_s5[1];
  var _s6=useState([]);var calPts=_s6[0],setCalPts=_s6[1];
  var _s7=useState(null);var hover=_s7[0],setHover=_s7[1];

  var _s8=useState(0);var cIdx=_s8[0],setCIdx=_s8[1];
  var _s9=useState([]);var rMsgs=_s9[0],setRMsgs=_s9[1];
  var _s10=useState(0);var rStep=_s10[0],setRStep=_s10[1];
  var _s11=useState('');var rInput=_s11[0],setRInput=_s11[1];
  var _s12=useState(0);var wrongCt=_s12[0],setWrongCt=_s12[1];

  var _s13=useState(false);var atlasOpen=_s13[0],setAtlasOpen=_s13[1];
  var _s14=useState(true);var atlasTip=_s14[0],setAtlasTip=_s14[1];
  var _sex=useState(false);var explainOn=_sex[0],setExplainOn=_sex[1];
  var _s15=useState([{role:'ai',text:"Hi! I'm **ATLAS**, your EKG learning assistant.\n\nAsk me about any concept - P waves, QRS, ST segments, axis, rate, intervals, rhythms, anything.\n\nI'm always here. Just click me anytime!"}]);
  var aMsgs=_s15[0],setAMsgs=_s15[1];
  var _s16=useState('');var aInput=_s16[0],setAInput=_s16[1];

  // Exam mode state
  var _x1=useState([]);var examOrder=_x1[0],setExamOrder=_x1[1];
  var _x2=useState(0);var examIdx=_x2[0],setExamIdx=_x2[1];
  var _x3=useState(90);var examSecs=_x3[0],setExamSecs=_x3[1];
  var _x4=useState('');var examInput=_x4[0],setExamInput=_x4[1];
  var _x5=useState(null);var examFeedback=_x5[0],setExamFeedback=_x5[1];
  var _x6=useState([]);var examAnswers=_x6[0],setExamAnswers=_x6[1];
  var _x7=useState(false);var examDone=_x7[0],setExamDone=_x7[1];
  var _x8=useState(function(){try{return JSON.parse(localStorage.getItem('clinai_ekg_missed'))||[];}catch(e){return[];}});
  var missed=_x8[0],setMissed=_x8[1];
  // Test configuration (chosen on the config screen before the drill starts)
  var _xc=useState(false);var examStarted=_xc[0],setExamStarted=_xc[1];
  var _xd=useState('mixed');var examDiff=_xd[0],setExamDiff=_xd[1];
  var _xl=useState(5);var examLen=_xl[0],setExamLen=_xl[1];
  var _xt=useState(90);var examSecsPer=_xt[0],setExamSecsPer=_xt[1];

  var svgRef=useRef(null);
  var rEndRef=useRef(null);
  var aEndRef=useRef(null);
  var pendingExplainRef=useRef(null); // case idx to auto-open Explain on after a jump

  useEffect(function(){
    if(atlasTip){var t=setTimeout(function(){setAtlasTip(false);},8000);return function(){clearTimeout(t);};}
  },[atlasTip]);

  useEffect(function(){
    if(mode==='practice'){
      var c=CASES[cIdx];
      setRMsgs([{role:'r',text:c.steps[0].prompt}]);
      setRStep(0);setWrongCt(0);setRInput('');
    }
  },[mode,cIdx]);

  // The case whose explain overlay is active (Cases mode only).
  var explainCase=mode==='practice'?CASES[cIdx]:null;
  var explainData=(explainCase&&(explainCase.explain||EXPLAIN_BY_LABEL[explainCase.dxLabel]))||null;
  // Which lead+seg pairs to highlight right now.
  var explainHi={};
  if(explainOn&&explainData){explainData.forEach(function(e){e.leads.forEach(function(ld){explainHi[ld+'-'+e.seg]={color:e.color};});});}
  var segById={};SEGS.forEach(function(s){segById[s.id]=s;});

  var saveMissed=function(arr){try{localStorage.setItem('clinai_ekg_missed',JSON.stringify(arr));}catch(e){}};

  // Build a filtered, shuffled pool per the chosen difficulty and length,
  // then start the drill. secsPer = per-question time (0 = untimed).
  var startExam=useCallback(function(diff,len,secsPer){
    var pool=CASES.map(function(_,i){return i;});
    if(diff&&diff!=='mixed')pool=pool.filter(function(i){return CASES[i].difficulty===diff;});
    for(var i=pool.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var tmp=pool[i];pool[i]=pool[j];pool[j]=tmp;}
    var n=(len==='all')?pool.length:Math.min(len,pool.length);
    setExamOrder(pool.slice(0,n));
    setExamIdx(0);setExamSecs(secsPer||0);setExamInput('');setExamFeedback(null);setExamAnswers([]);setExamDone(false);
    setExamStarted(true);
  },[]);

  var examAdvance=function(prevIdx){
    setExamFeedback(null);setExamInput('');
    if(prevIdx+1>=examOrder.length){setExamDone(true);}
    else{setExamIdx(prevIdx+1);setExamSecs(examSecsPer||0);}
  };

  var submitExam=function(inputText){
    if(examFeedback||examDone||!examOrder.length)return;
    var caseIdx=examOrder[examIdx];
    var c=CASES[caseIdx];
    var timedOut=inputText==null;
    var ok=!timedOut&&!!(inputText.trim())&&c.dx.test(inputText);
    setExamAnswers(function(prev){return prev.concat([{caseIdx:caseIdx,ok:ok,timedOut:timedOut,given:inputText||''}]);});
    setExamFeedback({ok:ok,timedOut:timedOut,label:c.dxLabel});
    if(!ok){
      setMissed(function(prev){
        if(prev.indexOf(caseIdx)!==-1)return prev;
        var next=prev.concat([caseIdx]);saveMissed(next);return next;
      });
    }
    var atIdx=examIdx;
    setTimeout(function(){examAdvance(atIdx);},1600);
  };

  // Exam countdown (skipped entirely when untimed, examSecsPer === 0)
  useEffect(function(){
    if(mode!=='exam'||!examStarted||examDone||examFeedback||!examOrder.length||!examSecsPer)return;
    var t=setInterval(function(){setExamSecs(function(sec){return sec-1;});},1000);
    return function(){clearInterval(t);};
  },[mode,examStarted,examDone,examFeedback,examIdx,examOrder.length,examSecsPer]);

  useEffect(function(){
    if(mode==='exam'&&examStarted&&examSecsPer&&examSecs<=0&&!examFeedback&&!examDone&&examOrder.length){submitExam(null);}
  },[examSecs]);

  // Persist exam results for the cross-module progress dashboard
  useEffect(function(){
    if(examDone&&examAnswers.length){
      try{
        var raw=localStorage.getItem('clinai_ekg_exam_history');
        var h=raw?JSON.parse(raw):[];
        h.push({score:examAnswers.filter(function(a){return a.ok;}).length,total:examAnswers.length,ts:new Date().toISOString()});
        localStorage.setItem('clinai_ekg_exam_history',JSON.stringify(h.slice(-20)));
      }catch(e){}
    }
  },[examDone]);

  // Completing a case in practice clears its missed-in-exam flag
  useEffect(function(){
    if(mode==='practice'&&rStep>=CASES[cIdx].steps.length){
      setMissed(function(prev){
        if(prev.indexOf(cIdx)===-1)return prev;
        var next=prev.filter(function(i){return i!==cIdx;});saveMissed(next);return next;
      });
    }
  },[mode,rStep,cIdx]);

  var curParams=mode==='teaching'?TEACH:(mode==='exam'?(examOrder.length?CASES[examOrder[examIdx]].params:TEACH):CASES[cIdx].params);

  var wf=useMemo(function(){
    var main={};
    LEADS.forEach(function(l){main[l]=genWave(curParams,l,CDUR);});
    main.rhythm=genWave(curParams,'II',10);
    var norm=null;
    if(mode==='teaching'){
      norm={};
      LEADS.forEach(function(l){norm[l]=genWave(NRM,l,CDUR);});
      norm.rhythm=genWave(NRM,'II',10);
    }
    return{main:main,norm:norm};
  },[mode,cIdx,examOrder,examIdx]);

  var calM=useMemo(function(){
    if(calPts.length!==2)return null;
    var dx=Math.abs(calPts[1].x-calPts[0].x);
    var dy=Math.abs(calPts[1].y-calPts[0].y);
    var ms=Math.round(dx/PX_S*1000);
    var mv=(dy/PX_MV).toFixed(2);
    var hr=ms>200?Math.round(60000/ms):0;
    return{ms:ms,mv:mv,hr:hr};
  },[calPts]);

  var getSVG=useCallback(function(e){
    var r=svgRef.current?svgRef.current.getBoundingClientRect():null;
    if(!r)return{x:0,y:0};
    return{x:(e.clientX-r.left)/r.width*VBW,y:(e.clientY-r.top)/r.height*VBH};
  },[]);

  var cellPos=function(ri,ci){return{x:ML+ci*CW,y:MT+ri*CH,cy:MT+ri*CH+CH/2};};
  var rhythmY=MT+ROWS*CH+10;
  var numCyc=Math.floor(CDUR/CYC);

  useEffect(function(){
    if(mode==='practice'&&pendingExplainRef.current===cIdx){setExplainOn(true);pendingExplainRef.current=null;}
    else{setExplainOn(false);}
  },[cIdx,mode]);

  var switchMode=useCallback(function(m){
    setMode(m);setCalPts([]);setTool('pointer');setHover(null);
    if(m==='practice'){setShowAnn(false);setShowComp(false);}
    // Entering Test shows the config screen; the drill starts on "Begin test".
    if(m==='exam'){setShowAnn(false);setShowComp(false);setExamStarted(false);setExamDone(false);setExamOrder([]);}
  },[]);

  var onSVGClick=useCallback(function(e){
    if(tool!=='caliper')return;
    var pt=getSVG(e);
    setCalPts(function(prev){return prev.length>=2?[pt]:prev.concat([pt]);});
  },[tool,getSVG]);

  var sendAtlas=useCallback(function(){
    var t=aInput.trim();if(!t)return;
    var um={role:'user',text:t};
    var lower=t.toLowerCase();
    var resp="Great question! Try asking about specific waves (P wave, QRS, T wave), intervals (PR, QT), segments (ST segment), or concepts (rate, axis, rhythm, AFib, RBBB). I know a lot!";
    for(var i=0;i<ATLAS_BANK.length;i++){
      var item=ATLAS_BANK[i];var found=false;
      for(var j=0;j<item.k.length;j++){if(lower.indexOf(item.k[j])!==-1){found=true;break;}}
      if(found){resp=item.r;break;}
    }
    setAMsgs(function(prev){return prev.concat([um,{role:'ai',text:resp}]);});
    setAInput('');
    setTimeout(function(){if(aEndRef.current)aEndRef.current.scrollIntoView({behavior:'smooth'});},100);
  },[aInput]);

  var sendReader=useCallback(function(){
    var t=rInput.trim();if(!t)return;
    var c=CASES[cIdx];
    var step=c.steps[rStep];
    var newMsgs=rMsgs.concat([{role:'u',text:t}]);

    if(!step){
      newMsgs.push({role:'r',text:"We've covered this case. Select another case above, or ask ATLAS if you have concept questions!"});
      setRMsgs(newMsgs);setRInput('');return;
    }

    var result=step.check(t);
    var shouldGive=wrongCt>=1&&result!=='y';

    if(result==='y'||shouldGive){
      var fb=shouldGive?(step.give||step.y):step.y;
      newMsgs.push({role:'r',text:fb});
      var nextIdx=rStep+1;
      if(nextIdx<c.steps.length){
        newMsgs.push({role:'r',text:c.steps[nextIdx].prompt});
      }else{
        newMsgs.push({role:'r',text:c.summary});
      }
      setRStep(nextIdx);setWrongCt(0);
    }else{
      var fb2=result==='p'?(step.p||step.n):step.n;
      newMsgs.push({role:'r',text:fb2});
      setWrongCt(function(w){return w+1;});
    }

    setRMsgs(newMsgs);setRInput('');
    setTimeout(function(){if(rEndRef.current)rEndRef.current.scrollIntoView({behavior:'smooth'});},100);
  },[rInput,cIdx,rStep,rMsgs,wrongCt]);

  // ─── SVG EKG Renderer ───
  var renderEKG=function(){
    return(
      <svg ref={svgRef} viewBox={'0 0 '+VBW+' '+VBH}
        style={{width:(100*zoom)+'%',minWidth:'100%',display:'block',background:'#fff8f6'}}
        onClick={onSVGClick}>
        <defs>
          <pattern id="sg" width={SM} height={SM} patternUnits="userSpaceOnUse">
            <path d={'M'+SM+' 0L0 0 0 '+SM} fill="none" stroke="#f0c8c8" strokeWidth="0.25"/>
          </pattern>
          <pattern id="lg" width={LG} height={LG} patternUnits="userSpaceOnUse">
            <rect width={LG} height={LG} fill="url(#sg)"/>
            <path d={'M'+LG+' 0L0 0 0 '+LG} fill="none" stroke="#d4a0a0" strokeWidth="0.5"/>
          </pattern>
          <clipPath id="ec"><rect x={ML} y={MT} width={COLS*CW} height={(ROWS+1)*CH+14}/></clipPath>
        </defs>

        <rect x={ML} y={MT} width={COLS*CW} height={(ROWS+1)*CH+14} fill="url(#lg)" clipPath="url(#ec)" rx="2"/>

        <g transform={'translate('+(ML-32)+','+(MT+CH/2)+')'}>
          <path d={'M0,0 L0,'+(-PX_MV)+' L14,'+(-PX_MV)+' L14,0'} fill="none" stroke="#444" strokeWidth="0.9"/>
          <text x="-3" y={-PX_MV-4} fontSize="6" fill="#888" fontFamily="sans-serif">1 mV</text>
        </g>

        {GRID_L.map(function(row,ri){return row.map(function(lead,ci){
          var pos=cellPos(ri,ci);var x=pos.x,y=pos.y,cy=pos.cy;
          var mainPts=wf.main[lead];
          return(
            <g key={lead}>
              <line x1={x} y1={y} x2={x} y2={y+CH} stroke="#c8a8a8" strokeWidth="0.4"/>
              {ri===0&&<line x1={x} y1={y} x2={x+CW} y2={y} stroke="#c8a8a8" strokeWidth="0.4"/>}
              <line x1={x} y1={cy} x2={x+CW} y2={cy} stroke="#e8d0d0" strokeWidth="0.3" strokeDasharray="2,4"/>
              <rect x={x+2} y={y+2} width={28} height={12} rx={2} fill="rgba(255,255,255,0.85)"/>
              <text x={x+5} y={y+11} fontSize="9" fontWeight="700" fill="#333" fontFamily="'Courier New',monospace">{lead}</text>

              {showComp&&wf.norm&&<path d={toPath(wf.norm[lead],x,cy,PX_S,PX_MV)} fill="none" stroke="rgba(33,150,243,0.4)" strokeWidth="1.6" strokeDasharray="4,2"/>}
              <path d={toPath(mainPts,x,cy,PX_S,PX_MV)} fill="none" stroke="#111" strokeWidth="1.2"/>

              {mode==='teaching'&&Array.from({length:numCyc},function(_,c2){
                return SEGS.map(function(seg){
                  var sx2=x+(c2*CYC+seg.s)*PX_S;var sw2=(seg.e-seg.s)*PX_S;
                  var isH=hover&&hover.lead===lead&&hover.c===c2&&hover.id===seg.id;
                  return(<rect key={'h-'+lead+'-'+c2+'-'+seg.id}
                    x={sx2} y={y+15} width={sw2} height={CH-15}
                    fill={isH?seg.color+'18':'transparent'}
                    stroke={isH?seg.color:'none'} strokeWidth={isH?0.6:0}
                    strokeDasharray={isH?'2,1':'none'}
                    style={{cursor:'pointer'}}
                    onMouseEnter={function(e){setHover({id:seg.id,lead:lead,c:c2,seg:seg,cx:e.clientX,cy:e.clientY});}}
                    onMouseMove={function(e){if(hover)setHover(function(h){return Object.assign({},h,{cx:e.clientX,cy:e.clientY});});}}
                    onMouseLeave={function(){setHover(null);}}/>);
                });
              })}

              {showAnn&&mode==='teaching'&&Array.from({length:numCyc},function(_,c2){
                return SEGS.map(function(seg){
                  var mx=x+(c2*CYC+(seg.s+seg.e)/2)*PX_S;
                  return(<g key={'a-'+lead+'-'+c2+'-'+seg.id}>
                    <rect x={mx-14} y={y+CH-12} width={28} height={9} rx={2} fill={seg.color} opacity="0.15"/>
                    <text x={mx} y={y+CH-4.5} fontSize="5" fill={seg.color} textAnchor="middle" fontFamily="sans-serif" fontWeight="700" opacity="0.85">
                      {seg.id==='pr'?'PR':seg.id==='st'?'ST':seg.id.toUpperCase()}
                    </text>
                  </g>);
                });
              })}

              {/* EXPLAIN overlay: highlight the diagnostic segment in this lead */}
              {(function(){
                var seg=null;var col=null;
                SEGS.forEach(function(sg){if(explainHi[lead+'-'+sg.id]){seg=sg;col=explainHi[lead+'-'+sg.id].color;}});
                if(!seg)return null;
                return(
                  <g key={'ex-'+lead} style={{pointerEvents:'none'}}>
                    <rect x={x+1} y={y+1} width={CW-2} height={CH-2} fill={col+'0e'} stroke={col} strokeWidth="1.2" rx="3"/>
                    {Array.from({length:numCyc},function(_,c2){
                      var sx=x+(c2*CYC+seg.s)*PX_S,sw=(seg.e-seg.s)*PX_S;
                      return <rect key={'exs'+c2} x={sx} y={y+14} width={sw} height={CH-18} fill={col+'2e'} stroke={col} strokeWidth="1" strokeDasharray="2,1.5" rx="2"/>;
                    })}
                    <rect x={x+CW-30} y={y+2} width={28} height={11} rx={2} fill={col}/>
                    <text x={x+CW-16} y={y+10.5} fontSize="7" fill="#fff" textAnchor="middle" fontWeight="700" fontFamily="sans-serif">{seg.id==='pr'?'PR':seg.id==='st'?'ST':seg.id.toUpperCase()}</text>
                  </g>
                );
              })()}
            </g>
          );
        });})}

        <line x1={ML} y1={rhythmY-2} x2={ML+COLS*CW} y2={rhythmY-2} stroke="#b89898" strokeWidth="0.6"/>

        <g>
          <line x1={ML} y1={rhythmY+CH/2} x2={ML+COLS*CW} y2={rhythmY+CH/2} stroke="#e8d0d0" strokeWidth="0.3" strokeDasharray="2,4"/>
          <rect x={ML+2} y={rhythmY+2} width={55} height={12} rx={2} fill="rgba(255,255,255,0.85)"/>
          <text x={ML+5} y={rhythmY+11} fontSize="9" fontWeight="700" fill="#333" fontFamily="'Courier New',monospace">II rhythm</text>
          {showComp&&wf.norm&&<path d={toPath(wf.norm.rhythm,ML,rhythmY+CH/2,PX_S,PX_MV)} fill="none" stroke="rgba(33,150,243,0.4)" strokeWidth="1.6" strokeDasharray="4,2"/>}
          <path d={toPath(wf.main.rhythm,ML,rhythmY+CH/2,PX_S,PX_MV)} fill="none" stroke="#111" strokeWidth="1.2"/>
          {Array.from({length:11},function(_,i){return(
            <g key={'tm'+i}>
              <line x1={ML+i*PX_S} y1={rhythmY+CH} x2={ML+i*PX_S} y2={rhythmY+CH+4} stroke="#999" strokeWidth="0.4"/>
              <text x={ML+i*PX_S} y={rhythmY+CH+10} fontSize="5.5" fill="#aaa" textAnchor="middle" fontFamily="sans-serif">{i}s</text>
            </g>
          );})}
          <text x={ML+COLS*CW-5} y={rhythmY+CH-4} fontSize="6.5" fill="#bbb" fontFamily="sans-serif" textAnchor="end">25 mm/s | 10 mm/mV</text>
        </g>

        {calPts.map(function(pt,i){return(
          <g key={'cp'+i}>
            <line x1={pt.x} y1={MT} x2={pt.x} y2={VBH-15} stroke="#0066cc" strokeWidth="0.8" strokeDasharray="3,2" opacity="0.6"/>
            <circle cx={pt.x} cy={pt.y} r="3" fill="#0066cc" stroke="#fff" strokeWidth="0.6"/>
          </g>
        );})}
        {calPts.length===2&&calM&&(
          <g>
            <line x1={calPts[0].x} y1={calPts[0].y} x2={calPts[1].x} y2={calPts[1].y} stroke="#0066cc" strokeWidth="1.5" opacity="0.7"/>
            <rect x={(calPts[0].x+calPts[1].x)/2-28} y={(calPts[0].y+calPts[1].y)/2-11} width="56" height="16" rx="4" fill="#0066cc" opacity="0.9"/>
            <text x={(calPts[0].x+calPts[1].x)/2} y={(calPts[0].y+calPts[1].y)/2+2} fontSize="9" fill="#fff" textAnchor="middle" fontFamily="sans-serif" fontWeight="700">{calM.ms} ms</text>
          </g>
        )}
      </svg>
    );
  };

  // ================================================================
  // RENDER
  // ================================================================
  return(
    <div style={ST.wrap}>

      {/* HEADER */}
      <div style={ST.header}>
        <div style={ST.hLeft}>
          {onHome&&(
            <button onClick={onHome} title="Back to home"
              style={{background:'rgba(255,255,255,0.1)',border:'none',color:'#fff',borderRadius:8,padding:'8px 12px',cursor:'pointer',fontSize:13,fontWeight:600,marginRight:4}}>
              &#8592; Home
            </button>
          )}
          <div style={ST.hIcon}><svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.6' strokeLinecap='round' strokeLinejoin='round'><path d='M2 12h4l2-6 4 12 2.5-7 1.5 3H22'/></svg></div>
          <div>
            <div style={ST.hTitle}>Practice ECGs</div>
            <div style={ST.hSub}>Intro reference, guided cases, and timed test</div>
          </div>
        </div>
        <div style={ST.modeToggle}>
          <button onClick={function(){switchMode('teaching');}}
            style={Object.assign({},ST.modeBtn,mode==='teaching'?ST.modeBtnActive:{})}>
            Intro ECG
          </button>
          <button onClick={function(){switchMode('practice');}}
            style={Object.assign({},ST.modeBtn,mode==='practice'?ST.modeBtnActiveR:{})}>
            Cases
          </button>
          <button onClick={function(){switchMode('exam');}}
            style={Object.assign({},ST.modeBtn,mode==='exam'?ST.modeBtnActive:{})}>
            Test
          </button>
        </div>
        <div style={ST.hRight}>
          <div style={Object.assign({},ST.badge,mode==='exam'?{background:'var(--green-soft)',color:'var(--green-deep)'}:{})}>{mode==='teaching'?'INTRO ECG':mode==='practice'?'CASES':'TEST MODE'}</div>
          <div style={ST.hInfo}>
            {mode==='teaching'?'Anterior STEMI \u2022 62yo Male \u2022 75 bpm':mode==='exam'?'Timed diagnosis drill':CASES[cIdx].title+' \u2022 '+CASES[cIdx].clinical.split('\u2022')[0].trim()}
          </div>
        </div>
      </div>

      {/* TOOLBAR */}
      <div style={ST.toolbar}>
        <div style={ST.tGroup}>
          <span style={ST.tLabel}></span>
          <button onClick={function(){setZoom(function(z){return Math.max(0.5,z-0.25);});}} style={ST.tBtn}>&minus;</button>
          <span style={ST.tVal}>{Math.round(zoom*100)}%</span>
          <button onClick={function(){setZoom(function(z){return Math.min(3,z+0.25);});}} style={ST.tBtn}>+</button>
          {zoom!==1&&<button onClick={function(){setZoom(1);}} style={Object.assign({},ST.tBtn,{fontSize:11,color:'#666'})}>Reset</button>}
        </div>
        <div style={ST.tDiv}/>
        <button onClick={function(){setTool(function(t2){return t2==='caliper'?'pointer':'caliper';});setCalPts([]);}}
          style={Object.assign({},ST.tBtn,ST.tWide,tool==='caliper'?ST.tActive:{})}>
          Calipers
        </button>
        {mode==='teaching'&&(
          <React.Fragment>
            <button onClick={function(){setShowAnn(function(a){return!a;});}}
              style={Object.assign({},ST.tBtn,ST.tWide,showAnn?ST.tActive:{})}>
              Annotations
            </button>
            <button onClick={function(){setShowComp(function(c2){return!c2;});}}
              style={Object.assign({},ST.tBtn,ST.tWide,showComp?ST.tActive:{})}>
              Normal Overlay
            </button>
          </React.Fragment>
        )}
        {mode==='practice'&&explainData&&(
          <button onClick={function(){setExplainOn(function(e){return!e;});}}
            style={Object.assign({},ST.tBtn,ST.tWide,explainOn?ST.tActive:{})}>
            {explainOn?'Hide explanation':'Explain'}
          </button>
        )}
        {calM&&(
          <React.Fragment>
            <div style={ST.tDiv}/>
            <div style={ST.measBox}>
              <span style={ST.measItem}><b>{calM.ms}ms</b></span>
              <span style={ST.measItem}><b>{calM.mv}mV</b></span>
              {calM.hr>20&&calM.hr<300&&<span style={ST.measItem}><b>~{calM.hr}bpm</b></span>}
            </div>
          </React.Fragment>
        )}
      </div>

      {/* MAIN CONTENT */}
      <div style={ST.mainArea}>
        <div style={{flex:mode==='practice'?'1 1 60%':'1 1 100%',minWidth:0,overflow:'hidden',position:'relative',display:'flex',flexDirection:'column'}}>
          <div style={{flex:'999 1 520px',minWidth:0,overflow:zoom>1?'auto':'hidden',cursor:tool==='caliper'?'crosshair':'default'}}>
            {renderEKG()}
          </div>

          {explainOn&&explainData&&(
            <div style={{padding:'12px 18px',background:'var(--green-soft)',borderTop:'2px solid var(--green)',flexShrink:0,maxHeight:'34vh',overflowY:'auto'}}>
              <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
                <span style={{fontSize:11,fontWeight:700,color:'var(--green-deep)',textTransform:'uppercase',letterSpacing:'0.5px'}}>Why this is {explainCase.dxLabel}</span>
              </div>
              <div style={{display:'flex',flexDirection:'column',gap:8}}>
                {explainData.map(function(e,i){return(
                  <div key={i} style={{display:'flex',gap:10,alignItems:'flex-start'}}>
                    <span style={{flexShrink:0,fontSize:10,fontWeight:700,color:'#fff',background:e.color,borderRadius:5,padding:'3px 8px',minWidth:52,textAlign:'center'}}>{e.leads.join(', ')}</span>
                    <span style={{fontSize:13,color:'#333',lineHeight:1.5}}>{e.note}</span>
                  </div>
                );})}
              </div>
            </div>
          )}

          {hover&&mode==='teaching'&&(
            <div style={Object.assign({},ST.tooltip,{left:hover.cx+18,top:hover.cy-80})}>
              <div style={Object.assign({},ST.ttBar,{background:hover.seg.color})}/>
              <div style={Object.assign({},ST.ttTitle,{color:hover.seg.color})}>{hover.seg.label}</div>
              <div style={ST.ttDesc}>{hover.seg.desc}</div>
              <div style={ST.ttLead}>Lead {hover.lead}</div>
            </div>
          )}

          <div style={ST.statusBar}>
            {tool==='caliper'&&<span style={{color:'#0066cc'}}>Click two points to measure</span>}
            {tool!=='caliper'&&!hover&&mode==='teaching'&&<span style={{color:'#999'}}>Hover over waveforms to identify components &bull; Use toolbar for tools</span>}
            {tool!=='caliper'&&mode==='practice'&&!hover&&<span style={{color:'#999'}}>Use calipers to measure intervals &bull; Discuss findings with READER &rarr;</span>}
            {hover&&<span style={{color:hover.seg.color}}><strong>{hover.seg.label}</strong> - {hover.seg.desc}</span>}
            {showComp&&<span style={{color:'#1976d2',marginLeft:16}}>Blue dashed = normal</span>}
          </div>

          {mode==='teaching'&&(
            <div style={ST.teachBottom}>
              <div style={ST.teachIcon}><svg width='26' height='26' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.5' strokeLinecap='round' strokeLinejoin='round'><path d='M2 12h4l2-6 4 12 2.5-7 1.5 3H22'/></svg></div>
              <div>
                <div style={ST.teachTitle}>Teaching EKG: Anterior STEMI</div>
                <div style={ST.teachDesc}>Explore this EKG using the tools above. Toggle <b>Annotations</b> to see labeled wave components. Use <b>Normal Overlay</b> to compare against a healthy EKG. Try the <b>Calipers</b> to measure intervals.</div>
                <div style={ST.teachHint}>Tip: Hover over any part of the waveform to learn what it represents.</div>
              </div>
            </div>
          )}
        </div>

        {/* READER SIDEBAR */}
        {mode==='practice'&&(
          <div style={ST.reader}>
            <div style={ST.rHead}>
              <div>
                <div style={ST.rHeadTitle}>READER</div>
                <div style={ST.rHeadSub}>EKG Interpretation Tutor</div>
              </div>
              <div style={ST.rProgress}>
                {rStep<CASES[cIdx].steps.length
                  ?'Step '+(rStep+1)+'/'+CASES[cIdx].steps.length
                  :'\u2705 Complete'}
              </div>
            </div>

            <div style={ST.caseTabs}>
              {CASES.map(function(c2,i){return(
                <button key={i} onClick={function(){setCIdx(i);}}
                  title={missed.indexOf(i)!==-1?'Missed in exam - review':''}
                  style={Object.assign({},ST.caseTab,i===cIdx?ST.caseTabActive:{})}>
                  {c2.title}{missed.indexOf(i)!==-1&&<span style={{display:'inline-block',width:6,height:6,borderRadius:'50%',background:'#b8894b',marginLeft:4,verticalAlign:'middle'}}/>}
                </button>
              );})}
            </div>

            <div style={ST.clinical}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                <div style={ST.clinLabel}>Clinical Context</div>
                {CASES[cIdx].difficulty&&(
                  <span style={{fontSize:9,fontWeight:700,textTransform:'uppercase',letterSpacing:'0.5px',padding:'2px 8px',borderRadius:10,
                    background:CASES[cIdx].difficulty==='easy'?'#e8f5e9':CASES[cIdx].difficulty==='medium'?'#fff8e1':'#ffebee',
                    color:CASES[cIdx].difficulty==='easy'?'#2e7d32':CASES[cIdx].difficulty==='medium'?'#b8894b':'#b5482e'}}>
                    {CASES[cIdx].difficulty}
                  </span>
                )}
              </div>
              <div style={ST.clinText}>{CASES[cIdx].clinical}</div>
            </div>

            <div style={ST.rMsgs}>
              {rMsgs.map(function(m,i){return(
                <div key={i} style={Object.assign({},ST.rMsg,m.role==='u'?ST.rMsgU:ST.rMsgR)}>
                  {m.role!=='u'&&<div style={ST.rMsgLabel}>READER</div>}
                  {m.role==='u'&&<div style={Object.assign({},ST.rMsgLabel,{color:'#1565c0'})}>You</div>}
                  <div style={ST.rMsgText}>{renderMd(m.text)}</div>
                </div>
              );})}
              <div ref={rEndRef}/>
            </div>

            <div style={ST.rInputWrap}>
              <div style={ST.rInputRow}>
                <input value={rInput} onChange={function(e){setRInput(e.target.value);}}
                  onKeyDown={function(e){if(e.key==='Enter')sendReader();}}
                  placeholder="Type your answer..."
                  style={ST.rInput}/>
                <button onClick={sendReader} style={ST.rSend}>&rarr;</button>
              </div>
            </div>
          </div>
        )}

        {/* EXAM SIDEBAR */}
        {mode==='exam'&&(
          <div style={ST.reader}>
            <div style={ST.rHead}>
              <div>
                <div style={ST.rHeadTitle}>TEST</div>
                <div style={ST.rHeadSub}>Diagnosis drill</div>
              </div>
              <div style={ST.rProgress}>{!examStarted?'Setup':examDone?'Complete':'Q '+(examIdx+1)+'/'+examOrder.length}</div>
            </div>

            {/* CONFIG SCREEN */}
            {!examStarted&&(function(){
              var counts={easy:0,medium:0,hard:0};CASES.forEach(function(c){counts[c.difficulty]=(counts[c.difficulty]||0)+1;});
              var pool=examDiff==='mixed'?CASES.length:(counts[examDiff]||0);
              var lenOptions=[3,5,10,'all'];
              var diffOptions=[['mixed','Mixed',CASES.length],['easy','Easy',counts.easy],['medium','Medium',counts.medium],['hard','Hard',counts.hard]];
              var timeOptions=[[60,'60s'],[90,'90s'],[120,'120s'],[0,'Untimed']];
              var Btn=function(active,label,sub,onClick,key){return(
                <button key={key} onClick={onClick} style={{padding:'9px 10px',borderRadius:9,border:'1.5px solid '+(active?'var(--green)':'var(--line)'),background:active?'var(--green-soft)':'var(--surface)',color:active?'var(--green-deep)':'var(--ink-soft)',cursor:'pointer',fontSize:12.5,fontWeight:active?700:500,textAlign:'center',flex:'1 1 auto',minWidth:64}}>
                  {label}{sub!=null&&<span style={{display:'block',fontSize:10,fontWeight:500,color:'#999',marginTop:1}}>{sub}</span>}
                </button>);};
              return(
                <div style={{flex:1,overflowY:'auto',padding:16,display:'flex',flexDirection:'column',gap:16,minHeight:0}}>
                  <p style={{fontSize:13,color:'#57606a',lineHeight:1.55,margin:0}}>Build your own drill. Read each 12-lead and type the diagnosis. Missed cases get flagged for review in the Cases tab.</p>
                  <div>
                    <div style={{fontSize:11,fontWeight:700,color:'#8b949e',textTransform:'uppercase',letterSpacing:'0.5px',marginBottom:7}}>Difficulty</div>
                    <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                      {diffOptions.map(function(o){return Btn(examDiff===o[0],o[1],o[2]+' case'+(o[2]===1?'':'s'),function(){setExamDiff(o[0]);if(examLen!=='all'&&examLen>((o[0]==='mixed')?CASES.length:(counts[o[0]]||0)))setExamLen('all');},o[0]);})}
                    </div>
                  </div>
                  <div>
                    <div style={{fontSize:11,fontWeight:700,color:'#8b949e',textTransform:'uppercase',letterSpacing:'0.5px',marginBottom:7}}>Number of questions <span style={{color:'#bbb',fontWeight:500}}>({pool} available)</span></div>
                    <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                      {lenOptions.map(function(o){var disabled=(o!=='all'&&o>pool);return(
                        <button key={o} disabled={disabled} onClick={function(){setExamLen(o);}} style={{padding:'9px 10px',borderRadius:9,border:'1.5px solid '+(examLen===o?'var(--green)':'var(--line)'),background:examLen===o?'var(--green-soft)':'var(--surface)',color:disabled?'var(--ink-faint)':(examLen===o?'var(--green-deep)':'var(--ink-soft)'),cursor:disabled?'default':'pointer',fontSize:12.5,fontWeight:examLen===o?700:500,flex:'1 1 auto',minWidth:52}}>{o==='all'?'All '+pool:o}</button>);})}
                    </div>
                  </div>
                  <div>
                    <div style={{fontSize:11,fontWeight:700,color:'#8b949e',textTransform:'uppercase',letterSpacing:'0.5px',marginBottom:7}}>Time per question</div>
                    <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                      {timeOptions.map(function(o){return Btn(examSecsPer===o[0],o[1],null,function(){setExamSecsPer(o[0]);},o[0]);})}
                    </div>
                  </div>
                  <button onClick={function(){startExam(examDiff,examLen,examSecsPer);}}
                    style={{marginTop:4,padding:'13px 0',border:'none',borderRadius:8,background:'var(--green)',color:'#fff',fontWeight:700,cursor:'pointer',fontSize:14}}>
                    Begin test &rarr;
                  </button>
                </div>
              );
            })()}

            {examStarted&&!examDone&&examOrder.length>0&&(
              <div style={{flex:1,display:'flex',flexDirection:'column',minHeight:0}}>
                {examSecsPer>0&&(
                  <div style={{padding:'10px 16px',background:'#fff',borderBottom:'1px solid #eee',display:'flex',justifyContent:'space-between',alignItems:'center',flexShrink:0}}>
                    <span style={{fontSize:12,color:'#666',fontWeight:600}}>Time remaining</span>
                    <span style={{fontFamily:'monospace',fontSize:18,fontWeight:700,color:examSecs<=15?'#c62828':'#24292f'}}>
                      {Math.floor(Math.max(examSecs,0)/60)}:{String(Math.max(examSecs,0)%60).padStart(2,'0')}
                    </span>
                  </div>
                )}
                <div style={ST.clinical}>
                  <div style={ST.clinLabel}>Clinical Context</div>
                  <div style={ST.clinText}>{CASES[examOrder[examIdx]].clinical}</div>
                </div>
                <div style={{flex:1,padding:16,display:'flex',flexDirection:'column',gap:12,overflowY:'auto',minHeight:0}}>
                  <p style={{fontSize:13,color:'#57606a',lineHeight:1.6,margin:0}}>
                    Read the 12-lead and type the single most likely diagnosis. Calipers allowed. {examSecsPer>0?examSecsPer+' seconds per case':'Untimed'} - missed cases are flagged for review in the Cases tab.
                  </p>
                  {examFeedback&&(
                    <div style={{padding:'12px 14px',borderRadius:10,background:examFeedback.ok?'#e8f5e9':'#ffebee',border:'1px solid '+(examFeedback.ok?'#a5d6a7':'#ef9a9a')}}>
                      <div style={{fontWeight:700,fontSize:13,color:examFeedback.ok?'#2e7d32':'#c62828'}}>
                        {examFeedback.ok?'\u2713 Correct':examFeedback.timedOut?'\u23f1 Time\u2019s up':'\u2717 Not quite'}
                      </div>
                      <div style={{fontSize:12.5,color:'#555',marginTop:4}}>Answer: <b>{examFeedback.label}</b></div>
                    </div>
                  )}
                </div>
                <div style={ST.rInputWrap}>
                  <div style={ST.rInputRow}>
                    <input value={examInput} disabled={!!examFeedback}
                      onChange={function(e){setExamInput(e.target.value);}}
                      onKeyDown={function(e){if(e.key==='Enter')submitExam(examInput);}}
                      placeholder="Your diagnosis..."
                      style={ST.rInput}/>
                    <button onClick={function(){submitExam(examInput);}} disabled={!!examFeedback}
                      style={ST.rSend}>&rarr;</button>
                  </div>
                </div>
              </div>
            )}

            {examDone&&(
              <div style={{flex:1,overflowY:'auto',padding:16,display:'flex',flexDirection:'column',gap:12}}>
                <div style={{textAlign:'center',padding:'10px 0 2px'}}>
                  <div style={{fontSize:40,fontWeight:800,color:'#24292f',lineHeight:1}}>
                    {examAnswers.filter(function(a){return a.ok;}).length}<span style={{fontSize:20,color:'#8b949e',fontWeight:600}}>/{examAnswers.length}</span>
                  </div>
                  <div style={{fontSize:12,color:'#57606a',marginTop:4}}>Test complete &bull; {examDiff==='mixed'?'mixed':examDiff} difficulty</div>
                </div>
                {examAnswers.map(function(a,i){return(
                  <div key={i} style={{display:'flex',alignItems:'center',gap:10,padding:'9px 12px',borderRadius:9,background:'#fff',border:'1px solid #e5e7eb'}}>
                    <span style={{fontSize:15,color:a.ok?'#2e7d32':'#c62828',flexShrink:0}}>{a.ok?'\u2713':a.timedOut?'\u23f1':'\u2717'}</span>
                    <div style={{minWidth:0,flex:1}}>
                      <div style={{fontSize:12.5,fontWeight:600,color:'#24292f'}}>{CASES[a.caseIdx].dxLabel}</div>
                      <div style={{fontSize:11,color:'#8b949e'}}>{CASES[a.caseIdx].title}{a.ok?'':' \u2022 flagged for review'}</div>
                    </div>
                    <button onClick={function(){pendingExplainRef.current=a.caseIdx;setCIdx(a.caseIdx);switchMode('practice');}}
                      title="Review this ECG with the diagnostic segments highlighted"
                      style={{flexShrink:0,fontSize:11,fontWeight:700,color:'var(--green-deep)',background:'var(--green-soft)',border:'1px solid var(--green-mid)',borderRadius:7,padding:'5px 9px',cursor:'pointer'}}>
                      Explain
                    </button>
                  </div>
                );})}
                <button onClick={function(){setExamStarted(false);setExamDone(false);}}
                  style={{padding:'11px 0',border:'none',borderRadius:8,background:'var(--green)',color:'#fff',fontWeight:700,cursor:'pointer',fontSize:13}}>
                  New test
                </button>
                {missed.length>0&&(
                  <button onClick={function(){var first=missed[0];switchMode('practice');setCIdx(first);}}
                    style={{padding:'11px 0',border:'1px solid #d0d7de',borderRadius:10,background:'#fff',color:'#24292f',fontWeight:600,cursor:'pointer',fontSize:13}}>
                    Review {missed.length} missed {missed.length===1?'case':'cases'} in Practice
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ATLAS HEART */}
      <div style={ST.atlasWrap}>
        {atlasTip&&(
          <div style={ST.atlasBubble}>
            <button onClick={function(){setAtlasTip(false);}} style={ST.bubbleX}>&times;</button>
            <div style={ST.bubbleTitle}>Hi! I'm <b>ATLAS</b>!</div>
            <div style={ST.bubbleText}>I'm here whenever you have questions about EKG concepts. Click me anytime!</div>
            <div style={ST.bubbleArrow}/>
          </div>
        )}
        <button onClick={function(){setAtlasOpen(function(o){return!o;});setAtlasTip(false);}} title="Ask ATLAS"
          style={Object.assign({},ST.heartBtn,atlasOpen?ST.heartBtnActive:{})}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12h4l2-6 4 12 2.5-7 1.5 3H22"/></svg>
        </button>
      </div>

      {/* ATLAS POPUP */}
      {atlasOpen&&(
        <div style={ST.atlasPopup}>
          <div style={ST.apHead}>
            <div>
              <div style={ST.apTitle}>ATLAS</div>
              <div style={ST.apSub}>Learning Assistant - ask anything</div>
            </div>
            <button onClick={function(){setAtlasOpen(false);}} style={ST.apX}>&times;</button>
          </div>
          <div style={ST.apMsgs}>
            {aMsgs.map(function(m,i){return(
              <div key={i} style={Object.assign({},ST.apMsg,m.role==='user'?ST.apMsgU:ST.apMsgAI)}>
                {m.role!=='user'&&<div style={Object.assign({},ST.apMsgLabel,{color:'#1565c0'})}>ATLAS</div>}
                {m.role==='user'&&<div style={Object.assign({},ST.apMsgLabel,{color:'#555'})}>You</div>}
                <div style={ST.apMsgText}>{renderMd(m.text)}</div>
              </div>
            );})}
            <div ref={aEndRef}/>
          </div>
          <div style={ST.apInputWrap}>
            <input value={aInput} onChange={function(e){setAInput(e.target.value);}}
              onKeyDown={function(e){if(e.key==='Enter')sendAtlas();}}
              placeholder="Ask about P waves, axis, ST changes..."
              style={ST.apInput}/>
            <button onClick={sendAtlas} style={ST.apSend}>Send</button>
          </div>
        </div>
      )}

      {/* INJECTED KEYFRAMES */}
      <style>{'@keyframes ekgPulse{0%,100%{transform:scale(1);box-shadow:0 4px 20px rgba(220,40,40,0.35)}50%{transform:scale(1.08);box-shadow:0 4px 30px rgba(220,40,40,0.55)}}@keyframes fadeSlideIn{0%{opacity:0;transform:translateY(10px)}100%{opacity:1;transform:translateY(0)}}'}</style>
    </div>
  );
}

// Expose globally - same pattern as your other modules.
// The waveform core is also exposed so the Learn module (Learn.jsx) can
// render the same synthesized ECGs without duplicating the generator.
Object.assign(window, {
  EKGViewer, CASES,
  ECG_CORE: {
    NRM, mkP, genWave, toPath, SEGS, LEADS, GRID_L,
    SM, LG, PX_S, PX_MV, CYC, CDUR, CW, CH, ML, MT, COLS, ROWS, VBW, VBH,
  },
});