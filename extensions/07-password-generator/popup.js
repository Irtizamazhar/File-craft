'use strict';
// Password Generator popup. Settings are saved in chrome.storage.local; generated passwords are never stored.
(() => {
  const PW = window.EGPassword;
  const $ = (id) => document.getElementById(id);
  const out = $('password');
  const copyBtn = $('copy');
  let settings = PW.normalize(PW.DEFAULTS);
  let password = '';
  let copyTimer;
  let lastSaved = '';

  /** Shows the password with digits and symbols coloured, so look-alike characters are easier to tell apart. */
  function renderPassword(text) {
    out.classList.remove('pw-error');
    out.replaceChildren();
    let run = '';
    let runClass = null;
    const flush = () => {
      if (!run) return;
      out.append(runClass ? EG.el('span', { class: runClass }, run) : document.createTextNode(run));
      run = '';
    };
    for (const ch of text) {
      const cls = /[0-9]/.test(ch) ? 'pw-d' : /[A-Za-z]/.test(ch) ? null : 'pw-s';
      if (cls !== runClass) { flush(); runClass = cls; }
      run += ch;
    }
    flush();
  }

  function updateMeter() {
    const bits = PW.entropyBits(settings);
    const { level, label } = PW.strength(bits);
    const meter = $('meter');
    meter.dataset.level = String(level);
    meter.setAttribute('aria-valuenow', String(Math.round(bits)));
    meter.setAttribute('aria-valuetext', `${label}, ${Math.round(bits)} bits`);
    $('meter-fill').style.width = `${Math.max(4, Math.min(100, (bits / 128) * 100))}%`;
    $('strength-label').textContent = password ? label : '–';
    $('entropy').textContent = password ? `· ${Math.round(bits)} bits of entropy` : '';
    $('crack-time').textContent = password ? `Time to guess by brute force: ${PW.crackTime(bits)}` : '';
    $('warnings').replaceChildren(...PW.warnings(settings).map((w) => EG.el('li', {}, w)));
  }

  function resetCopyButton() {
    clearTimeout(copyTimer);
    copyBtn.classList.remove('copied');
    $('copy-label').textContent = 'Copy password';
  }

  function regenerate() {
    try {
      password = PW.generate(settings);
      renderPassword(password);
      copyBtn.disabled = false;
    } catch (err) {
      password = '';
      out.textContent = err.message;
      out.classList.add('pw-error');
      copyBtn.disabled = true;
    }
    updateMeter();
    resetCopyButton();
  }

  function writeControls() {
    $('length-number').value = String(settings.length);
    $('length-range').value = String(settings.length);
    for (const type of PW.TYPES) $(type).checked = settings[type];
    $('symbol-chars').value = settings.symbolChars;
    $('symbol-field').hidden = !settings.symbols;
    $('noLookAlike').checked = settings.noLookAlike;
    $('eachType').checked = settings.eachType;
  }

  /** Saves only the settings (whitelisted keys). The password itself is never written anywhere. */
  function save() {
    const data = {};
    for (const key of Object.keys(PW.DEFAULTS)) data[key] = settings[key];
    const json = JSON.stringify(data);
    if (json === lastSaved) return;
    lastSaved = json;
    chrome.storage.local.set({ settings: data });
  }

  function update(patch) {
    settings = PW.normalize({ ...settings, ...patch });
    $('symbol-field').hidden = !settings.symbols;
    save();
    regenerate();
  }

  // ---- events
  $('regenerate').addEventListener('click', regenerate);

  copyBtn.addEventListener('click', async () => {
    if (!password) return;
    const ok = await EG.copy(password);
    if (!ok) {
      EG.toast('Could not copy. Select the password and press Ctrl+C.', 'error', 3200);
      return;
    }
    copyBtn.classList.add('copied');
    $('copy-label').textContent = 'Copied';
    EG.toast('Password copied to the clipboard', 'ok');
    clearTimeout(copyTimer);
    copyTimer = setTimeout(resetCopyButton, 1600);
  });

  $('length-range').addEventListener('input', (e) => {
    $('length-number').value = e.target.value;
    update({ length: Number(e.target.value) });
  });
  // While typing, only apply values that are already in range; normalise on change/blur.
  $('length-number').addEventListener('input', (e) => {
    const n = Number(e.target.value);
    if (Number.isInteger(n) && n >= PW.MIN_LENGTH && n <= PW.MAX_LENGTH) {
      $('length-range').value = String(n);
      update({ length: n });
    }
  });
  $('length-number').addEventListener('change', (e) => {
    update({ length: e.target.value });
    writeControls();
  });

  for (const type of PW.TYPES) {
    $(type).addEventListener('change', (e) => {
      if (!PW.TYPES.some((t) => $(t).checked)) {
        e.target.checked = true;
        EG.toast('Keep at least one character type.', 'error');
        return;
      }
      update({ [type]: e.target.checked });
    });
  }

  $('symbol-chars').addEventListener('input', (e) => update({ symbolChars: e.target.value }));
  $('symbol-chars').addEventListener('change', () => { $('symbol-chars').value = settings.symbolChars; });
  $('reset-symbols').addEventListener('click', () => {
    $('symbol-chars').value = PW.DEFAULT_SYMBOLS;
    update({ symbolChars: PW.DEFAULT_SYMBOLS });
  });
  $('noLookAlike').addEventListener('change', (e) => update({ noLookAlike: e.target.checked }));
  $('eachType').addEventListener('change', (e) => update({ eachType: e.target.checked }));

  // ---- start
  chrome.storage.local.get('settings').then(({ settings: stored }) => {
    settings = PW.normalize(stored || PW.DEFAULTS);
    lastSaved = stored ? JSON.stringify(stored) : '';
    writeControls();
    regenerate();
  });
})();
