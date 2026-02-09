// Minimal front-end JS for login and dashboard
async function api(path, opts={}){
  const token = localStorage.getItem('token');
  const headers = { 'Content-Type':'application/json' };
  if (token) headers['Authorization'] = 'Bearer ' + token;
  const res = await fetch('/api' + path, { ...opts, headers });
  if (res.status === 401) { localStorage.removeItem('token'); if (location.pathname !== '/index.html') location = '/'; throw new Error('Unauthorized'); }
  return res;
}

// Tabbed Login / Signup / Change Password
(function(){
  const $ = id => document.getElementById(id);
  function showMessage(msg, isError){ const el = $('formMessage'); if (!el) return; el.textContent = msg; el.style.color = isError? 'crimson': 'green'; }

  // tab switching
  document.querySelectorAll('.tab').forEach(btn => btn.addEventListener('click', (e)=>{
    e.preventDefault();
    const name = btn.dataset.tab;
    document.querySelectorAll('.tab-panel').forEach(p=> p.style.display = p.id === 'tab-'+name ? '' : 'none');
    document.querySelectorAll('.tab').forEach(b=> b.classList.toggle('active', b.dataset.tab === name));
    showMessage('', false);
  }));
  // default to login
  const first = document.querySelector('.tab'); if (first) first.click();

  // helpers: toast and validation
  function toast(msg, isError=false){
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; t.style.background = isError ? '#c6302c' : '#1b9a2f'; document.body.appendChild(t);
    setTimeout(()=>{ t.style.opacity = '0'; setTimeout(()=>t.remove(),300); }, 3200);
  }
  function validatePassword(p){ return typeof p === 'string' && p.length >= 8 && /[0-9]/.test(p) && /[A-Za-z]/.test(p); }

  // login
  const loginForm = $('loginForm');
  if (loginForm){
    loginForm.addEventListener('submit', async (e)=>{
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target).entries());
      const res = await fetch('/api/auth/login', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(data)});
      if (!res.ok) { const j = await res.json(); showMessage(j.message || 'Login failed', true); toast(j.message || 'Login failed', true); return; }
      const j = await res.json();
      localStorage.setItem('token', j.token);
      location = '/dashboard.html';
    });
  }

  // signup
  const signupForm = $('signupForm');
  if (signupForm){
    signupForm.addEventListener('submit', async (e)=>{
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target).entries());
      if (!validatePassword(data.password)) { showMessage('Password must be >=8 chars, include letters and numbers', true); toast('Weak password', true); return; }
      const res = await fetch('/api/auth/register', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(data) });
      const j = await res.json();
      if (!res.ok) { showMessage(j.message || 'Signup failed', true); toast(j.message || 'Signup failed', true); return; }
      showMessage('Signup successful. You may now login.', false); toast('Signup successful', false);
      // switch to login tab
      document.querySelector('[data-tab="login"]').click();
      e.target.reset();
    });
  }

  // change password: login first, then call change-password (no persistent login)
  const changeForm = $('changePwLoginForm');
  if (changeForm){
    changeForm.addEventListener('submit', async (e)=>{
      e.preventDefault();
      try {
        const fields = Object.fromEntries(new FormData(e.target).entries());
        const { username, currentPassword, newPassword } = fields;
        if (!validatePassword(newPassword)) { showMessage('New password must be >=8 chars, include letters and numbers', true); toast('Weak password', true); return; }
        const r1 = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ username, password: currentPassword }) });
        if (!r1.ok) { const j = await r1.json(); showMessage(j.message || 'Login failed: cannot change password', true); toast(j.message || 'Login failed', true); return; }
        const j1 = await r1.json();
        const token = j1.token;
        const r2 = await fetch('/api/auth/change-password', { method: 'POST', headers: { 'Content-Type':'application/json', 'Authorization': 'Bearer ' + token }, body: JSON.stringify({ currentPassword, newPassword }) });
        const j2 = await r2.json();
        if (!r2.ok) { showMessage(j2.message || 'Change password failed', true); toast(j2.message || 'Change failed', true); return; }
        showMessage('Password changed successfully. Please login with your new password.', false); toast('Password changed', false);
        e.target.reset();
        // switch to login tab
        document.querySelector('[data-tab="login"]').click();
      } catch (err) {
        console.error(err);
        showMessage('An error occurred', true); toast('Error', true);
      }
    });
  }

  // forgot password
  const forgotForm = $('forgotForm');
  if (forgotForm){
    forgotForm.addEventListener('submit', async (e)=>{
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target).entries());
      const res = await fetch('/api/auth/forgot-password', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(data) });
      const j = await res.json();
      if (!res.ok) { showMessage(j.message || 'Error', true); toast(j.message || 'Error', true); return; }
      showMessage('If the account exists, a reset link was printed to the server console. Use it to open Reset page.', false);
      toast('Reset link printed to server console', false);
      e.target.reset();
    });
  }

  // focus handling: focus first input on tab show
  document.querySelectorAll('.tab').forEach(b=> b.addEventListener('click', ()=>{ setTimeout(()=>{ const panel = document.querySelector('.tab-panel:not([style*="display:none"])'); if (panel) { const input = panel.querySelector('input, select, textarea'); if (input) input.focus(); } }, 40); }));
})();

