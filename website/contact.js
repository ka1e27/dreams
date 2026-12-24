/* D.R.E.A.M.S — Contact page: start an email (#write).
   Pick a topic and the letter is written with blanks to fill in; the buttons open it as a draft in the visitor's own
   email, or copy it. Nothing is sent or saved here. contact.html?about=<topic>#write opens it on that topic (the
   Partners page links that way). A blank left empty stays in the draft as [its prompt], for them to fill in there. */
(() => {
  const TO = 'DREAMSboatproject@gmail.com';

  // the blanks: [prompt shown in it, what it is (for screen readers), autocomplete]
  const BLANKS = {
    name: ['your name', 'Your name', 'name'],
    org: ['your school, company or town', 'Where you\'re from: your school, company or town', 'organization'],
    water: ['a pond, lake or river', 'Where we could test: a pond, lake or river'],
    town: ['the nearest town', 'The nearest town'],
    access: ['a dock, a ramp, a path…', 'How to reach the water'],
    learn: ['how deep it is, how warm it gets…', 'What you\'d most like to learn from a survey'],
    field: ['your research area', 'Your research area'],
    measure: ['temperature, pH, depth…', 'The measurements you care about'],
    tools: ['the instruments you have', 'Instruments we could check our sensors against'],
    offer: ['funding, parts, a service…', 'What you could offer'],
    credit: ['a person or a company', 'The name you\'d like us to thank'],
    work: ['marine robots, water quality…', 'What you\'ve worked on'],
    help: ['design reviews, field plans…', 'What you could help with'],
    talk: ['email, a call, in person…', 'The easiest way to talk'],
    parts: ['machined, cut or bent parts', 'The parts you can make'],
    stock: ['aluminum, steel, plastics…', 'The materials you work in'],
    files: ['drawings, STEP files…', 'What you\'d need from us'],
    message: ['What you\'d like to ask or tell us', 'Your message'],
  };
  const TOPICS = {
    'test-site': [(v) => (v.town ? `A place to test, near ${v.town}` : 'A place to test your boat'),
      'You could test your boat at {water}, near {town}. You can reach the water by {access}.',
      'From a survey, I\'d most like to learn {learn}.'],
    research: [() => 'Research with D.R.E.A.M.S',
      'My research is on {field}. The measurements I care about most are {measure}.',
      'You could check your sensors against {tools}.'],
    funding: [() => 'Support for D.R.E.A.M.S',
      'I\'d like to help get V3 on the water. What I could offer is {offer}.',
      'If you thank anyone for it, please thank {credit}.'],
    mentoring: [() => 'Mentoring D.R.E.A.M.S',
      'I\'ve worked on {work}, and I could help you with {help}.',
      'The easiest way to talk is {talk}.'],
    parts: [() => 'Making parts for D.R.E.A.M.S',
      'We can make {parts} in {stock}.',
      'To get started, we\'d need {files} from you.'],
    other: [(v) => (v.name ? `Hello from ${v.name}` : 'Hello'),
      '{message}'],
  };
  const HELLO = ['Hi D.R.E.A.M.S team,', 'I\'m {name}, from {org}.'];

  const form = document.getElementById('draft');
  if (!form) return;
  const $ = (q) => form.querySelector(q);
  const body = $('[data-body]'), subject = $('[data-subject]'), mail = $('[data-mail]'), gmail = $('[data-gmail]'), note = $('[data-note]'), mark = $('.postmark');
  const values = {};
  let topic = 'test-site';

  const blank = (key) => {
    const [prompt, label, auto] = BLANKS[key], long = key === 'message';
    const box = document.createElement('span'), field = document.createElement('textarea');
    box.className = `blank${long ? ' long' : ''}`;
    field.rows = long ? 4 : 1; field.cols = 1; field.value = values[key] || ''; field.placeholder = prompt; field.dataset.key = key;
    field.setAttribute('aria-label', label); field.autocomplete = auto || 'off'; field.spellcheck = long;
    const size = () => { box.dataset.v = (field.value || prompt) + (field.value.endsWith('\n') ? ' ' : ''); };
    field.addEventListener('input', () => { if (!long) field.value = field.value.replace(/\s*\n\s*/g, ' '); values[key] = field.value; size(); update(); });
    field.addEventListener('keydown', (e) => {                       // Enter goes on to the next blank
      if (e.key !== 'Enter' || long || e.isComposing) return;
      e.preventDefault();
      const all = [...body.querySelectorAll('textarea')]; (all[all.indexOf(field) + 1] || mail).focus();
    });
    size(); box.append(field);
    return box;
  };

  const write = (moving) => {
    body.replaceChildren(...[...HELLO, ...TOPICS[topic].slice(1)].map((line, i) => {
      const p = document.createElement('p'); p.style.setProperty('--i', i);
      const bits = line.split(/\{(\w+)\}/);                          // words, blank, words, blank, …
      bits.forEach((bit, k) => {
        if (!(k % 2)) return p.append(k ? bit.replace(/^[.,]/, '') : bit);
        const held = document.createElement('span'), stop = (bits[k + 1].match(/^[.,]/) || [''])[0];
        held.className = 'held'; held.append(blank(bit), stop); p.append(held);      // the comma or period after a blank stays on its line
      });
      return p;
    }));
    const end = document.createElement('p'), sign = document.createElement('span');
    sign.dataset.sign = ''; end.append('Thanks,', document.createElement('br'), sign); end.style.setProperty('--i', body.children.length); body.append(end);
    body.classList.toggle('writing', !!moving);
    update();
  };

  const said = (key) => (values[key] || '').trim() || `[${BLANKS[key][0]}]`;
  const text = () => {
    const lines = [...HELLO, ...TOPICS[topic].slice(1)].map((l) => l.replace(/\{(\w+)\}/g, (_, k) => said(k)));
    return `${lines.join('\n\n')}\n\nThanks,\n${said('name')}`;
  };
  const title = () => TOPICS[topic][0](Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()])));
  function update() {
    const s = title(), t = text(), q = (x) => encodeURIComponent(x);
    subject.textContent = s;
    const sign = body.querySelector('[data-sign]'); sign.textContent = (values.name || '').trim() || 'your name'; sign.className = (values.name || '').trim() ? 'signed' : 'unsigned';
    mail.href = `mailto:${TO}?subject=${q(s)}&body=${q(t.replace(/\n/g, '\r\n'))}`;
    gmail.href = `https://mail.google.com/mail/?view=cm&fs=1&to=${q(TO)}&su=${q(s)}&body=${q(t)}`;
    mark.classList.remove('on');
  }

  const copy = async (x) => {
    try { await navigator.clipboard.writeText(x); return true; } catch { return false; }
  };
  const tell = note.textContent;
  let back = 0;
  const posted = (msg) => {                                            // the postmark lands on the stamp
    mark.classList.remove('on'); void mark.getBoundingClientRect(); mark.classList.add('on');
    clearTimeout(back); note.textContent = msg; back = setTimeout(() => { note.textContent = tell; }, 9000);
  };
  mark.querySelector('[data-day]').textContent = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase();
  mark.querySelector('[data-year]').textContent = new Date().getFullYear();
  mail.addEventListener('click', () => posted('Your email app should open with the draft. If nothing happens, use Gmail or copy it.'));
  gmail.addEventListener('click', () => posted('The draft is open in Gmail, in a new tab.'));
  $('[data-copy-draft]').addEventListener('click', async () => {
    const ok = await copy(`To: ${TO}\nSubject: ${title()}\n\n${text()}`);
    posted(ok ? 'Copied. Paste it into a new email.' : 'Your browser blocked copying. Use one of the other two buttons.');
  });

  form.addEventListener('submit', (e) => e.preventDefault());
  form.querySelectorAll('[name="about"]').forEach((r) => r.addEventListener('change', () => { topic = r.value; write(true); }));
  const asked = new URLSearchParams(location.search).get('about');
  if (Object.hasOwn(TOPICS, asked || '')) topic = asked;
  form.querySelector(`[name="about"][value="${topic}"]`).checked = true;
  write(false);

  /* a copy button beside each address */
  document.querySelectorAll('.addr [data-address]').forEach((a) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'copy'; b.textContent = 'Copy'; b.setAttribute('aria-label', `Copy ${a.dataset.address}`);
    b.addEventListener('click', async () => {
      const ok = await copy(a.dataset.address);
      b.textContent = ok ? 'Copied' : 'Blocked'; b.classList.toggle('done', ok);
      setTimeout(() => { b.textContent = 'Copy'; b.classList.remove('done'); }, 2200);
    });
    a.closest('li').append(b);
  });
})();
