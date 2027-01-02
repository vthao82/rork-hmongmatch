// Only the public site generator includes this script. Never load a tag in the Expo document.
(() => {
  const key = 'hd-analytics-choice-v1';
  const panel = document.getElementById('hd-analytics');
  const settings = location.pathname === '/cookies';
  const front = document.getElementById('hd-public');
  const canonical = document.querySelector('link[rel="canonical"]').href;
  let frame;

  function read() {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function clearCookies() {
    for (const item of document.cookie.split(';')) {
      const name = item.trim().split('=')[0];
      if (name === '_ga' || name === '_ga_8B9Q3L6QVZ') {
        document.cookie = name + '=; Max-Age=0; Path=/; Secure';
      }
    }
  }

  function refresh() {
    const choice = read();
    const visible = settings || (front && !front.hidden && canonical === 'https://hmongdate.com' + location.pathname);
    panel.hidden = !visible || (!settings && !!choice);
    panel.querySelector('output').textContent = settings ?
      (choice === 'yes' ? 'Analytics allowed.' : 'Analytics off.') : '';
    if (!visible || settings || choice !== 'yes' || location.origin !== 'https://hmongdate.com') {
      frame?.remove();
      frame = null;
      if (choice === 'no') clearCookies();
      return;
    }
    if (frame) return;
    // Keep automatic listeners away from forms, member routes and history changes.
    frame = document.createElement('iframe');
    frame.hidden = true;
    frame.title = 'Optional website analytics';
    frame.referrerPolicy = 'no-referrer';
    frame.src = '/audience-frame';
    front.append(frame);
  }

  for (const button of panel.querySelectorAll('button')) {
    button.onclick = () => {
      try {
        localStorage.setItem(key, button.value);
        refresh();
      } catch {
        panel.querySelector('output').textContent = 'Browser storage unavailable. Analytics stays off.';
        if (!settings) panel.hidden = true;
      }
    };
  }
  if (front) new MutationObserver(refresh).observe(front, { attributes:true, attributeFilter:['hidden'] });
  window.addEventListener('storage', refresh);
  window.addEventListener('pageshow', refresh);
  refresh();
})();