// Webcam functionality for dashboard
let stream = null;
if (document.getElementById('webcam')){
  const webcamVideo = document.getElementById('webcam');
  const captureBtn = document.getElementById('captureBtn');
  const toggleWebcamBtn = document.getElementById('toggleWebcamBtn');
  const capturedImage = document.getElementById('capturedImage');
  const capturedImagePreview = document.getElementById('capturedImagePreview');
  let isStreaming = false;

  toggleWebcamBtn.addEventListener('click', async (e)=>{
    e.preventDefault();
    if (isStreaming) {
      // Stop streaming
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
      }
      webcamVideo.srcObject = null;
      isStreaming = false;
      toggleWebcamBtn.textContent = '🎥 Start Camera';
      captureBtn.disabled = true;
    } else {
      // Start streaming
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
        webcamVideo.srcObject = stream;
        isStreaming = true;
        toggleWebcamBtn.textContent = '🎥 Stop Camera';
        captureBtn.disabled = false;
      } catch (err) {
        alert('Camera access denied or unavailable: ' + err.message);
      }
    }
  });

  captureBtn.addEventListener('click', (e)=>{
    e.preventDefault();
    if (!isStreaming) {
      alert('Please start the camera first');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = webcamVideo.videoWidth;
    canvas.height = webcamVideo.videoHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(webcamVideo, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      capturedImage.value = dataUrl;
      // Show preview
      capturedImagePreview.innerHTML = `<img src="${dataUrl}" style="width: 100%; max-width: 200px; border-radius: 4px; border: 2px solid #4CAF50;" />
        <p style="margin: 5px 0 0 0; font-size: 12px; color: #666;">✓ Image captured</p>`;
      alert('Photo captured successfully!');
    }
  });

  captureBtn.disabled = true;
}

