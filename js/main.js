(function () {
  'use strict';
  var root = document.documentElement;
  var themeBtn = document.getElementById('theme');
  var menuBtn = document.getElementById('menu');
  var nav = document.getElementById('nav');

  function showTheme(theme) {
    root.dataset.theme = theme;
    themeBtn.textContent = theme === 'dark' ? 'Iron Man mode' : 'Batman mode';
    themeBtn.setAttribute('aria-label', theme === 'dark' ? 'Iron Man mode: switch to light theme' : 'Batman mode: switch to dark theme');
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#0B0C0F' : '#FFFBF5';
  }
  showTheme(root.dataset.theme);
  themeBtn.addEventListener('click', function () {
    var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    showTheme(next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  function setMenu(open) {
    nav.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.textContent = open ? 'Close' : 'Menu';
  }
  menuBtn.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
  });

  document.getElementById('copy').addEventListener('click', function () {
    var status = document.getElementById('status');
    var fail = function () { status.textContent = 'Could not copy. Please select the address above.'; };
    if (!navigator.clipboard) return fail();
    navigator.clipboard.writeText('ankitsingh10a@gmail.com').then(function () { status.textContent = 'Email copied.'; }, fail);
  });
})();
