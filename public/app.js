/*
 * Bol Slip - app.js
 * The conversation engine. One rule: the app NEVER guesses. It asks one question at a time,
 * reads every answer back, and only writes it on the slip after the person says "yes".
 *
 * Input can come from: the microphone (browser speech recognition), the typed box, or the demo script.
 * All three call handle(text), so the same logic runs whichever one the judge uses.
 */
(() => {
  'use strict';
  const P = window.Parser;
  const $ = (id) => document.getElementById(id);

  const FIELDS = ['name', 'branch', 'account', 'amount', 'mobile'];
  const LANG_CODE = { en: 'en-IN', hi: 'hi-IN', te: 'te-IN' };
  const LANG_NAME = { en: 'English', hi: 'Hindi', te: 'Telugu' };
  const LARGE_AMOUNT = 10000; // above this the app asks "yes" twice
  const AI_FIELDS = ['name', 'branch', 'amount']; // account and mobile numbers are never sent to any AI service

  // ---------- what the app says (English, Hindi, Telugu) ----------
  const STR = {
    en: {
      greet: 'Hello! I will help you fill your bank withdrawal slip. Just speak.',
      ask: {
        name: 'What is your name, as in the bank account?',
        branch: 'Which bank branch?',
        account: 'Please say your account number.',
        amount: 'How much money do you want to withdraw?',
        mobile: 'Please say your mobile number.',
      },
      heard: (v) => `I heard ${v}. Is that right?`,
      amount: (n) => `You want to withdraw ${P.amountWords(n)}, that is ${n.toLocaleString('en-IN')} rupees. Is that correct?`,
      amountSpeak: (n) => P.amountWords(n),
      large: 'That is a large amount. Please say yes again to be sure.',
      retry: 'I could not hear you clearly. Please say it again, closer to the phone.',
      lowconf: 'I may have misheard. ',
      badAccount: 'An account number has 11 to 16 digits. Please say it again.',
      badMobile: 'A mobile number has 10 digits. Please say it again.',
      badAmount: 'I did not understand the amount. Please say it again, for example five thousand.',
      unclear: 'I did not catch that.',
      yesno: 'Please say yes or no.',
      done: (name, amt) => `Your slip is ready, ${name}. ${amt}. Please print it and sign it at the bank. To fix something, say change and the name of the field.`,
      reviewHint: 'To fix something, say change and the name of the field, or press print.',
    },
    hi: {
      greet: 'नमस्ते! मैं आपका बैंक विड्रॉल स्लिप भरने में मदद करूँगा। बस बोलिए।',
      ask: {
        name: 'बैंक खाते में आपका नाम क्या है?',
        branch: 'आपकी बैंक शाखा कौन सी है?',
        account: 'अपना खाता नंबर बोलिए।',
        amount: 'आप कितने रुपये निकालना चाहते हैं?',
        mobile: 'अपना मोबाइल नंबर बोलिए।',
      },
      heard: (v) => `मैंने सुना: ${v}। क्या यह सही है?`,
      amount: (n) => `आप ${n.toLocaleString('en-IN')} रुपये निकालना चाहते हैं। क्या यह सही है?`,
      amountSpeak: (n) => `${n.toLocaleString('en-IN')} रुपये`,
      large: 'यह बड़ी रकम है। पक्का करने के लिए फिर से हाँ बोलिए।',
      retry: 'मुझे साफ़ सुनाई नहीं दिया। कृपया फोन के पास आकर फिर से बोलिए।',
      lowconf: 'शायद मैंने गलत सुना। ',
      badAccount: 'खाता नंबर 11 से 16 अंकों का होता है। फिर से बोलिए।',
      badMobile: 'मोबाइल नंबर 10 अंकों का होता है। फिर से बोलिए।',
      badAmount: 'मुझे रकम समझ नहीं आई। फिर से बोलिए, जैसे पाँच हज़ार।',
      unclear: 'मैं समझ नहीं पाया।',
      yesno: 'कृपया हाँ या नहीं बोलिए।',
      done: (name, amt) => `${name}, आपका स्लिप तैयार है। ${amt}। इसे प्रिंट करके बैंक में हस्ताक्षर कीजिए। कुछ बदलना हो तो बदलो और उसका नाम बोलिए।`,
      reviewHint: 'कुछ बदलना हो तो बदलो और उसका नाम बोलिए, या प्रिंट दबाइए।',
    },
    te: {
      greet: 'నమస్కారం! మీ బ్యాంక్ విత్‌డ్రావల్ స్లిప్ నింపడానికి నేను సహాయం చేస్తాను. కేవలం మాట్లాడండి.',
      ask: {
        name: 'బ్యాంక్ ఖాతాలో మీ పేరు ఏమిటి?',
        branch: 'మీ బ్యాంక్ బ్రాంచ్ ఏది?',
        account: 'మీ ఖాతా నంబర్ చెప్పండి.',
        amount: 'మీరు ఎంత డబ్బు తీసుకోవాలనుకుంటున్నారు?',
        mobile: 'మీ మొబైల్ నంబర్ చెప్పండి.',
      },
      heard: (v) => `నేను విన్నది: ${v}. ఇది సరైనదేనా?`,
      amount: (n) => `మీరు ${n.toLocaleString('en-IN')} రూపాయలు తీసుకోవాలనుకుంటున్నారు. సరైనదేనా?`,
      amountSpeak: (n) => `${n.toLocaleString('en-IN')} రూపాయలు`,
      large: 'ఇది పెద్ద మొత్తం. నిర్ధారించడానికి మళ్ళీ అవును అనండి.',
      retry: 'నాకు స్పష్టంగా వినిపించలేదు. ఫోన్‌కు దగ్గరగా వచ్చి మళ్ళీ చెప్పండి.',
      lowconf: 'నేను తప్పుగా విని ఉండవచ్చు. ',
      badAccount: 'ఖాతా నంబర్ 11 నుండి 16 అంకెలు ఉండాలి. మళ్ళీ చెప్పండి.',
      badMobile: 'మొబైల్ నంబర్ 10 అంకెలు ఉండాలి. మళ్ళీ చెప్పండి.',
      badAmount: 'మొత్తం అర్థం కాలేదు. మళ్ళీ చెప్పండి, ఉదాహరణకు ఐదు వేలు.',
      unclear: 'నాకు అర్థం కాలేదు.',
      yesno: 'దయచేసి అవును లేదా కాదు అనండి.',
      done: (name, amt) => `${name}, మీ స్లిప్ సిద్ధంగా ఉంది. ${amt}. దీన్ని ప్రింట్ చేసి బ్యాంకులో సంతకం చేయండి. ఏదైనా మార్చాలంటే మార్చు అని దాని పేరు చెప్పండి.`,
      reviewHint: 'ఏదైనా మార్చాలంటే మార్చు అని దాని పేరు చెప్పండి, లేదా ప్రింట్ నొక్కండి.',
    },
  };
  const S = () => STR[state.lang];

  // ---------- state ----------
  const state = {
    lang: 'en', mode: 'idle', // idle | ask | confirm | confirmLarge | review
    cur: null, pending: null, fields: {},
    fails: 0, sound: true, demo: false, demoQueue: [], llm: false,
    gen: 0, // bumps on every restart so old async callbacks do nothing
    listening: false,
    paused: false, // true after the person presses Stop
  };

  // ---------- small UI helpers ----------
  const STATUS_TEXT = { idle: 'Ready', listening: 'Listening', thinking: 'Thinking', speaking: 'Speaking' };
  function setStatus(s) {
    const el = $('status');
    el.dataset.state = s;
    el.textContent = STATUS_TEXT[s];
    $('mic').dataset.state = s;
    $('mic-label').textContent = s === 'listening' ? 'Listening' : state.paused ? 'Resume' : state.mode === 'idle' ? 'Start' : 'Speak';
    $('stop').hidden = state.mode === 'idle' || state.paused;
  }
  const caption = (who, text) => { $(who === 'app' ? 'cap-app' : 'cap-you').textContent = text || '\u00A0'; };
  function note(msg, bad) {
    const n = $('note');
    n.hidden = !msg;
    n.textContent = msg || '';
    n.classList.toggle('bad', Boolean(bad));
  }

  const display = (f, v) => {
    if (v == null) return '\u00A0';
    if (f === 'account') return v.replace(/(\d{4})(?=\d)/g, '$1 ');
    if (f === 'mobile') return v.length === 10 ? v.slice(0, 5) + ' ' + v.slice(5) : v;
    if (f === 'amount') return P.formatINR(v);
    return v;
  };

  function render() {
    FIELDS.forEach((f) => {
      const row = document.querySelector(`.row[data-field="${f}"]`);
      const confirmed = state.fields[f];
      const showPending = state.cur === f && state.pending != null;
      const v = showPending ? state.pending : confirmed;
      $('v-' + f).textContent = display(f, v);
      row.classList.toggle('filled', confirmed != null && !showPending);
      row.classList.toggle('pending', showPending);
      row.classList.toggle('active', state.cur === f);
    });
    const amt = state.cur === 'amount' && state.pending != null ? state.pending : state.fields.amount;
    $('v-words').textContent = amt ? P.amountWords(amt) : '\u00A0';
    $('done-actions').hidden = state.mode !== 'review';
  }
  function flash(f) {
    const row = document.querySelector(`.row[data-field="${f}"]`);
    row.classList.remove('flash');
    void row.offsetWidth; // restart the animation
    row.classList.add('flash');
  }

  // ---------- speaking ----------
  const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
  let speakId = 0;
  let speakTimer = null;

  function pickVoice(code) {
    if (!synth) return null;
    const voices = synth.getVoices();
    return voices.find((v) => v.lang.replace('_', '-').toLowerCase() === code.toLowerCase()) ||
           voices.find((v) => v.lang.toLowerCase().startsWith(code.slice(0, 2).toLowerCase())) || null;
  }

  function checkVoice() {
    if (!synth) { note('This browser cannot speak. Replies will show as text.'); return; }
    const voices = synth.getVoices();
    if (voices.length && !pickVoice(LANG_CODE[state.lang]) && state.lang !== 'en') {
      note(`This phone has no ${LANG_NAME[state.lang]} voice installed, so replies show as text. Add one in Settings > Text-to-speech.`);
    }
  }

  /** Say something, then run cb when finished. shown = what to display if it differs from what is spoken. */
  function speak(text, cb, shown) {
    const id = ++speakId;
    const g = state.gen;
    clearTimeout(speakTimer);
    caption('app', shown || text);
    const done = (() => {
      let fired = false;
      return () => {
        if (fired) return;
        fired = true;
        clearTimeout(speakTimer);
        if (id !== speakId || g !== state.gen) return; // something newer took over
        if (state.mode !== 'idle' || state.demo) setStatus('idle');
        if (cb) cb();
      };
    })();
    if (!state.sound || !synth) { speakTimer = setTimeout(done, state.demo ? 250 : 500); return; }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANG_CODE[state.lang];
    u.rate = 0.9;
    const voice = pickVoice(u.lang);
    if (voice) u.voice = voice;
    u.onend = done;
    u.onerror = done;
    speakTimer = setTimeout(done, Math.max(2500, text.length * 90)); // some phones never fire onend
    setStatus('speaking');
    synth.speak(u);
  }

  /** Say something, then listen (or feed the next demo line). */
  function say(text, shown) {
    speak(text, afterPrompt, shown);
  }
  function afterPrompt() {
    if (state.demo) demoNext();
    else listen();
  }

  // ---------- listening ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;

  function stopListening() {
    if (rec) {
      rec.onend = null; rec.onresult = null; rec.onerror = null;
      try { rec.abort(); } catch (e) { /* already stopped */ }
      rec = null;
    }
    state.listening = false;
  }
  function cancelAudio() {
    speakId++; // invalidate pending speak callbacks
    clearTimeout(speakTimer);
    if (synth) synth.cancel();
    stopListening();
  }

  function listen() {
    if (state.demo || state.mode === 'idle' || state.paused) return;
    if (!SR) {
      setStatus('idle');
      note('This browser cannot hear speech. Open the app in Chrome, or type below.', true);
      return;
    }
    stopListening();
    const g = state.gen;
    const r = new SR();
    rec = r;
    r.lang = LANG_CODE[state.lang];
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.continuous = false;
    let finalText = '';
    let confidence = 1;
    let heard = false;
    let errorCode = '';
    r.onstart = () => { state.listening = true; setStatus('listening'); };
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) { finalText += res[0].transcript + ' '; confidence = res[0].confidence || 1; heard = true; }
        else interim += res[0].transcript;
      }
      caption('you', (finalText + interim).trim());
    };
    r.onerror = (e) => { errorCode = e.error; };
    r.onend = () => {
      if (rec !== r || g !== state.gen) return;
      rec = null;
      state.listening = false;
      if (errorCode === 'not-allowed' || errorCode === 'service-not-allowed') {
        setStatus('idle');
        note('The microphone is blocked. Tap the lock icon next to the web address, allow Microphone, then reload. Or type below.', true);
        return;
      }
      if (heard && finalText.trim()) handle(finalText.trim(), confidence);
      else noSpeech();
    };
    try { r.start(); } catch (e) { setStatus('idle'); }
  }

  /** Silence or noise: ask again; after two misses show a bigger mic; after three wait for a tap. */
  function noSpeech() {
    state.fails++;
    setStatus('idle');
    if (state.fails >= 2) document.body.classList.add('big');
    const g = state.gen;
    speak(S().retry, () => {
      if (g !== state.gen) return;
      if (state.fails < 3) listen();
      else note('Tap the big mic when you are ready, or type below.');
    });
  }

  // ---------- extracting values ----------
  function rules(field, text) {
    switch (field) {
      case 'name': return P.cleanName(text);
      case 'branch': return P.cleanBranch(text);
      case 'account': { const d = P.parseDigits(text); return d.length >= 11 && d.length <= 16 ? d : null; }
      case 'mobile': { const d = P.normalizeMobile(P.parseDigits(text)); return d.length === 10 ? d : null; }
      case 'amount': return P.parseAmount(text);
      default: return null;
    }
  }
  function validateLLM(field, raw) {
    const s = String(raw || '').trim();
    if (field === 'amount') { const n = parseInt(s.replace(/\D/g, ''), 10); return n > 0 && n < 10000000 ? n : null; }
    if (field === 'account') { const d = s.replace(/\D/g, ''); return d.length >= 11 && d.length <= 16 ? d : null; }
    if (field === 'mobile') { const d = P.normalizeMobile(s.replace(/\D/g, '')); return d.length === 10 ? d : null; }
    return s.length >= 2 && s.length <= 60 ? s : null;
  }
  /** Built-in rules first (free, instant, offline). The AI helper is only a fallback, and only if a key is set. */
  async function extract(field, text) {
    let v = rules(field, text);
    if (v == null && state.llm && AI_FIELDS.includes(field)) {
      try {
        const r = await fetch('/api/extract', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ field, text, lang: LANG_NAME[state.lang] }),
        });
        const j = await r.json();
        if (j && j.value != null) v = validateLLM(field, j.value);
      } catch (e) { /* fall through to null: app keeps working without the helper */ }
    }
    return v;
  }

  // ---------- the conversation ----------
  const groupDigits = (v, size) => v.replace(new RegExp(`(\\d{${size}})(?=\\d)`, 'g'), '$1 ');
  const spell = (grouped) => grouped.split(' ').map((g) => g.split('').join(' ')).join(', ');

  function start() {
    cancelAudio();
    state.gen++;
    state.fields = {}; state.pending = null; state.cur = null; state.fails = 0;
    state.mode = 'ask'; state.paused = false;
    document.body.classList.remove('big');
    note(''); caption('you', ''); render();
    checkVoice();
    speak(S().greet, () => next());
  }

  function next() {
    const missing = FIELDS.find((f) => state.fields[f] == null);
    if (missing) ask(missing); else finish();
  }

  function ask(field) {
    state.cur = field; state.mode = 'ask'; state.pending = null;
    render();
    say(S().ask[field]);
  }

  function propose(field, value, conf) {
    state.pending = value;
    state.mode = 'confirm';
    render();
    let spoken; let shown;
    if (field === 'amount') spoken = S().amount(value);
    else if (field === 'account') { const g = groupDigits(value, 4); spoken = S().heard(spell(g)); shown = S().heard(g); }
    else if (field === 'mobile') { const g = value.slice(0, 5) + ' ' + value.slice(5); spoken = S().heard(spell(g)); shown = S().heard(g); }
    else spoken = S().heard(value);
    const prefix = conf < 0.7 ? S().lowconf : '';
    say(prefix + spoken, shown ? prefix + shown : undefined);
  }

  function accept() {
    const f = state.cur;
    state.fields[f] = state.pending;
    state.pending = null;
    render(); flash(f);
    next();
  }

  function finish() {
    state.mode = 'review'; state.cur = null; state.pending = null;
    render();
    setStatus('idle');
    say(S().done(state.fields.name, S().amountSpeak(state.fields.amount)));
  }

  function invalidMessage(field) {
    if (field === 'account') return S().badAccount;
    if (field === 'mobile') return S().badMobile;
    if (field === 'amount') return S().badAmount;
    return S().unclear + ' ' + S().ask[field];
  }

  async function onAnswer(text, conf) {
    const g = state.gen;
    const field = state.cur;
    const v = await extract(field, text);
    if (g !== state.gen) return;
    if (v == null) { setStatus('idle'); return say(invalidMessage(field)); }
    propose(field, v, conf);
  }

  async function onConfirm(text, conf) {
    const g = state.gen;
    const field = state.cur;
    const yn = P.parseYesNo(text);
    if (yn === 'yes') {
      if (field === 'amount' && state.pending > LARGE_AMOUNT && state.mode === 'confirm') {
        state.mode = 'confirmLarge';
        return say(S().large);
      }
      return accept();
    }
    // "No" or something else. The person may give the corrected value in the same breath ("no, five thousand").
    const textual = field === 'name' || field === 'branch';
    if (!(textual && yn === 'no')) {
      const v = await extract(field, text);
      if (g !== state.gen) return;
      if (v != null && v !== state.pending) { state.mode = 'confirm'; return propose(field, v, 1); }
    }
    if (yn === 'no') return ask(field);
    setStatus('idle');
    say(S().yesno);
  }

  function runCommand(cmd) {
    if (state.mode === 'idle') return;
    if (cmd.type === 'restart') return start();
    if (cmd.type === 'change') return ask(cmd.field);
    if (cmd.type === 'back') {
      const filled = FIELDS.filter((f) => state.fields[f] != null);
      const target = filled.length ? filled[filled.length - 1] : state.cur;
      delete state.fields[target];
      return ask(target);
    }
  }

  async function handle(text, conf = 1) {
    if (state.mode === 'idle' || !text) return;
    if (state.paused) { note('Paused. Press the mic to continue.'); return; }
    if (state.mode === 'ask' && !state.cur) return; // still greeting
    cancelAudio();
    setStatus('thinking');
    state.fails = 0;
    document.body.classList.remove('big');
    note('');
    caption('you', text);
    const cmd = P.detectCommand(text);
    if (cmd) return runCommand(cmd);
    if (state.mode === 'ask') return onAnswer(text, conf);
    if (state.mode === 'confirm' || state.mode === 'confirmLarge') return onConfirm(text, conf);
    setStatus('idle');
    say(S().reviewHint);
  }

  // ---------- demo: a scripted conversation, no mic needed ----------
  const DEMO_LINES = [
    'my name is lakshmi devi', 'yes',
    'kondapur branch', 'yes',
    'nine eight seven six five four three two one zero nine eight', 'yes',
    'fifty thousand rupees',           // the app "mishears" 5,000 as 50,000 ...
    'no, five thousand rupees', 'yes', // ... and the person catches it
    'double nine eight seven six five four three two one', 'yes',
    'change the amount', 'two thousand five hundred', 'yes',
  ];
  function runDemo() {
    setLang('en');
    state.demo = true;
    state.demoQueue = DEMO_LINES.slice();
    start();
  }
  function demoNext() {
    const g = state.gen;
    const line = state.demoQueue.shift();
    if (line === undefined) { state.demo = false; setStatus('idle'); return; }
    setTimeout(() => { if (g === state.gen && state.demo) handle(line, 0.95); }, 1300);
  }

  // ---------- wiring ----------
  function setLang(l) {
    state.lang = l;
    document.querySelectorAll('.lang-btn').forEach((b) => b.classList.toggle('on', b.dataset.lang === l));
    note('');
    checkVoice();
    if (state.cur && !state.paused && (state.mode === 'ask' || state.mode === 'confirm' || state.mode === 'confirmLarge')) { cancelAudio(); ask(state.cur); }
  }

  function leaveDemo() { state.demo = false; state.demoQueue = []; }

  /** Stop: silence the app, stop the mic, cancel anything pending. Nothing speaks again until Resume. */
  function stopAll() {
    if (state.mode === 'idle') return;
    leaveDemo();
    state.gen++;
    cancelAudio();
    state.paused = true;
    setStatus('idle');
    caption('app', 'Paused. Press the mic to continue.');
  }
  /** Resume: ask the current question again (or the review hint if the slip is done). */
  function resume() {
    state.paused = false;
    state.gen++;
    note('');
    if (state.mode === 'ask' && !state.cur) return next();
    if (state.mode === 'review') { setStatus('idle'); return say(S().reviewHint); }
    ask(state.cur);
  }

  document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));

  $('mic').addEventListener('click', () => {
    if (state.mode === 'idle') { leaveDemo(); return start(); }
    if (state.paused) return resume();
    if (state.demo) return;
    if (state.listening) { stopListening(); setStatus('idle'); return; }
    // Pressing the mic while the app is talking interrupts it.
    speakId++; clearTimeout(speakTimer); if (synth) synth.cancel();
    state.fails = 0; document.body.classList.remove('big'); note('');
    if (state.mode === 'ask' && !state.cur) return next(); // skip the greeting
    listen();
  });

  function sendTyped() {
    const input = $('typed');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    leaveDemo();
    if (state.mode === 'idle') { note('Press the mic (Start) first, then type your answer.'); return; }
    handle(text, 1);
  }
  $('send').addEventListener('click', sendTyped);
  $('typed').addEventListener('keydown', (e) => { if (e.key === 'Enter') sendTyped(); });

  $('sound').addEventListener('change', (e) => { state.sound = e.target.checked; if (!state.sound && synth) synth.cancel(); });
  $('demo').addEventListener('click', runDemo);
  $('stop').addEventListener('click', stopAll);
  // Switching to another app or tab must never leave the voice talking in the background.
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(); });
  window.addEventListener('pagehide', () => { if (synth) synth.cancel(); });
  $('print').addEventListener('click', () => window.print());
  $('again').addEventListener('click', () => { leaveDemo(); start(); });

  if (synth) synth.addEventListener('voiceschanged', checkVoice);

  $('slip-date').textContent = new Date().toLocaleDateString('en-GB'); // dd/mm/yyyy, filled automatically
  render();
  setStatus('idle');

  fetch('/api/config').then((r) => r.json()).then((c) => {
    state.llm = Boolean(c.llm);
    $('llm-badge').textContent = c.llm
      ? 'AI helper is on. It is only used when the built-in rules cannot read an answer.'
      : 'AI key not set: using the built-in voice rules, which work fully offline.';
  }).catch(() => { $('llm-badge').textContent = ''; });
})();