// Dashboard page
if (document.getElementById('visitorForm')){
  const who = document.getElementById('who');
  const tok = localStorage.getItem('token');
  if (!tok) location = '/';
  // show username from token
  try {
    const payload = JSON.parse(atob(tok.split('.')[1]));
    who.textContent = payload.username + ' (' + payload.role + ')';
  } catch(e){ }

  // connect socket.io for realtime online users
  let socket;
  (async function connectSocket(){
    try {
      const { io } = window;
      // load socket.io client dynamically
      await new Promise((res)=>{
        const s = document.createElement('script'); s.src='/socket.io/socket.io.js'; s.onload = res; document.head.appendChild(s);
      });
      socket = io({ auth: { token: localStorage.getItem('token') } });
      socket.on('online:update', (users) => {
        const el = document.getElementById('onlineList');
        if (!users || users.length === 0) el.textContent = '(none)';
        else el.innerHTML = users.map(u => `<div>${u.username} <small>${u.role}</small></div>`).join('');
      });
    } catch(e){ console.warn('Realtime connection failed', e); document.getElementById('onlineList').textContent = '(failed)'; }
  })();

  document.getElementById('logout').addEventListener('click', ()=>{ localStorage.removeItem('token'); if (socket) socket.disconnect(); location='/'; });

  async function load(q){
    const url = '/visitors' + (q? '?q='+encodeURIComponent(q): '');
    const res = await api(url, { method:'GET' });
    const list = await res.json();
    const tbody = document.querySelector('#list tbody'); tbody.innerHTML = '';
    list.forEach(v=>{
      const tr = document.createElement('tr');
      // encode visitor JSON safely into data attribute
      const vstr = encodeURIComponent(JSON.stringify(v));
      tr.innerHTML = `<td>${v.name}</td><td>${v.phone||''}</td><td>${v.idNo||''}</td><td>${v.purpose||''}</td><td>${v.department||''}</td><td>${new Date(v.createdAt).toLocaleString()}</td><td><button class="print-btn" data-v='${vstr}'>Print Slip</button></td>`;
      tbody.appendChild(tr);
    });
  }
  load();

  // handle print button clicks (delegated)
  document.addEventListener('click', (e)=>{
    const btn = e.target.closest('.print-btn');
    if (!btn) return;
    try {
      const v = JSON.parse(decodeURIComponent(btn.dataset.v));
      printVisitor(v);
    } catch (err) { console.error('Print parse error', err); alert('Unable to print'); }
  });

  // print visitor slip in a new window
  async function printVisitor(v){
    // fetch current template and replace placeholders
    try {
      const res = await fetch('/api/template');
      let tpl = '';
      if (res.ok) { const j = await res.json(); tpl = j.template; }
      // default fallback
      if (!tpl) tpl = `<!doctype html><html><head><meta charset="utf-8" /><title>Visitor Slip</title><style>body{font-family:Segoe UI,Arial;padding:20px}h2{margin-top:0} .field{margin:6px 0} .label{font-weight:700}</style></head><body><h2>Visitor Slip</h2><div class="field"><div class="label">Name:</div><div>{{name}}</div></div><div class="field"><div class="label">Phone:</div><div>{{phone}}</div></div><div class="field"><div class="label">ID No:</div><div>{{idNo}}</div></div><div class="field"><div class="label">Purpose:</div><div>{{purpose}}</div></div><div class="field"><div class="label">Department:</div><div>{{department}}</div></div><div class="field"><div class="label">Time:</div><div>{{createdAt}}</div></div><hr /><div style="margin-top:18px">Signature: __________________________</div></body></html>`;
      const map = {
        name: v.name || '',
        phone: v.phone || '',
        idNo: v.idNo || '',
        purpose: v.purpose || '',
        department: v.department || '',
        createdAt: new Date(v.createdAt).toLocaleString(),
        capturedImage: v.capturedImage || '',
        logo: '',
        header: 'Visitor Slip',
        subheader: ''
      };
      let filled = tpl;
      Object.keys(map).forEach(k => {
        const re = new RegExp('{{\\s*' + k + '\\s*}}', 'g');
        filled = filled.replace(re, map[k]);
      });
      const w = window.open('', '_blank', 'width=600,height=700');
      if (!w) return alert('Popup blocked: allow popups to print slips');
      w.document.write(filled);
      w.document.close();
      w.focus();
      setTimeout(()=>{ try { w.print(); } catch(e){ console.warn('Print failed', e); } }, 300);
    } catch (err) { console.error('Failed to print with template', err); alert('Print failed'); }
  }

  document.getElementById('visitorForm').addEventListener('submit', async (e)=>{
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target).entries());
    const res = await api('/visitors', { method:'POST', body: JSON.stringify(data) });
    if (!res.ok) return alert((await res.json()).message || 'Error');
    e.target.reset(); load();
  });

  const search = document.getElementById('search');
  let timeout;
  search.addEventListener('input', ()=>{ clearTimeout(timeout); timeout = setTimeout(()=> load(search.value.trim()), 300); });

  document.getElementById('export').addEventListener('click', async ()=>{
    const res = await fetch('/api/visitors/export', { headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') } });
    if (!res.ok) return alert('Export failed');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'visitors.csv'; document.body.appendChild(a); a.click(); a.remove();
  });

  // change password handler
  document.getElementById('changePwForm').addEventListener('submit', async (e)=>{
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target).entries());
    const res = await fetch('/api/auth/change-password', { method: 'POST', headers: { 'Content-Type':'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('token') }, body: JSON.stringify(data) });
    const j = await res.json();
    if (!res.ok) return alert(j.message || 'Error');
    alert('Password changed. You will be logged out.');
    localStorage.removeItem('token'); if (socket) socket.disconnect(); location = '/';
  });
}
