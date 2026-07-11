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

  // ── Cases 24-50: second expansion. Same synthesized-waveform model;
  //    vignettes and teaching points are original. Diagnoses were chosen
  //    to broaden coverage across rate, rhythm, axis, chambers, conduction,
  //    ischemia territories, and electrolyte/repolarization patterns.
  {
    title:'Case 24',difficulty:'easy',
    dx:/sinus brady|bradycardi/i,dxLabel:'Sinus bradycardia',
    clinical:'24M • Marathon runner • Routine physical • Asymptomatic • HR 46',
    params:mkP({},{cyc:1.35}),
    explain:[
      {leads:['II'],seg:'p',color:'#2e7d32',note:'An upright P wave precedes every QRS with a constant PR - the mechanism is sinus. The only abnormality is the slow rate, so this is sinus bradycardia, not a block or an escape.'},
    ],
    summary:'**Case Complete: Sinus Bradycardia**\n\n• Rate < 60 with a P before every QRS and a constant PR\n• Common and often physiologic (athletes, sleep, high vagal tone)\n• Matters when symptomatic, drug-induced, or from sinus node disease\n\nPearl: ** A slow rate is a finding, not a diagnosis - confirm sinus mechanism first, then ask why.',
    steps:[
      {prompt:'24-year-old endurance athlete, asymptomatic, HR in the 40s. Rate and rhythm.',
        check:function(i){var l=i.toLowerCase();var rt=/4[0-9]|slow|brady/.test(l);var rh=/sinus|regular|normal/.test(l);return rt&&rh?'y':rt||rh?'p':'n'},
        y:'Slow and regular - about 45.',p:'Rate AND rhythm.',n:'Wide R-R spacing; 300 over the large boxes gives a small number.',give:'About 45, regular.'},
      {prompt:'Is there a normal upright P before every QRS?',
        check:function(i){return/yes|every|p before|sinus|1:1/.test(i.toLowerCase())?'y':'n'},
        y:'Yes - sinus mechanism.',n:'Track each QRS back to a preceding upright P in II.',give:'Yes, an upright P before every QRS.'},
      {prompt:'Diagnosis.',
        check:function(i){return/sinus brady/.test(i.toLowerCase())?'y':/brady|sinus/.test(i.toLowerCase())?'p':'n'},
        y:'Sinus bradycardia - physiologic in a trained athlete.\n\nGood.',p:'Sinus... at what rate category?',n:'Sinus mechanism under 60 = ?',give:'Sinus bradycardia.'},
    ],
  },
  {
    title:'Case 25',difficulty:'easy',
    dx:/sinus tach|tachycardi/i,dxLabel:'Sinus tachycardia',
    clinical:'30F • Fever 39, vomiting, dehydrated • Gastroenteritis • HR 122',
    params:mkP({},{cyc:0.5}),
    explain:[
      {leads:['II'],seg:'p',color:'#2e7d32',note:'An upright P still precedes every QRS - the rhythm is sinus, just fast. Sinus tachycardia is almost always a response to something (here fever and volume depletion); treat the cause, not the number.'},
    ],
    summary:'**Case Complete: Sinus Tachycardia**\n\n• Rate > 100 with an upright P before every QRS\n• A response: fever, hypovolemia, pain, anemia, hypoxia, thyrotoxicosis, drugs\n• Treat the underlying cause\n\nPearl: ** A regular narrow tachycardia right at 150 deserves a second look (flutter with 2:1) - but a rate that tracks the clinical situation is usually sinus.',
    steps:[
      {prompt:'30-year-old, febrile and dehydrated from gastroenteritis. HR 122. Rate and rhythm.',
        check:function(i){var l=i.toLowerCase();var rt=/12[0-9]|fast|tach|1[0-1][0-9]/.test(l);var rh=/sinus|regular|normal/.test(l);return rt&&rh?'y':rt||rh?'p':'n'},
        y:'Fast and regular - about 120.',p:'Rate AND rhythm.',n:'Count it out - it is over 100 and regular.',give:'About 120, regular.'},
      {prompt:'Is there an upright P before every QRS?',
        check:function(i){return/yes|every|p before|sinus/.test(i.toLowerCase())?'y':'n'},
        y:'Yes - sinus, just fast.',n:'Look for an upright P ahead of each QRS in II.',give:'Yes - a P before every QRS.'},
      {prompt:'Diagnosis, and what actually fixes it here.',
        check:function(i){var l=i.toLowerCase();return/sinus tach/.test(l)&&/(fluid|rehydrat|treat|fever|cause|antipyretic)/.test(l)?'y':/sinus tach|tach/.test(l)?'p':'n'},
        y:'Sinus tachycardia - treat the fever and rehydrate, and the rate follows.\n\nRight.',p:'Name it, then say what you treat.',n:'Sinus over 100 = sinus tach - and you fix the cause (fluids, antipyretics), not the number.',give:'Sinus tachycardia - treat the cause: fluids and antipyretics.'},
    ],
  },
  {
    title:'Case 26',difficulty:'medium',
    dx:/avnrt|av nodal|svt|supraventricular tach|paroxysmal/i,dxLabel:'AVNRT (paroxysmal SVT)',
    clinical:'26F • Sudden palpitations at rest • Regular ~180 • No P waves visible • BP 108/70',
    params:mkP({},{noP:true,cyc:0.34}),
    explain:[
      {leads:['II'],seg:'qrs',color:'#c62828',note:'A regular, narrow-complex tachycardia around 180 with no clearly visible P waves - the atria and ventricles depolarize almost together, burying the P in the QRS. That is the signature of AV nodal reentrant tachycardia.'},
    ],
    summary:'**Case Complete: AVNRT (paroxysmal SVT)**\n\n• Regular, narrow, fast (140-280), abrupt onset/offset\n• P waves buried in or just after the QRS\n• Vagal maneuvers, then adenosine; cardiovert if unstable\n\nPearl: ** A young patient with sudden palpitations and a regular narrow tachycardia with no visible P is AVNRT until proven otherwise.',
    steps:[
      {prompt:'26-year-old, sudden palpitations, regular narrow tachycardia around 180. Rate and regularity.',
        check:function(i){var l=i.toLowerCase();return/(1[6-9][0-9]|fast|tach)/.test(l)&&/regular/.test(l)?'y':/regular|fast|180/.test(l)?'p':'n'},
        y:'Regular and very fast, near 180.',p:'Rate AND regularity.',n:'Regular R-R, well over 150.',give:'Regular, narrow, about 180.'},
      {prompt:'QRS width, and can you find P waves?',
        check:function(i){var l=i.toLowerCase();return/narrow/.test(l)&&/no p|buried|absent|can.?t|hidden/.test(l)?'y':/narrow|no p/.test(l)?'p':'n'},
        y:'Narrow, no visible P - buried in the QRS.',p:'Narrow QRS - and are there discernible P waves?',n:'Under 120 ms, and look hard for P waves - they are hidden here.',give:'Narrow QRS, no visible P waves.'},
      {prompt:'Diagnosis and first maneuver.',
        check:function(i){var l=i.toLowerCase();return/(avnrt|svt|supraventric)/.test(l)&&/(vagal|valsalva|adenosine|carotid)/.test(l)?'y':/avnrt|svt|adenosine|vagal/.test(l)?'p':'n'},
        y:'AVNRT - try vagal maneuvers, then adenosine.\n\nSharp.',p:'Name it, then the first thing you do (she is stable).',n:'Regular narrow SVT, no P = AVNRT; start with vagal maneuvers / adenosine.',give:'AVNRT - vagal maneuvers, then adenosine.'},
    ],
  },
  {
    title:'Case 27',difficulty:'hard',
    dx:/mat\b|multifocal atrial/i,dxLabel:'Multifocal atrial tachycardia',
    clinical:'74M • Severe COPD exacerbation • Irregular ~110 • BP 126/78',
    params:mkP({},{irregular:true,noise:.009}),
    explain:[
      {leads:['II'],seg:'p',color:'#2e7d32',note:'An irregular narrow tachycardia that still has P waves - but the P morphology and PR vary from beat to beat (at least three shapes), reflecting several competing atrial foci. That is MAT, and the presence of P waves is what separates it from atrial fibrillation.'},
    ],
    summary:'**Case Complete: Multifocal Atrial Tachycardia**\n\n• Irregular, narrow, > 100, with >= 3 different P morphologies and varying PR\n• Strongly associated with severe COPD and pulmonary disease\n• Often mistaken for AFib - MAT has P waves, AFib has none\n• Treat the underlying illness\n\nPearl: ** Irregular + clear but varied P waves = MAT; irregular + no P waves = AFib.',
    steps:[
      {prompt:'74-year-old mid-COPD-exacerbation, irregular narrow tachycardia around 110. Regular or irregular?',
        check:function(i){return/irregular/.test(i.toLowerCase())?'y':'n'},
        y:'Irregular.',n:'Compare several R-R intervals - even or uneven?',give:'Irregular.'},
      {prompt:'Are there P waves? If so, do they all look the same?',
        check:function(i){var l=i.toLowerCase();return/(vary|different|multiple|three|change|multiform)/.test(l)&&/p/.test(l)?'y':/p wave|p present|yes/.test(l)?'p':'n'},
        y:'P waves present but varying in shape - the key to MAT.',p:'There are P waves - now the crucial part: same shape or different?',n:'Unlike AFib, there ARE P waves here - check whether they all look alike.',give:'P waves are present but vary in morphology (at least three shapes).'},
      {prompt:'Diagnosis - and how do you separate it from AFib?',
        check:function(i){var l=i.toLowerCase();return/mat|multifocal/.test(l)?'y':/atrial/.test(l)?'p':'n'},
        y:'MAT - defined by multiple P morphologies; AFib has none. Treat the lungs.\n\nWell read.',p:'Irregular narrow tachycardia with varied P waves in a COPD patient = ?',n:'>= 3 P-wave shapes + irregular = MAT (AFib has no P waves).',give:'Multifocal atrial tachycardia.'},
    ],
  },
  {
    title:'Case 28',difficulty:'hard',
    dx:/wpw|wolff|pre.?excitation|delta/i,dxLabel:'WPW (pre-excitation)',
    clinical:'19M • Incidental ECG for sports clearance • Asymptomatic • HR 72',
    params:mkP({'II':{p:[.16,.055,.03],q:[.07,.115,.04],r:[1.1,.21,.03]},'I':{p:[.11,.055,.03],q:[.05,.115,.04],r:[.7,.21,.03]},'V5':{p:[.10,.055,.03],q:[.05,.115,.04],r:[1.1,.21,.03]}},{p:[.11,.055,.03],q:[.05,.115,.04]}),
    explain:[
      {leads:['II'],seg:'pr',color:'#558b2f',note:'The PR interval is short (< 120 ms) - the P sits unusually close to the QRS because an accessory pathway pre-excites the ventricle before the AV node.'},
      {leads:['II'],seg:'qrs',color:'#c62828',note:'The QRS upstroke is slurred - the delta wave. Short PR + delta wave + a widened QRS is the resting signature of Wolff-Parkinson-White.'},
    ],
    summary:'**Case Complete: WPW (pre-excitation)**\n\n• Short PR (< 120 ms) + delta wave (slurred QRS upstroke) + wide QRS\n• Substrate for AVRT; danger is AF conducting fast down the accessory pathway\n• Avoid AV-nodal blockers in pre-excited AF\n\nPearl: ** Short PR + delta wave = pre-excitation. In pre-excited AF, AV-nodal blockers can be lethal - they push conduction down the accessory pathway.',
    steps:[
      {prompt:'19-year-old, incidental ECG, asymptomatic. Measure the PR interval - long or short?',
        check:function(i){return/short|<.?120|narrow pr|small/.test(i.toLowerCase())?'y':/normal|long/.test(i.toLowerCase())?'p':'n'},
        y:'Short PR - under 120 ms.',n:'From P onset to QRS onset - here it is unusually short.',give:'A short PR interval (< 120 ms).'},
      {prompt:'Look at the very start of the QRS. Sharp, or slurred?',
        check:function(i){return/slur|delta|slow.?up|smear|gradual/.test(i.toLowerCase())?'y':/wide|broad/.test(i.toLowerCase())?'p':'n'},
        y:'Slurred upstroke - a delta wave.',p:'The QRS is a bit wide - what is happening to its initial upstroke specifically?',n:'The initial upstroke is smeared/slurred - that is the delta wave.',give:'A slurred upstroke - the delta wave.'},
      {prompt:'Diagnosis, and the one management pitfall to remember.',
        check:function(i){var l=i.toLowerCase();return/(wpw|wolff|pre.?excit)/.test(l)&&/(av.?nod|avoid|accessory|adenosine|verapamil|diltiazem|no.*block)/.test(l)?'y':/wpw|wolff|pre.?excit|delta/.test(l)?'p':'n'},
        y:'WPW - and in pre-excited AF, avoid AV-nodal blockers.\n\nExcellent.',p:'Name it, then the drug class to avoid if he goes into pre-excited AF.',n:'Short PR + delta = WPW; avoid AV-nodal blockers in pre-excited AF.',give:'WPW pre-excitation - avoid AV-nodal blocking drugs in pre-excited AF.'},
    ],
  },
  {
    title:'Case 29',difficulty:'medium',
    dx:/junctional|escape/i,dxLabel:'Junctional escape rhythm',
    clinical:'80F • On diltiazem • Lightheaded • HR 48, regular, narrow • No clear P',
    params:mkP({},{noP:true,cyc:1.15}),
    explain:[
      {leads:['II'],seg:'qrs',color:'#c62828',note:'A narrow QRS at about 50 with no preceding P wave - a junctional escape. When the sinus node slows or fails, the AV junction takes over as a backup pacemaker (typically 40-60).'},
    ],
    summary:'**Case Complete: Junctional Escape Rhythm**\n\n• Narrow QRS, ~40-60, no preceding P (or an inverted P near the QRS)\n• A safety escape when the sinus node fails or is suppressed\n• Find and treat the cause (here, an AV-nodal drug)\n\nPearl: ** An escape rhythm is the appropriate response to a pause - do not suppress it; find out why the higher pacemaker stopped.',
    steps:[
      {prompt:'80-year-old on diltiazem, lightheaded, HR 48 and regular with a narrow QRS. Rate and QRS width.',
        check:function(i){var l=i.toLowerCase();return/(4[0-9]|5[0-9]|slow)/.test(l)&&/narrow/.test(l)?'y':/narrow|slow|48/.test(l)?'p':'n'},
        y:'Slow and narrow - about 50.',p:'Rate AND QRS width.',n:'About 50, and the QRS is narrow.',give:'About 50, narrow QRS.'},
      {prompt:'Is there a P before each QRS?',
        check:function(i){return/no p|absent|no.*p|missing|none/.test(i.toLowerCase())?'y':/inverted|retro/.test(i.toLowerCase())?'p':'n'},
        y:'No preceding P - the impulse starts at the junction.',p:'Any upright P ahead of the QRS?',n:'Look ahead of each QRS - is there a normal P?',give:'No P before the QRS.'},
      {prompt:'Diagnosis.',
        check:function(i){return/junctional/.test(i.toLowerCase())?'y':/escape/.test(i.toLowerCase())?'p':'n'},
        y:'Junctional escape rhythm - review the diltiazem.\n\nGood.',p:'Narrow, slow, no P, from where?',n:'Narrow QRS + no P at 40-60 = ___ escape.',give:'Junctional escape rhythm.'},
    ],
  },
  {
    title:'Case 30',difficulty:'medium',
    dx:/lae|left atrial|p.?mitrale/i,dxLabel:'Left atrial enlargement',
    clinical:'61F • Rheumatic mitral stenosis • Exertional dyspnea • HR 78',
    params:mkP({'II':{p:[.15,.10,.05]}}),
    explain:[
      {leads:['II'],seg:'p',color:'#2e7d32',note:'The P wave in II is broad (> 0.12 s) and notched - the left-atrial (second) portion is prolonged. This is P-mitrale, the signature of left atrial enlargement.'},
    ],
    summary:'**Case Complete: Left Atrial Enlargement**\n\n• Broad (> 0.12 s), notched P in II (P-mitrale); deep wide terminal negative P in V1\n• Reflects left atrial pressure/volume load\n• Causes: mitral valve disease, LV failure, chronic hypertension\n\nPearl: ** The P wave is two humps - the LEFT atrium is the second one. Enlarge it and the P gets wide and notched.',
    steps:[
      {prompt:'61-year-old with mitral stenosis. Look at the P wave in lead II - normal, or abnormal?',
        check:function(i){return/broad|wide|notch|bifid|long|prolong|abnormal/.test(i.toLowerCase())?'y':'n'},
        y:'Broad and notched.',n:'Measure P width in II - over 0.12 s (3 small boxes)? Notched?',give:'The P is broad and notched.'},
      {prompt:'Which atrium does the second hump represent, and what is this pattern called?',
        check:function(i){var l=i.toLowerCase();return/(left)/.test(l)&&/(mitrale|enlarge)/.test(l)?'y':/left|mitrale/.test(l)?'p':'n'},
        y:'Left atrium - P-mitrale.',p:'The broad terminal hump is the ___ atrium; the pattern is called P-___.',n:'Broad notched P = P-mitrale = left atrial enlargement.',give:'The left atrium - P-mitrale.'},
      {prompt:'Diagnosis.',
        check:function(i){return/lae|left atrial/.test(i.toLowerCase())?'y':/atrial enlarge/.test(i.toLowerCase())?'p':'n'},
        y:'Left atrial enlargement - fits the mitral disease.\n\nGood.',p:'Which atrium is enlarged?',n:'P-mitrale = ___ atrial enlargement.',give:'Left atrial enlargement.'},
    ],
  },
  {
    title:'Case 31',difficulty:'medium',
    dx:/rae|right atrial|p.?pulmonale/i,dxLabel:'Right atrial enlargement',
    clinical:'57M • COPD with pulmonary hypertension • Progressive dyspnea • HR 88',
    params:mkP({'II':{p:[.36,.10,.020]}}),
    explain:[
      {leads:['II'],seg:'p',color:'#2e7d32',note:'The P wave in II is tall and peaked (> 2.5 mm) but not wide - the right-atrial (first) portion is amplified. This is P-pulmonale, the signature of right atrial enlargement.'},
    ],
    summary:'**Case Complete: Right Atrial Enlargement**\n\n• Tall, peaked P (> 2.5 mm) in II (P-pulmonale); amplitude increases, width stays normal\n• Reflects right atrial pressure/volume load\n• Causes: pulmonary hypertension, chronic lung disease, tricuspid disease, congenital\n\nPearl: ** The RIGHT atrium is the first hump - enlarge it and the P gets tall and peaked, not wide.',
    steps:[
      {prompt:'57-year-old with pulmonary hypertension. The P wave in II - tall or wide?',
        check:function(i){return/tall|peak|pointy|high|>.?2.?5/.test(i.toLowerCase())?'y':/wide|broad/.test(i.toLowerCase())?'p':'n'},
        y:'Tall and peaked, not broad.',p:'Is the abnormality height or width?',n:'It is peaked and over 2.5 mm - the height, not the width, is abnormal.',give:'A tall, peaked P wave (> 2.5 mm).'},
      {prompt:'What is this called, and which atrium?',
        check:function(i){var l=i.toLowerCase();return/(right)/.test(l)&&/(pulmonale|enlarge)/.test(l)?'y':/right|pulmonale/.test(l)?'p':'n'},
        y:'Right atrium - P-pulmonale.',p:'Tall peaked P = P-___, from the ___ atrium.',n:'P-pulmonale = right atrial enlargement.',give:'The right atrium - P-pulmonale.'},
      {prompt:'Diagnosis.',
        check:function(i){return/rae|right atrial/.test(i.toLowerCase())?'y':/atrial enlarge/.test(i.toLowerCase())?'p':'n'},
        y:'Right atrial enlargement - fits the lung disease.\n\nGood.',p:'Which atrium?',n:'P-pulmonale = ___ atrial enlargement.',give:'Right atrial enlargement.'},
    ],
  },
  {
    title:'Case 32',difficulty:'medium',
    dx:/left axis|lad\b|lafb|anterior fascic/i,dxLabel:'Left axis deviation (LAFB)',
    clinical:'68M • Routine ECG • Asymptomatic • Narrow QRS • HR 72',
    params:mkP({'aVF':{r:[.15,.20,.010],s:[-.85,.24,.016]},'II':{r:[.20,.20,.010],s:[-.70,.24,.015]},'III':{r:[.10,.20,.008],s:[-.80,.24,.015]}}),
    explain:[
      {leads:['I'],seg:'qrs',color:'#2e7d32',note:'Lead I is net positive (upright QRS).'},
      {leads:['aVF'],seg:'qrs',color:'#1565c0',note:'Lead aVF is net negative. Lead I up + aVF down = left axis deviation; the most common cause is left anterior fascicular block.'},
    ],
    summary:'**Case Complete: Left Axis Deviation (LAFB)**\n\n• Lead I positive, aVF negative (confirm with a negative lead II)\n• Most common cause: left anterior fascicular block; also inferior MI\n• Axis more negative than -30 degrees\n\nPearl: ** Two leads settle the axis: I up + aVF down = left. Confirm borderline cases with a negative lead II.',
    steps:[
      {prompt:'68-year-old, asymptomatic, narrow QRS. Is lead I net positive or negative?',
        check:function(i){return/positive|up/.test(i.toLowerCase())?'y':'n'},
        y:'Lead I positive.',n:'Net area of the QRS in I - above or below baseline?',give:'Lead I is net positive.'},
      {prompt:'Now aVF - net positive or negative?',
        check:function(i){return/negative|down/.test(i.toLowerCase())?'y':'n'},
        y:'aVF negative. I up + aVF down means what?',n:'Net QRS in aVF - above or below baseline?',give:'aVF is net negative.'},
      {prompt:'Name the axis and its most common cause.',
        check:function(i){var l=i.toLowerCase();return/left axis|lad/.test(l)?'y':/axis|lafb|fascic/.test(l)?'p':'n'},
        y:'Left axis deviation - usually left anterior fascicular block.\n\nGood.',p:'I up + aVF down = which axis?',n:'I positive, aVF negative = left axis deviation (think LAFB).',give:'Left axis deviation, commonly from LAFB.'},
    ],
  },
  {
    title:'Case 33',difficulty:'medium',
    dx:/right axis|rad\b/i,dxLabel:'Right axis deviation',
    clinical:'22F • Tall, thin build • Asymptomatic screening ECG • HR 70',
    params:mkP({'I':{r:[.15,.20,.010],s:[-.80,.24,.015]},'aVL':{r:[.10,.20,.008],s:[-.70,.24,.014]}}),
    explain:[
      {leads:['I'],seg:'qrs',color:'#1565c0',note:'Lead I is net negative (deep S).'},
      {leads:['aVF'],seg:'qrs',color:'#2e7d32',note:'Lead aVF stays net positive. Lead I down + aVF up = right axis deviation - think RVH, acute right heart strain (PE), lateral MI, or a normal variant in a tall, thin young person.'},
    ],
    summary:'**Case Complete: Right Axis Deviation**\n\n• Lead I negative, aVF positive\n• Causes: RVH, acute RV strain (PE), lateral MI, LPFB; mild RAD can be a normal variant in the young\n• Right axis + dominant R in V1 suggests RVH\n\nPearl: ** I down + aVF up = right axis. In a breathless, tachycardic patient, right axis should raise PE.',
    steps:[
      {prompt:'22-year-old, asymptomatic screening ECG. Lead I - net positive or negative?',
        check:function(i){return/negative|down/.test(i.toLowerCase())?'y':'n'},
        y:'Lead I negative.',n:'Net QRS in I - above or below baseline?',give:'Lead I is net negative.'},
      {prompt:'And aVF?',
        check:function(i){return/positive|up/.test(i.toLowerCase())?'y':'n'},
        y:'aVF positive. So the axis is...?',n:'Net QRS in aVF - above or below baseline?',give:'aVF is net positive.'},
      {prompt:'Name the axis.',
        check:function(i){return/right axis|rad/.test(i.toLowerCase())?'y':/axis/.test(i.toLowerCase())?'p':'n'},
        y:'Right axis deviation - in this healthy young patient, likely a normal variant.\n\nGood.',p:'I down + aVF up = which axis?',n:'I negative, aVF positive = right axis deviation.',give:'Right axis deviation.'},
    ],
  },
  {
    title:'Case 34',difficulty:'hard',
    dx:/wellens/i,dxLabel:'Wellens syndrome',
    clinical:'58M • Chest pain earlier, now PAIN-FREE • ECG taken while comfortable • HR 76',
    params:mkP({'V2':{t:[-.45,.38,.05]},'V3':{t:[-.50,.38,.05]}}),
    explain:[
      {leads:['V2','V3'],seg:'t',color:'#6a1b9a',note:'Deep, symmetric T-wave inversions in V2-V3 in a now pain-free patient. This is Wellens syndrome - a warning of critical proximal LAD stenosis, not an acute occlusion.'},
    ],
    summary:'**Case Complete: Wellens Syndrome**\n\n• Deep symmetric (Type B) or biphasic (Type A) T inversions in V2-V3\n• Seen in a PAIN-FREE patient after recent chest pain; signals critical proximal LAD stenosis\n• Do NOT stress test - refer for early angiography\n\nPearl: ** Wellens can look almost normal between episodes and the patient feels well, yet they are on the doorstep of a large anterior MI.',
    steps:[
      {prompt:'58-year-old, chest pain earlier but now pain-free. Look at the T waves in V2-V3 - upright or inverted?',
        check:function(i){return/invert|negative|down|flip/.test(i.toLowerCase())?'y':'n'},
        y:'Inverted in V2-V3.',n:'Compare the T waves in V2-V3 to the upright T you expect - which way do they point?',give:'Deep T-wave inversions in V2-V3.'},
      {prompt:'Deep symmetric anterior T inversions in a now pain-free patient. What syndrome, and what does it threaten?',
        check:function(i){var l=i.toLowerCase();return/wellens/.test(l)&&/(lad|anterior|proximal)/.test(l)?'y':/wellens/.test(l)?'p':'n'},
        y:'Wellens - critical proximal LAD.',p:'Name the syndrome, then the vessel it warns about.',n:'Deep symmetric V2-V3 T inversions, pain-free = Wellens (proximal LAD).',give:'Wellens syndrome - critical proximal LAD stenosis.'},
      {prompt:'Management pitfall - what should you NOT do?',
        check:function(i){var l=i.toLowerCase();return/(no|avoid|not).*(stress|exercise)|angiograph|cath/.test(l)?'y':'n'},
        y:'Do not stress test - refer for angiography.\n\nExcellent.',n:'A stress test could provoke the very infarct you are trying to prevent - do what instead?',give:'Do NOT stress test - refer for early angiography.'},
    ],
  },
  {
    title:'Case 35',difficulty:'medium',
    dx:/septal/i,dxLabel:'Septal STEMI',
    clinical:'63M • Chest pain 40 min • Diaphoretic • HR 80 • BP 132/84',
    params:mkP({'V1':{stE:.26},'V2':{stE:.30,t:[.5,.36,.05]},'II':{stD:-.06},'III':{stD:-.08}}),
    explain:[
      {leads:['V1','V2'],seg:'st',color:'#e65100',note:'ST elevation confined to V1-V2 - the septal leads. The culprit is the LAD (its septal branch).'},
    ],
    summary:'**Case Complete: Septal STEMI**\n\n• ST elevation in V1-V2 (the septal leads)\n• Culprit: LAD (septal perforator territory)\n• Watch for extension into V3-V4 (anteroseptal)\n\nPearl: ** V1-V2 are septal; V3-V4 anterior. Elevation confined to V1-V2 is a septal STEMI - an LAD problem.',
    steps:[
      {prompt:'63-year-old, chest pain, diaphoretic. Which leads show ST elevation?',
        check:function(i){var l=i.toLowerCase();return/elevat/.test(l)&&/(v1|v2|septal)/.test(l)?'y':/elevat/.test(l)?'p':'n'},
        y:'Elevation in V1-V2.',p:'Which leads specifically?',n:'Compare each precordial ST to baseline - V1 and V2 are up.',give:'ST elevation in V1-V2.'},
      {prompt:'Name the territory and the artery.',
        check:function(i){var l=i.toLowerCase();return/septal/.test(l)&&/lad/.test(l)?'y':/septal|lad/.test(l)?'p':'n'},
        y:'Septal STEMI - LAD (septal branch).\n\nGood.',p:'V1-V2 = which wall, fed by which artery?',n:'V1-V2 = septal = LAD.',give:'Septal STEMI - LAD.'},
    ],
  },
  {
    title:'Case 36',difficulty:'easy',
    dx:/normal|no acute|unremarkable|nsr\b|benign/i,dxLabel:'Normal ECG',
    clinical:'35F • Chest pain reproducible on palpation • Well-appearing • HR 72 • BP 120/78',
    params:mkP({}),
    explain:[
      {leads:['II'],seg:'st',color:'#2e7d32',note:'The ST segment sits on the baseline with no elevation or depression, the QRS is narrow, the T waves are upright, and there is a P before every QRS. Recognizing normal - and not over-calling it - is a skill in itself.'},
    ],
    summary:'**Case Complete: Normal ECG**\n\n• Sinus rhythm ~72, normal axis, narrow QRS\n• No ST/T changes, normal intervals\n• Reproducible chest wall pain is a musculoskeletal story\n\nPearl: ** Knowing normal cold is what lets abnormal jump out. Do not manufacture a diagnosis the tracing does not support.',
    steps:[
      {prompt:'35-year-old, chest pain reproducible on palpation, well-appearing. Rate and rhythm.',
        check:function(i){var l=i.toLowerCase();var rt=/7[0-9]|normal/.test(l);var rh=/sinus|regular|nsr/.test(l);return rt&&rh?'y':rt||rh?'p':'n'},
        y:'About 72, sinus.',p:'Rate AND rhythm.',n:'Regular, a P before every QRS, about 72.',give:'About 72, normal sinus.'},
      {prompt:'Scan the ST segments and T waves. Any elevation, depression, or inversion?',
        check:function(i){return/no|none|normal|nil|baseline|unremark/.test(i.toLowerCase())?'y':'n'},
        y:'All on baseline - nothing acute.',n:'Compare every ST to baseline and check the T waves - any that stand out?',give:'No ST elevation, depression, or T inversion.'},
      {prompt:'Diagnosis.',
        check:function(i){return/normal|no acute|benign|unremark/.test(i.toLowerCase())?'y':'n'},
        y:'Normal ECG - the pain is musculoskeletal. Do not over-call it.\n\nGood discipline.',n:'Sinus, normal intervals, no ST/T changes = ?',give:'A normal ECG.'},
    ],
  },
  {
    title:'Case 37',difficulty:'medium',
    dx:/nstemi|subendocard|st depress|unstable angina|ischem/i,dxLabel:'NSTEMI / subendocardial ischemia',
    clinical:'66F • Ongoing chest pressure • Troponin pending • HR 88 • BP 150/90',
    params:mkP({'V4':{stD:-.18},'V5':{stD:-.20},'V6':{stD:-.16},'I':{stD:-.12},'II':{stD:-.14},'aVF':{stD:-.10}}),
    explain:[
      {leads:['V4','V5','V6'],seg:'st',color:'#1565c0',note:'Horizontal ST depression across the lateral and inferior leads with NO ST elevation - subendocardial ischemia. With a rising troponin this is an NSTEMI, not a STEMI.'},
    ],
    summary:'**Case Complete: NSTEMI (ST depression)**\n\n• Widespread ST depression, no ST elevation\n• Subendocardial (demand) ischemia; troponin separates NSTEMI from unstable angina\n• Management: antithrombotics + risk-stratified angiography, not emergent cath-lab activation\n\nPearl: ** ST depression is the NSTEMI/UA end of the spectrum - but always check it is not the reciprocal of a posterior STEMI.',
    steps:[
      {prompt:'66-year-old with ongoing chest pressure. Scan the ST segments - elevation or depression?',
        check:function(i){return/depress|down/.test(i.toLowerCase())?'y':/elevat/.test(i.toLowerCase())?'p':'n'},
        y:'Depression, not elevation.',p:'Look again - which way are the ST segments displaced?',n:'Compare ST to baseline - are they below it?',give:'ST depression, no elevation.'},
      {prompt:'No elevation, diffuse depression, rising troponin. Diagnosis category?',
        check:function(i){var l=i.toLowerCase();return/nstemi|subendocard|non.?st/.test(l)?'y':/ischem|unstable angina|acs/.test(l)?'p':'n'},
        y:'NSTEMI - subendocardial ischemia.',p:'Ischemia without ST elevation, with a positive troponin = ?',n:'ST depression + troponin rise + no elevation = NSTEMI.',give:'NSTEMI (subendocardial ischemia).'},
      {prompt:'Does this patient go to emergent cath-lab activation like a STEMI?',
        check:function(i){var l=i.toLowerCase();return/no|not emergent|risk.?strat|urgent.*angio|medical|antithromb/.test(l)?'y':'n'},
        y:'No - antithrombotic therapy and risk-stratified (early, not emergent) angiography.\n\nGood.',n:'STEMI = immediate cath lab. NSTEMI = ?',give:'No - treat medically and risk-stratify for early (not emergent) angiography.'},
    ],
  },
  {
    title:'Case 38',difficulty:'hard',
    dx:/hyperacute|early.*(mi|infarct|occlus)|de winter|anterior/i,dxLabel:'Hyperacute T waves (early anterior MI)',
    clinical:'52M • Chest pain onset 15 min ago • Diaphoretic • HR 78 • BP 140/85',
    params:mkP({'V2':{t:[.72,.34,.06]},'V3':{t:[.82,.34,.065]},'V4':{t:[.62,.34,.06]}}),
    explain:[
      {leads:['V2','V3','V4'],seg:'t',color:'#6a1b9a',note:'Tall, broad, hyperacute T waves in V2-V4 with only minimal ST change - the earliest sign of an evolving anterior (LAD) occlusion, often preceding frank ST elevation by minutes.'},
    ],
    summary:'**Case Complete: Hyperacute T waves (early anterior MI)**\n\n• Tall, broad, symmetric T waves in V2-V4 minutes into an LAD occlusion\n• Precede the ST elevation - easy to dismiss\n• Repeat the ECG in minutes and treat as an evolving STEMI\n\nPearl: ** Hyperacute T waves are the first move of an anterior MI. A single normal-looking ECG early does not clear the patient - serial tracings do.',
    steps:[
      {prompt:'52-year-old, chest pain for 15 minutes, diaphoretic. Look at the T waves in V2-V4 - normal, or unusual?',
        check:function(i){return/tall|broad|big|prominent|large|hyperacute|peak/.test(i.toLowerCase())?'y':'n'},
        y:'Tall and broad - hyperacute.',n:'Compare V2-V4 T waves to normal - unusually tall and broad?',give:'Tall, broad, hyperacute T waves.'},
      {prompt:'What do these often precede, and in which artery?',
        check:function(i){var l=i.toLowerCase();return/(stemi|elevation|infarct|occlus)/.test(l)&&/(lad|anterior)/.test(l)?'y':/stemi|lad|anterior|elevation/.test(l)?'p':'n'},
        y:'The ST elevation of an anterior (LAD) STEMI.',p:'They come before the ST ___, in the ___ artery.',n:'Hyperacute T waves precede anterior STE - an LAD occlusion.',give:'The ST elevation of an evolving anterior (LAD) STEMI.'},
      {prompt:'What do you do right now?',
        check:function(i){var l=i.toLowerCase();return/(repeat|serial|another).*(ecg|ekg)|treat.*stemi|monitor|cath/.test(l)?'y':'n'},
        y:'Repeat the ECG in minutes, keep him monitored, and treat as an evolving STEMI.\n\nSharp.',n:'A single early ECG does not clear him - what should you do with the ECG, and how do you treat him?',give:'Repeat the ECG in minutes and manage as an evolving STEMI.'},
    ],
  },
  {
    title:'Case 39',difficulty:'hard',
    dx:/pulmonary embol|\bpe\b|s1.?q3.?t3/i,dxLabel:'Pulmonary embolism (S1Q3T3)',
    clinical:'44F • Sudden dyspnea + pleuritic pain • Recent long-haul flight • HR 112 • SpO2 90%',
    params:mkP({'I':{s:[-.35,.225,.014]},'III':{q:[-.20,.175,.012],r:[.5,.20,.010],t:[-.20,.38,.04]},'V1':{t:[-.12,.38,.035]},'V2':{t:[-.10,.38,.035]},'V3':{t:[-.08,.38,.035]}},{cyc:0.55}),
    explain:[
      {leads:['I'],seg:'qrs',color:'#1565c0',note:'A prominent S wave in lead I.'},
      {leads:['III'],seg:'t',color:'#6a1b9a',note:'A Q wave and inverted T in lead III (with sinus tachycardia) complete the S1Q3T3 pattern of acute right heart strain. Remember: the single most common ECG finding in PE is just sinus tachycardia, and S1Q3T3 is neither sensitive nor specific.'},
    ],
    summary:'**Case Complete: Pulmonary Embolism (S1Q3T3)**\n\n• Sinus tachycardia + S wave in I, Q wave and T inversion in III\n• Often with right precordial (V1-V3) T inversions - acute RV strain\n• The classic S1Q3T3 is neither sensitive nor specific; sinus tach is the most common finding\n\nPearl: ** Do not wait for S1Q3T3 to think PE. Any unexplained sinus tachycardia in a dyspneic, hypoxic patient with risk factors earns a PE workup.',
    steps:[
      {prompt:'44-year-old, sudden dyspnea and pleuritic pain after a long flight, HR 112, hypoxic. Rate and rhythm first.',
        check:function(i){var l=i.toLowerCase();return/(11[0-9]|fast|tach)/.test(l)&&/sinus|regular/.test(l)?'y':/tach|112|sinus/.test(l)?'p':'n'},
        y:'Sinus tachycardia - the most common ECG finding in PE.',p:'Rate AND rhythm.',n:'Regular, over 100, with a P before each QRS.',give:'Sinus tachycardia, about 112.'},
      {prompt:'Look at I and III. Any S1Q3T3?',
        check:function(i){var l=i.toLowerCase();return(/s.?wave.*i\b|s in (lead )?i\b|s1/.test(l)&&/q.?3|q in iii|q wave.*iii|t.*iii|invert.*iii|t3/.test(l))||/s1q3t3/.test(l)?'y':/s wave|q wave|invert|strain/.test(l)?'p':'n'},
        y:'S in I, Q and inverted T in III - S1Q3T3.',p:'Look for an S in I and a Q + inverted T in III.',n:'S wave in lead I, Q wave and T inversion in lead III = S1Q3T3.',give:'S1Q3T3 - S in I, Q and T inversion in III.'},
      {prompt:'Diagnosis - and how much weight does S1Q3T3 carry?',
        check:function(i){var l=i.toLowerCase();return/(pe|pulmonary embol)/.test(l)?'y':'n'},
        y:'PE - but note S1Q3T3 is neither sensitive nor specific; sinus tach is the more common clue.\n\nWell reasoned.',n:'Sudden dyspnea + hypoxia + risk factors + sinus tach = ?',give:'Pulmonary embolism (S1Q3T3 supports it but is not required).'},
    ],
  },
  {
    title:'Case 40',difficulty:'medium',
    dx:/flutter/i,dxLabel:'Atrial flutter (4:1)',
    clinical:'70M • On a beta blocker • Palpitations • Regular ~75 • BP 124/76',
    params:mkP({},{noP:true,flutter:true,cyc:0.8}),
    explain:[
      {leads:['II','III','aVF'],seg:'p',color:'#2e7d32',note:'A continuous sawtooth of flutter waves at about 300/min sits on the baseline. Here the AV node conducts only every fourth wave (4:1), giving a regular ventricular rate around 75 - flutter is easy to miss when it is well rate-controlled.'},
    ],
    summary:'**Case Complete: Atrial Flutter with 4:1 conduction**\n\n• Sawtooth F waves ~300/min; 4:1 conduction gives a ventricular rate ~75\n• Well-controlled flutter hides in a normal-looking rate - hunt for the F waves\n• Difficult to rate-control long-term; cardioversion/ablation are definitive\n\nPearl: ** A regular ventricular rate that is an even fraction of 300 (150, 100, 75, 60) should make you look for flutter waves.',
    steps:[
      {prompt:'70-year-old on a beta blocker, palpitations, regular rate about 75. Look at the baseline - flat, or something repeating?',
        check:function(i){return/sawtooth|flutter|f wave|saw.?tooth|repeat|undulat/.test(i.toLowerCase())?'y':/no p|wave/.test(i.toLowerCase())?'p':'n'},
        y:'Sawtooth flutter waves under a controlled ventricular rate.',p:'The baseline is not flat - what pattern is on it?',n:'Look for a continuous saw-tooth atrial pattern beneath the QRSs.',give:'Sawtooth flutter waves at ~300/min.'},
      {prompt:'The atrial rate is ~300 and the ventricular rate ~75. What is the conduction ratio, and the diagnosis?',
        check:function(i){var l=i.toLowerCase();return/flutter/.test(l)&&/4.?:?.?1|4 to 1/.test(l)?'y':/flutter/.test(l)?'p':'n'},
        y:'Atrial flutter with 4:1 conduction (300/4 = 75).\n\nGood - well-controlled flutter is easy to miss.',p:'300 atrial over 75 ventricular = every ___ wave conducts.',n:'300 / 75 = 4, so 4:1 flutter.',give:'Atrial flutter with 4:1 AV conduction.'},
    ],
  },
  {
    title:'Case 41',difficulty:'hard',
    dx:/aivr|accelerated idioventric|idioventric/i,dxLabel:'Accelerated idioventricular rhythm',
    clinical:'60M • 1 hour after successful PCI for inferior STEMI • HR 85 • Wide QRS, no P • Hemodynamically fine',
    params:mkP({
      'I':{p:[0,.10,.01],q:[0,.06,.001],r:[.7,.14,.05],s:[-.35,.26,.06],t:[-.15,.34,.03]},
      'II':{p:[0,.10,.01],q:[0,.06,.001],r:[-.55,.14,.05],s:[.30,.26,.055],t:[.10,.34,.03]},
      'III':{p:[0,.10,.01],q:[0,.06,.001],r:[-.60,.14,.05],s:[.28,.26,.055],t:[.10,.34,.03]},
      'aVR':{p:[0,.10,.01],q:[0,.06,.001],r:[.5,.14,.05],s:[-.2,.26,.05],t:[0,.34,.02]},
      'aVL':{p:[0,.10,.01],q:[0,.06,.001],r:[.4,.14,.045],s:[-.2,.26,.05],t:[-.1,.34,.03]},
      'aVF':{p:[0,.10,.01],q:[0,.06,.001],r:[-.55,.14,.05],s:[.28,.26,.055],t:[.10,.34,.03]},
      'V1':{p:[0,.10,.01],q:[0,.06,.001],r:[.75,.14,.05],s:[-.3,.26,.05],t:[-.12,.34,.03]},
      'V2':{p:[0,.10,.01],q:[0,.06,.001],r:[.8,.14,.05],s:[-.35,.26,.055],t:[-.10,.34,.03]},
      'V3':{p:[0,.10,.01],q:[0,.06,.001],r:[.7,.14,.05],s:[-.4,.26,.055],t:[.10,.34,.03]},
      'V4':{p:[0,.10,.01],q:[0,.06,.001],r:[.6,.14,.05],s:[-.45,.26,.055],t:[.12,.34,.03]},
      'V5':{p:[0,.10,.01],q:[0,.06,.001],r:[.55,.14,.05],s:[-.5,.26,.055],t:[.12,.34,.03]},
      'V6':{p:[0,.10,.01],q:[0,.06,.001],r:[.5,.14,.05],s:[-.55,.26,.055],t:[.12,.34,.03]},
    },{noP:true,cyc:0.7}),
    explain:[
      {leads:['II'],seg:'qrs',color:'#c62828',note:'A wide QRS with no preceding P at a rate of about 85 - faster than a ventricular escape (< 40) but slower than VT (> 120). That intermediate-rate wide rhythm, appearing just after reperfusion, is accelerated idioventricular rhythm.'},
    ],
    summary:'**Case Complete: Accelerated Idioventricular Rhythm (AIVR)**\n\n• Wide QRS, no P, rate ~40-120 (here ~85)\n• Classic reperfusion arrhythmia after a successful PCI\n• Usually benign and self-limited - do NOT suppress it\n\nPearl: ** A wide rhythm too fast to be an escape but too slow to be VT, right after reperfusion, is AIVR - a good sign, not an emergency.',
    steps:[
      {prompt:'60-year-old, one hour post-PCI for an inferior STEMI, now hemodynamically fine. Rate and QRS width.',
        check:function(i){var l=i.toLowerCase();return/(8[0-9]|7[0-9]|9[0-9])/.test(l)&&/wide|broad/.test(l)?'y':/wide|broad|85/.test(l)?'p':'n'},
        y:'Wide QRS at about 85.',p:'Rate AND QRS width.',n:'Wide complexes, rate in the 80s.',give:'Wide QRS, about 85.'},
      {prompt:'Any P waves? And is this fast enough to be VT?',
        check:function(i){var l=i.toLowerCase();return/no p/.test(l)&&/(no|not).*(vt|tach)|too slow|below/.test(l)?'y':/no p|slow/.test(l)?'p':'n'},
        y:'No P, and at 85 it is too slow for VT.',p:'No P - and VT is usually > 120. Is 85 in the VT range?',n:'No P waves; and 85 is below the VT range (> 120).',give:'No P waves, and too slow (85) to be VT.'},
      {prompt:'Diagnosis - and how do you treat it?',
        check:function(i){var l=i.toLowerCase();return/(aivr|idioventric)/.test(l)?'y':/reperfusion|observe|benign/.test(l)?'p':'n'},
        y:'AIVR - a benign reperfusion rhythm. Observe, do not suppress.\n\nExcellent.',p:'Wide, no P, rate 40-120, post-reperfusion = ?',n:'That rhythm is accelerated idioventricular rhythm - usually just observed.',give:'Accelerated idioventricular rhythm - observe, do not suppress.'},
    ],
  },
  {
    title:'Case 42',difficulty:'medium',
    dx:/atrial tach|\bat\b|ectopic atrial/i,dxLabel:'Atrial tachycardia',
    clinical:'55F • Palpitations • Regular ~160 • An abnormal P precedes every QRS • BP 118/72',
    params:mkP({'II':{p:[.12,.055,.02]},'III':{p:[.07,.055,.02]},'aVF':{p:[.09,.055,.02]}},{cyc:0.375}),
    explain:[
      {leads:['II'],seg:'p',color:'#2e7d32',note:'A regular narrow tachycardia around 160 - but unlike AVNRT there IS a visible P before each QRS, just an abnormally shaped one from an ectopic atrial focus. A single, consistent P morphology (unlike MAT) with a fast regular rate is atrial tachycardia.'},
    ],
    summary:'**Case Complete: Atrial Tachycardia**\n\n• Regular, narrow, ~150-200, with a visible but abnormal P before each QRS\n• Single ectopic focus (one P morphology) - contrast MAT (>= 3 morphologies)\n• Contrast AVNRT (P buried in QRS)\n\nPearl: ** Regular narrow tachycardia with a visible abnormal P = atrial tachycardia; no visible P = AVNRT; multiple P shapes = MAT.',
    steps:[
      {prompt:'55-year-old, regular narrow tachycardia around 160. Rate and regularity.',
        check:function(i){var l=i.toLowerCase();return/(1[5-9][0-9]|fast|tach)/.test(l)&&/regular/.test(l)?'y':/regular|160/.test(l)?'p':'n'},
        y:'Regular and fast, about 160.',p:'Rate AND regularity.',n:'Regular R-R, about 160.',give:'Regular, narrow, about 160.'},
      {prompt:'Is there a P before each QRS, and does it look normal?',
        check:function(i){var l=i.toLowerCase();return/(p before|yes|visible p)/.test(l)&&/(abnormal|different|ectopic|odd|not normal)/.test(l)?'y':/p wave|p before/.test(l)?'p':'n'},
        y:'Yes - a visible but abnormal P before each QRS.',p:'There is a P - is it a normal upright sinus P, or an abnormal one?',n:'Unlike AVNRT, a P is visible - but its shape is abnormal (ectopic focus).',give:'Yes, a visible but abnormally-shaped P precedes each QRS.'},
      {prompt:'Diagnosis - and how does it differ from AVNRT and MAT?',
        check:function(i){var l=i.toLowerCase();return/atrial tach|ectopic atrial/.test(l)?'y':/svt|atrial/.test(l)?'p':'n'},
        y:'Atrial tachycardia - one abnormal P morphology (vs buried in AVNRT, vs >= 3 shapes in MAT).\n\nGood.',p:'Regular, visible abnormal P, single morphology = ?',n:'Visible single-morphology abnormal P + regular fast = atrial tachycardia.',give:'Atrial tachycardia.'},
    ],
  },
  {
    title:'Case 43',difficulty:'hard',
    dx:/hypercalc|short qt|high calcium/i,dxLabel:'Hypercalcemia (short QT)',
    clinical:'64F • Metastatic cancer • Confusion, constipation, polyuria • Ca 3.4 mmol/L • HR 72',
    params:mkP({},{t:[.26,.30,.045]}),
    explain:[
      {leads:['V3','V4'],seg:'st',color:'#e65100',note:'The ST segment is abbreviated so the T wave sits close to the QRS - a short QT interval. In this clinical setting (malignancy, confusion, constipation), that points to hypercalcemia.'},
    ],
    summary:'**Case Complete: Hypercalcemia (short QT)**\n\n• Short QT interval (abbreviated ST segment)\n• Clinical clues: malignancy, confusion, constipation, polyuria, stones\n• Mirror of hypocalcemia, which prolongs the QT via a long ST\n\nPearl: ** Calcium moves the QT: high calcium shortens it (short ST), low calcium lengthens it (long ST).',
    steps:[
      {prompt:'64-year-old with malignancy, confusion and constipation, Ca 3.4. Look at the QT - long or short?',
        check:function(i){return/short|abbrev|small|close/.test(i.toLowerCase())?'y':/long|prolong/.test(i.toLowerCase())?'p':'n'},
        y:'Short - the T wave is pulled in close to the QRS.',p:'Is the T close to or far from the QRS?',n:'The ST segment is abbreviated, so the QT is short.',give:'A short QT interval.'},
      {prompt:'Which electrolyte abnormality shortens the QT, and does it fit her presentation?',
        check:function(i){var l=i.toLowerCase();return/(hypercalc|calcium|ca)/.test(l)?'y':'n'},
        y:'Hypercalcemia - and the confusion, constipation, and cancer all fit.\n\nWell reasoned.',n:'Short QT + malignancy + confusion/constipation = high ___.',give:'Hypercalcemia.'},
    ],
  },
  {
    title:'Case 44',difficulty:'hard',
    dx:/low voltage|effusion|tamponade|electrical alternans/i,dxLabel:'Low voltage (pericardial effusion)',
    clinical:'55M • Metastatic cancer • Progressive dyspnea, JVD, muffled heart sounds • HR 108 • BP 96/70',
    params:(function(){var s=0.42,o={};LEADS.forEach(function(l){var n=NRM[l];o[l]={p:[n.p[0]*s,n.p[1],n.p[2]],q:[n.q[0]*s,n.q[1],n.q[2]],r:[n.r[0]*s,n.r[1],n.r[2]],s:[n.s[0]*s,n.s[1],n.s[2]],t:[n.t[0]*s,n.t[1],n.t[2]]};});return mkP(o,{cyc:0.56});})(),
    explain:[
      {leads:['II','V3','V5'],seg:'qrs',color:'#c62828',note:'The QRS voltages are globally small (low voltage) and the rate is fast. In a patient with cancer, dyspnea, JVD, and muffled heart sounds, small complexes point to a large pericardial effusion, with tamponade physiology.'},
    ],
    summary:'**Case Complete: Low Voltage (pericardial effusion)**\n\n• Globally small QRS voltages + sinus tachycardia (+/- electrical alternans)\n• With JVD, hypotension, and muffled sounds = tamponade (Beck triad)\n• Effusion insulates the electrical signal, shrinking the complexes\n\nPearl: ** Small complexes + tachycardia + JVD + hypotension = think tamponade. Electrical alternans (beat-to-beat QRS swing) is the swinging heart in fluid.',
    steps:[
      {prompt:'55-year-old with cancer, dyspnea, JVD, muffled heart sounds, BP 96/70. Look at the QRS sizes - normal or small?',
        check:function(i){return/small|low|tiny|reduced|little|attenuat/.test(i.toLowerCase())?'y':'n'},
        y:'Globally small - low voltage.',n:'Compare QRS heights across all leads - are they unusually small?',give:'Globally small QRS complexes - low voltage.'},
      {prompt:'Low voltage + tachycardia + JVD + hypotension + muffled sounds. What is filling the pericardium, and what physiology is this?',
        check:function(i){var l=i.toLowerCase();return/(effusion|tamponade)/.test(l)?'y':/pericard|fluid/.test(l)?'p':'n'},
        y:'A pericardial effusion causing tamponade (Beck triad).',p:'What is around the heart, and what does it cause hemodynamically?',n:'Low voltage + Beck triad = pericardial effusion with tamponade.',give:'A large pericardial effusion causing tamponade.'},
      {prompt:'Diagnosis / finding on the ECG.',
        check:function(i){return/low voltage|effusion|tamponade|alternans/.test(i.toLowerCase())?'y':'n'},
        y:'Low voltage from a pericardial effusion - arrange urgent echo.\n\nSharp.',n:'Name the ECG finding (the small complexes).',give:'Low voltage from a pericardial effusion.'},
    ],
  },
  {
    title:'Case 45',difficulty:'hard',
    dx:/brugada/i,dxLabel:'Brugada pattern (type 1)',
    clinical:'38M • Syncope while sleeping • Family history of sudden cardiac death • HR 74',
    params:mkP({'V1':{r:[.2,.195,.006],rPrime:[.5,.235,.02],stE:.28,t:[-.2,.36,.05]},'V2':{r:[.2,.195,.006],rPrime:[.45,.235,.02],stE:.30,t:[-.22,.36,.05]}}),
    explain:[
      {leads:['V1','V2'],seg:'st',color:'#e65100',note:'Coved (downsloping) ST elevation of >= 2 mm in V1-V2 descending into an inverted T wave - the Type 1 Brugada pattern. With syncope and a family history of sudden death, this is high arrhythmic risk.'},
    ],
    summary:'**Case Complete: Brugada Pattern (Type 1)**\n\n• Coved ST elevation >= 2 mm in V1-V2 with an inverted T (the coved morphology)\n• A channelopathy; risk of polymorphic VT / VF and sudden death\n• Syncope or family history of SCD raises the stakes - EP referral, consider ICD\n\nPearl: ** Coved ST elevation in the right precordial leads with syncope or a family history of sudden death is Brugada until proven otherwise.',
    steps:[
      {prompt:'38-year-old, syncope at night, family history of sudden death. Look at V1-V2 - describe the ST segment.',
        check:function(i){var l=i.toLowerCase();return/(coved|elevat|downslop|shark)/.test(l)&&/(v1|v2)/.test(l)?'y':/elevat|coved/.test(l)?'p':'n'},
        y:'Coved ST elevation in V1-V2.',p:'Which leads, and what shape is the ST?',n:'V1-V2 show downsloping (coved) ST elevation into an inverted T.',give:'Coved ST elevation in V1-V2.'},
      {prompt:'Diagnosis, and why does the history matter?',
        check:function(i){var l=i.toLowerCase();return/brugada/.test(l)?'y':'n'},
        y:'Type 1 Brugada - syncope plus a family history of SCD marks high arrhythmic risk.\n\nExcellent.',n:'Coved right precordial STE + syncope + family SCD = ?',give:'Type 1 Brugada pattern.'},
      {prompt:'Next step for risk?',
        check:function(i){var l=i.toLowerCase();return/(ep|electrophys|icd|defibrill|cardiolog|refer)/.test(l)?'y':'n'},
        y:'EP referral and ICD consideration.\n\nGood.',n:'High arrhythmic risk with syncope - who do you refer to, and what device is considered?',give:'EP referral; consider an ICD.'},
    ],
  },
  {
    title:'Case 46',difficulty:'hard',
    dx:/digoxin|dig effect|dig\b|digitalis/i,dxLabel:'Digoxin effect',
    clinical:'77F • On digoxin for rate control • Routine ECG • Asymptomatic • HR 70',
    params:mkP({'V5':{stD:-.11},'V6':{stD:-.11},'II':{stD:-.08},'I':{stD:-.07}}),
    explain:[
      {leads:['V5','V6'],seg:'st',color:'#1565c0',note:'A sagging, scooped ST depression (the Salvador Dali moustache) in the lateral leads. This is the digoxin EFFECT - an expected finding on the drug - not the same as digoxin toxicity, which is a clinical and arrhythmic diagnosis.'},
    ],
    summary:'**Case Complete: Digoxin Effect**\n\n• Sagging scooped ST depression (Salvador Dali sign), often lateral\n• +/- shortened QT, T-wave changes - all the EFFECT of therapeutic digoxin\n• Digoxin TOXICITY is separate: nausea, visual changes, and arrhythmias (classically PAT with block, bidirectional VT)\n\nPearl: ** Digoxin EFFECT (scooped ST) is expected on the drug; digoxin TOXICITY is a clinical/arrhythmic diagnosis - do not confuse the two.',
    steps:[
      {prompt:'77-year-old on digoxin, asymptomatic. Look at the lateral ST segments - what shape are they?',
        check:function(i){var l=i.toLowerCase();return/(sag|scoop|down|depress|curved|dali)/.test(l)?'y':'n'},
        y:'Sagging, scooped ST depression.',n:'Look at V5-V6 - the ST sags in a curved, scooped shape.',give:'Sagging, scooped ST depression.'},
      {prompt:'Is this the digoxin EFFECT or digoxin TOXICITY?',
        check:function(i){var l=i.toLowerCase();return/effect/.test(l)?'y':/toxic/.test(l)?'p':'n'},
        y:'The effect - an expected finding, not toxicity.',p:'Scooped ST on a therapeutic dose - effect or toxicity?',n:'This ST change is the expected drug EFFECT; toxicity is a separate clinical/arrhythmic picture.',give:'The digoxin effect (not toxicity).'},
      {prompt:'Diagnosis.',
        check:function(i){return/dig(oxin)? effect|digitalis effect|dig effect/.test(i.toLowerCase())?'y':/digoxin|digitalis/.test(i.toLowerCase())?'p':'n'},
        y:'Digoxin effect - document it and leave it be.\n\nGood.',p:'Name it precisely (effect vs toxicity).',n:'Scooped ST on digoxin = digoxin effect.',give:'Digoxin effect.'},
    ],
  },
  {
    title:'Case 47',difficulty:'medium',
    dx:/inferolateral|(inferior.{0,15}lateral)|(lateral.{0,15}inferior)/i,dxLabel:'Inferolateral STEMI',
    clinical:'69M • Crushing chest pain • Diaphoretic • HR 78 • BP 128/82',
    params:mkP({'II':{stE:.24},'III':{stE:.28},'aVF':{stE:.26},'V5':{stE:.20},'V6':{stE:.18},'I':{stD:-.08},'aVL':{stD:-.12}}),
    explain:[
      {leads:['II','III','aVF'],seg:'st',color:'#e65100',note:'ST elevation in the inferior leads (II, III, aVF).'},
      {leads:['V5','V6'],seg:'st',color:'#e65100',note:'ST elevation extends into the low-lateral leads V5-V6 - an inferolateral STEMI, typically a dominant RCA or circumflex.'},
    ],
    summary:'**Case Complete: Inferolateral STEMI**\n\n• ST elevation inferiorly (II, III, aVF) AND laterally (V5-V6)\n• Reciprocal depression in I/aVL\n• Culprit: dominant RCA or circumflex\n• Action: cath lab NOW\n\nPearl: ** When inferior elevation spills into V5-V6, name it inferolateral - a larger territory than inferior alone.',
    steps:[
      {prompt:'69-year-old, crushing chest pain, diaphoretic. Which leads show ST elevation?',
        check:function(i){var l=i.toLowerCase();return/elevat/.test(l)&&/(ii|iii|avf|v5|v6|inferior|lateral)/.test(l)?'y':/elevat/.test(l)?'p':'n'},
        y:'Elevation inferiorly and laterally.',p:'Which leads specifically?',n:'Check II/III/aVF and V5/V6.',give:'ST elevation in II, III, aVF and V5-V6.'},
      {prompt:'Name the territory (it spans two) and the likely artery.',
        check:function(i){var l=i.toLowerCase();return/inferolateral|(inferior.*lateral)|(lateral.*inferior)/.test(l)&&/(rca|circumflex|cx)/.test(l)?'y':/inferolateral|inferior|lateral|rca|circumflex/.test(l)?'p':'n'},
        y:'Inferolateral - dominant RCA or circumflex. Cath lab now.\n\nGood.',p:'Inferior + lateral = one word; artery = RCA or circumflex.',n:'II/III/aVF + V5/V6 = inferolateral, RCA/circumflex.',give:'Inferolateral STEMI - RCA or circumflex - cath lab immediately.'},
    ],
  },
  {
    title:'Case 48',difficulty:'medium',
    dx:/anteroseptal|(anterior.{0,15}septal)|(septal.{0,15}anterior)/i,dxLabel:'Anteroseptal STEMI',
    clinical:'58M • Chest pain 40 min • Smoker • HR 82 • BP 138/86',
    params:mkP({'V1':{stE:.28},'V2':{stE:.34,t:[.55,.36,.05]},'V3':{stE:.30,t:[.5,.36,.05]},'II':{stD:-.08},'aVF':{stD:-.08}}),
    explain:[
      {leads:['V1','V2','V3'],seg:'st',color:'#e65100',note:'ST elevation spanning the septal (V1-V2) and anterior (V3) leads - an anteroseptal STEMI. The culprit is the LAD.'},
    ],
    summary:'**Case Complete: Anteroseptal STEMI**\n\n• ST elevation V1-V3 (septal + anterior)\n• Culprit: LAD\n• Reciprocal inferior depression may accompany\n• Action: cath lab NOW\n\nPearl: ** V1-V2 septal, V3-V4 anterior - elevation across V1-V3 is anteroseptal, an LAD occlusion.',
    steps:[
      {prompt:'58-year-old smoker, chest pain 40 minutes. Which leads are elevated?',
        check:function(i){var l=i.toLowerCase();return/elevat/.test(l)&&/(v1|v2|v3|septal|anterior)/.test(l)?'y':/elevat/.test(l)?'p':'n'},
        y:'Elevation in V1-V3.',p:'Which leads specifically?',n:'Look at V1, V2, V3 - compare each ST to baseline.',give:'ST elevation in V1-V3.'},
      {prompt:'Name the territory and the artery.',
        check:function(i){var l=i.toLowerCase();return/anteroseptal|(anterior.*septal)|(septal.*anterior)/.test(l)&&/lad/.test(l)?'y':/anteroseptal|septal|anterior|lad/.test(l)?'p':'n'},
        y:'Anteroseptal STEMI - LAD. Cath lab now.\n\nGood.',p:'Septal + anterior = one word; artery = ?',n:'V1-V3 = anteroseptal = LAD.',give:'Anteroseptal STEMI - LAD - cath lab immediately.'},
    ],
  },
  {
    title:'Case 49',difficulty:'easy',
    dx:/sinus arrhythmia|respiratory|normal variant/i,dxLabel:'Sinus arrhythmia',
    clinical:'16M • Athletic pre-participation screening • Asymptomatic • R-R varies with breathing • HR 60-75',
    params:mkP({},{irregular:true}),
    explain:[
      {leads:['II'],seg:'p',color:'#2e7d32',note:'There is a normal upright P before every QRS with a constant PR - the mechanism is sinus - but the R-R interval varies (phasic with respiration). That benign variation is sinus arrhythmia, common in the young and healthy.'},
    ],
    summary:'**Case Complete: Sinus Arrhythmia**\n\n• Sinus mechanism (P before every QRS, constant PR) with beat-to-beat R-R variation\n• Phasic with respiration (speeds up on inspiration); a normal finding, especially in the young\n• Distinguish from pathologic irregularity (AFib has no P; MAT has multiple P shapes)\n\nPearl: ** Irregular but with a normal P before every QRS and a constant PR = benign sinus arrhythmia, not a pathologic rhythm.',
    steps:[
      {prompt:'16-year-old, athletic screening, asymptomatic. The R-R interval is irregular. Regular or irregular?',
        check:function(i){return/irregular/.test(i.toLowerCase())?'y':'n'},
        y:'Irregular - but read on before you worry.',n:'Compare R-R intervals - even or varying?',give:'Irregular R-R.'},
      {prompt:'Is there a normal upright P before every QRS, with a constant PR?',
        check:function(i){var l=i.toLowerCase();return/(yes|every|p before|sinus)/.test(l)&&/(constant|same|fixed|normal)/.test(l)?'y':/p before|sinus|yes/.test(l)?'p':'n'},
        y:'Yes - normal P, constant PR. So the mechanism is sinus.',p:'A normal P before each QRS? And is the PR constant?',n:'Unlike AFib, there IS a normal P before each QRS with a constant PR.',give:'Yes - a normal P before every QRS with a constant PR.'},
      {prompt:'Diagnosis - and is it benign?',
        check:function(i){var l=i.toLowerCase();return/sinus arrhythmia/.test(l)?'y':/benign|normal|variant/.test(l)?'p':'n'},
        y:'Sinus arrhythmia - a benign, respiratory-phasic variant. No workup needed.\n\nGood judgment.',p:'Irregular + normal sinus P + constant PR = ?',n:'Benign R-R variation with sinus P = sinus arrhythmia.',give:'Sinus arrhythmia (benign).'},
    ],
  },
  {
    title:'Case 50',difficulty:'hard',
    dx:/inferior.*(block|chb|complete|dissociat)|(complete|third|chb|block|dissociat).*inferior/i,dxLabel:'Inferior STEMI with complete heart block',
    clinical:'72M • Chest pain + syncope • HR 38, regular • Diaphoretic • BP 88/54',
    params:mkP({'II':{stE:.28},'III':{stE:.34},'aVF':{stE:.30},'I':{stD:-.12},'aVL':{stD:-.18}},{cyc:1.5,pCyc:0.75}),
    explain:[
      {leads:['II','III','aVF'],seg:'st',color:'#e65100',note:'ST elevation in the inferior leads (II, III, aVF) - an inferior STEMI, RCA territory.'},
      {leads:['II'],seg:'p',color:'#2e7d32',note:'The P waves march out independently of the slow QRS (AV dissociation) - complete heart block. The RCA supplies the AV node, so inferior MI and high-grade block travel together.'},
    ],
    summary:'**Case Complete: Inferior STEMI with Complete Heart Block**\n\n• Inferior ST elevation (II, III, aVF) + reciprocal I/aVL depression\n• AV dissociation with a slow ventricular escape - complete heart block\n• The RCA feeds both the inferior wall and the AV node\n• Action: cath lab; atropine/transcutaneous pacing as a bridge for the bradycardia\n\nPearl: ** Inferior STEMI + bradycardia/AV block is a classic pairing - reperfusing the RCA often restores conduction.',
    steps:[
      {prompt:'72-year-old, chest pain and syncope, HR 38. First look at the ST segments - any elevation?',
        check:function(i){var l=i.toLowerCase();return/elevat/.test(l)&&/(ii|iii|avf|inferior)/.test(l)?'y':/elevat/.test(l)?'p':'n'},
        y:'Inferior ST elevation.',p:'Which leads are elevated?',n:'Check II, III, aVF against baseline.',give:'ST elevation in II, III, aVF - inferior.'},
      {prompt:'The rate is 38. Look at the P waves and the QRS - are they related?',
        check:function(i){var l=i.toLowerCase();return/(dissociat|independent|march|unrelated|complete|third)/.test(l)?'y':/no relation|separate|block/.test(l)?'p':'n'},
        y:'They are dissociated - independent P and QRS = complete heart block.',p:'Do the P waves and QRS complexes track together, or ignore each other?',n:'Map the P waves and the QRS - here they are independent (AV dissociation).',give:'The P waves and QRS are dissociated - complete heart block.'},
      {prompt:'Put it together - full diagnosis, and why do these two go together?',
        check:function(i){var l=i.toLowerCase();return/inferior/.test(l)&&/(block|chb|complete|dissociat)/.test(l)?'y':/inferior|block|complete/.test(l)?'p':'n'},
        y:'Inferior STEMI with complete heart block - the RCA feeds both the inferior wall and the AV node. Cath lab, and pace/atropine as a bridge.\n\nExcellent.',p:'Combine the two findings - and recall what the RCA supplies.',n:'Inferior STEMI + AV dissociation = inferior STEMI with complete heart block (RCA supplies the AV node).',give:'Inferior STEMI with complete heart block - reperfuse the RCA; pace/atropine as a bridge.'},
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