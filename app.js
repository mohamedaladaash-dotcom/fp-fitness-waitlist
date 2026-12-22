/* FP FITNESS — waitlist prototype
   Count comes from a shared counter service (abacus.jasoncameron.dev).
   No payment, no payment fields, no personal data leaves the device. */

(function () {
  'use strict';

  var NS = 'fp-fitness-waitlist-2026-12';
  var API = 'https://abacus.jasoncameron.dev';
  var STORE = 'fp-waitlist-entry-v1';

  var $ = function (id) { return document.getElementById(id); };

  var els = {
    count: $('count'),
    nextLine: $('next-line'),
    nextNum: $('next-num'),
    gauges: $('gauges'),
    coachVal: $('coach-val'),
    heroVal: $('hero-val'),
    coachBar: $('coach-bar'),
    heroBar: $('hero-bar'),
    note: $('count-note'),
    liveTag: $('live-tag'),
    form: $('form'),
    formCard: $('form-card'),
    confirmCard: $('confirm-card'),
    submit: $('submit'),
    queueNum: $('queue-num'),
    queueTotal: $('queue-total'),
    again: $('again')
  };

  var state = { total: 0, coach: 0, hero: 0, role: null, loaded: false };

  function fmt(n) { return Number(n || 0).toLocaleString('en-US'); }

  function apiGet(key) {
    return fetch(API + '/get/' + NS + '/' + key, { cache: 'no-store' })
      .then(function (r) {
        if (r.status === 404) return 0;
        if (!r.ok) throw new Error('get failed');
        return r.json();
      })
      .then(function (j) { return Number(j && j.value) || 0; });
  }

  function apiHit(key) {
    return fetch(API + '/hit/' + NS + '/' + key, { cache: 'no-store', mode: 'cors' })
      .then(function (r) {
        if (!r.ok) throw new Error('hit failed');
        return r.json();
      })
      .then(function (j) { return Number(j && j.value) || 0; });
  }

  function setBar(el, value, target) {
    var pct = Math.max(0, Math.min(100, (value / target) * 100));
    el.style.width = pct + '%';
  }

  function renderCounts(ok) {
    state.loaded = ok;

    if (ok) {
      els.count.textContent = fmt(state.total);
      els.nextNum.textContent = fmt(state.total + 1);
      els.nextLine.hidden = !els.confirmCard.hidden;
      els.gauges.hidden = false;
      els.coachVal.textContent = fmt(state.coach) + ' من 100';
      els.heroVal.textContent = fmt(state.hero) + ' من 500';
      setBar(els.coachBar, state.coach, 100);
      setBar(els.heroBar, state.hero, 500);
      els.note.textContent = 'الرقم بيتحدّث مع كل حجز جديد، من أي موبايل.';
      if (els.liveTag) els.liveTag.hidden = false;
    } else {
      els.count.textContent = '—';
      els.nextLine.hidden = true;
      els.gauges.hidden = true;
      els.note.textContent = 'العداد مش راضي يفتح دلوقتي. اعمل ريفريش للصفحة.';
      if (els.liveTag) els.liveTag.hidden = true;
    }
  }

  function loadCounts() {
    return Promise.all([apiGet('total'), apiGet('coach'), apiGet('hero')])
      .then(function (v) {
        state.total = v[0]; state.coach = v[1]; state.hero = v[2];
        renderCounts(true);
      })
      .catch(function () { renderCounts(false); });
  }

  /* ---------- form ---------- */

  function clearErrors() {
    var nodes = document.querySelectorAll('.err');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = '';
    var bad = document.querySelectorAll('[aria-invalid="true"]');
    for (var j = 0; j < bad.length; j++) bad[j].removeAttribute('aria-invalid');
  }

  function fail(field, msg) {
    var box = document.querySelector('.err[data-for="' + field + '"]');
    if (box) box.textContent = msg;
    var input = document.getElementById(field);
    if (input) input.setAttribute('aria-invalid', 'true');
    if (field === 'role') {
      var segs = document.querySelectorAll('.seg');
      for (var i = 0; i < segs.length; i++) segs[i].setAttribute('aria-invalid', 'true');
    }
  }

  function readForm() {
    var name = $('name').value.trim();
    var phone = $('phone').value.replace(/\D/g, '');
    var city = $('city').value.trim();
    var ok = true;

    clearErrors();

    if (name.length < 2) { fail('name', 'اكتب اسمك'); ok = false; }
    if (!/^01[0125][0-9]{8}$/.test(phone)) { fail('phone', 'اكتب رقم موبايل مصري صح (11 رقم)'); ok = false; }
    if (!state.role) { fail('role', 'اختار كوتش ولا بطل'); ok = false; }
    if (city.length < 2) { fail('city', 'اكتب مدينتك'); ok = false; }

    return ok ? { name: name, phone: phone, city: city, role: state.role } : null;
  }

  function showConfirm(number, total) {
    els.formCard.hidden = true;
    els.confirmCard.hidden = false;
    if (els.nextLine) els.nextLine.hidden = true;
    els.queueNum.textContent = fmt(number);
    els.queueTotal.textContent = fmt(total);
    if (window.scrollY > 0) {
      els.confirmCard.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  function showForm() {
    els.confirmCard.hidden = true;
    els.formCard.hidden = false;
    if (els.nextLine) els.nextLine.hidden = false;
  }

  els.form.addEventListener('submit', function (e) {
    e.preventDefault();
    var entry = readForm();
    if (!entry) return;

    els.submit.disabled = true;
    els.submit.textContent = 'بنسجّل...';

    apiHit('total')
      .then(function (total) {
        entry.number = total;
        entry.total = total;
        entry.at = new Date().toISOString();
        try { localStorage.setItem(STORE, JSON.stringify(entry)); } catch (err) {}
        apiHit(entry.role).catch(function () {});
        state.total = total;
        if (entry.role === 'coach') state.coach += 1; else state.hero += 1;
        renderCounts(true);
        showConfirm(total, total);
      })
      .catch(function () {
        var box = document.querySelector('.err[data-for="phone"]');
        if (box) box.textContent = 'حصلت مشكلة في التسجيل. جرّب تاني.';
      })
      .then(function () {
        els.submit.disabled = false;
        els.submit.textContent = 'احجز مكانك';
      });
  });

  /* role segmented control */

  var segs = document.querySelectorAll('.seg');
  for (var i = 0; i < segs.length; i++) {
    segs[i].addEventListener('click', function () {
      state.role = this.getAttribute('data-role');
      for (var k = 0; k < segs.length; k++) {
        var on = segs[k] === this;
        segs[k].setAttribute('aria-checked', on ? 'true' : 'false');
        segs[k].removeAttribute('aria-invalid');
      }
      var box = document.querySelector('.err[data-for="role"]');
      if (box) box.textContent = '';
    });
  }

  /* phone: digits only */

  $('phone').addEventListener('input', function () {
    var v = this.value.replace(/\D/g, '').slice(0, 11);
    if (this.value !== v) this.value = v;
  });

  els.again.addEventListener('click', function () {
    try { localStorage.removeItem(STORE); } catch (err) {}
    state.role = null;
    for (var k = 0; k < segs.length; k++) segs[k].setAttribute('aria-checked', 'false');
    els.form.reset();
    clearErrors();
    showForm();
  });

  /* boot */

  loadCounts();

  try {
    var saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (saved && saved.number) {
      showConfirm(saved.number, saved.total || saved.number);
    }
  } catch (err) {}
})();
