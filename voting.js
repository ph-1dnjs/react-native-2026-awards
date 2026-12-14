export function setupVoting(apps, onClose, onCeremony) {
  const config = window.GALLERY_CONFIG || {};
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.protocol === 'file:';
  const start = config.exhibitionStartsAt ? Date.parse(config.exhibitionStartsAt) : NaN;
  const end = config.exhibitionEndsAt ? Date.parse(config.exhibitionEndsAt) : NaN;
  const key = 'rn2026-ballot';
  const voteButton = document.querySelector('#voteButton');
  const voteStatus = document.querySelector('#voteStatus');
  const voteForm = document.querySelector('#voteForm');
  const voteEmail = document.querySelector('#voteEmail');
  const voteCode = document.querySelector('#voteCode');
  const codeFields = document.querySelector('#voteCodeFields');
  const sendCode = document.querySelector('#sendVoteCode');
  const resendCode = document.querySelector('#resendVoteCode');
  const emailFields = document.querySelector('#voteEmailFields');
  const sentEmail = document.querySelector('#voteSentEmail');
  const codeBoxes = [...document.querySelectorAll('.voteBoxes span')];
  const voteDone = document.querySelector('#voteDone');
  const voteContinue = document.querySelector('#voteContinue');
  const resendTimer = document.querySelector('#voteResendTimer');
  let resendAt = 0;
  const contact = document.querySelector('#voteContact');
  let requestedEmail = '';
  let finished = false;
  let testFinished = false;
  voteStatus.textContent = '이메일 인증 후 한 작품에 투표할 수 있습니다.';
  const results = document.querySelector('#voteResults');
  let currentApp = null;
  let submitting = false;
  let sendingCode = false;
  let exhibitorAccess = false;
  const shared = Boolean(config.supabaseUrl && config.supabaseAnonKey);
  async function rpc(name, body = {}, token = config.supabaseAnonKey) {
    const response = await fetch(config.supabaseUrl + '/rest/v1/rpc/' + name, { method: 'POST', headers: { apikey: config.supabaseAnonKey, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!response.ok) throw new Error('요청 실패');
    return response.json();
  }
  const lede = document.querySelector('.lede');
  const originalLede = lede.innerHTML;
  const countdown = document.querySelector('#openingCountdown');
  const koreaDay = time => Math.floor((time + 9 * 60 * 60 * 1000) / 86400000);
  function refreshCountdown() {
    const days = koreaDay(start) - koreaDay(Date.now());
    countdown.textContent = days === 0 ? 'D-DAY' : 'D-' + days;
    countdown.setAttribute('aria-label', days === 0 ? '전시가 오늘 시작됩니다' : '전시 시작까지 ' + days + '일 남았습니다');
  }
  const beforeStart = () => Number.isFinite(start) && Date.now() < start;
  const closed = () => Number.isFinite(end) && Date.now() >= end;
  function ballot() {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
  }
  function refreshVote() {
    const disabled = submitting || !shared || (beforeStart() && !exhibitorAccess) || closed() || finished;
    const seconds = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
    sendCode.disabled = disabled || seconds > 0;
    resendCode.disabled = disabled || seconds > 0;
    resendTimer.hidden = seconds === 0;
    resendTimer.textContent = seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : '';
    sendCode.textContent = sendingCode ? '발송 중' : requestedEmail ? '인증번호 다시 받기' : '인증번호 받기';
    resendCode.textContent = sendingCode ? '발송 중' : '재발송';
    sendCode.classList.toggle('isSending', sendingCode);
    resendCode.classList.toggle('isSending', sendingCode);
    sendCode.setAttribute('aria-busy', String(sendingCode));
    resendCode.setAttribute('aria-busy', String(sendingCode));
    voteButton.disabled = disabled;
    voteEmail.disabled = submitting || finished;
    voteCode.disabled = submitting || finished;
    if (!shared) voteStatus.textContent = '투표를 위해 서버 연결이 필요합니다.';
    else if (beforeStart() && !exhibitorAccess) voteStatus.textContent = '전시 시작 후 투표할 수 있습니다.';
    else if (closed()) voteStatus.textContent = '투표가 종료되었습니다.';

  }
  function showContact() {
    const url = config.voteContactUrl || '';
    if (/^(mailto:|https?:\/\/)/i.test(url)) {
      contact.href = url;
      contact.textContent = '관리자에게 문의하기 ↗';
      contact.hidden = false;
    }
  }
  async function auth(path, body) {
    const response = await fetch(config.supabaseUrl + '/auth/v1/' + path, {
      method: 'POST', headers: { apikey: config.supabaseAnonKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    const data = await response.json();
    if (!response.ok) { const error = new Error('인증 요청 실패'); error.code = data.error_code || data.code; throw error; }
    return data;
  }
  let ceremonyShown = false;
  function showClosed() {
    if ((exhibitorAccess || !beforeStart() || local) && !closed()) {
      results.hidden = true;
      document.querySelector('#overlay').classList.remove('resultsOpen');
      lede.innerHTML = originalLede;
      countdown.hidden = true;
      document.querySelector('#enter').hidden = false;
      document.querySelector('.mode').hidden = false;
      return false;
    }
    onClose();
    document.querySelector('#enter').hidden = true;
    document.querySelector('.mode').hidden = true;
    if (beforeStart() && !local) {
      document.querySelector('#overlay').classList.remove('resultsOpen');
      countdown.hidden = false;
      refreshCountdown();
      lede.textContent = '전시장은 ' + new Date(start).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' }) + '부터 입장 가능합니다';
      results.hidden = true;
      return true;
    }
    if (!ceremonyShown) { ceremonyShown = true; onCeremony(); }
    countdown.hidden = true;
    document.querySelector('.lede').textContent = '전시와 투표가 종료되었습니다. 관람해 주셔서 감사합니다.';
    document.querySelector('#overlay').classList.add('resultsOpen');
    results.hidden = false;
    const saved = ballot();
    const list = document.querySelector('#resultList');
    list.replaceChildren();
    for (const app of apps) {
      const row = document.createElement('li');
      const name = document.createElement('span');
      name.className = 'resultName';
      name.textContent = app.name;
      const author = document.createElement('small');
      author.textContent = app.author;
      name.appendChild(author);
      const status = document.createElement('span');
      status.className = 'resultStatus';
      status.textContent = saved?.exhibitId === app.id ? '내가 투표한 작품 ✦' : '집계 준비 중';
      row.append(name, status);
      list.appendChild(row);
    }
    document.querySelector('#resultsNote').textContent = '전체 투표 결과를 불러오는 중입니다.';
    if (shared) rpc('gallery_vote_results').then(counts => {
      for (const [index, row] of [...list.children].entries()) {
        const count = counts.find(item => item.exhibit_id === apps[index].id)?.votes || 0;
        row.querySelector('.resultStatus').textContent = count + '표';
      }
      document.querySelector('#resultsNote').textContent = '전체 관람객의 투표 결과입니다.';
    }).catch(() => { document.querySelector('#resultsNote').textContent = '투표 결과를 불러오지 못했습니다. 새로고침해 주세요.'; });
    else document.querySelector('#resultsNote').textContent = '투표 결과를 보려면 서버 연결이 필요합니다.';
    refreshVote();
    return true;
  }
  async function sendVerificationCode() {
    if (showClosed() || submitting || !shared || finished || Date.now() < resendAt) return;
    const email = voteEmail.value.trim().toLowerCase() + '@safience.com';
    const emailCheck = document.createElement('input');
    emailCheck.type = 'email';
    emailCheck.value = email;
    voteEmail.setCustomValidity(emailCheck.checkValidity() ? '' : '올바른 이메일 아이디를 입력해 주세요.');
    if (!voteEmail.reportValidity()) return;
    sendingCode = true; submitting = true; refreshVote();
    try {
      await auth('otp', { email, create_user: true });
      requestedEmail = email;
      emailFields.hidden = true;
      sentEmail.textContent = email;
      codeFields.hidden = false;
      voteCode.value = '';
      updateCodeBoxes();
      resendAt = Date.now() + 60000;
      voteStatus.textContent = '';
      voteCode.focus();
    } catch (error) {
      voteStatus.textContent = error.code === 'over_email_send_rate_limit' || error.code === 'over_request_rate_limit' ? '인증번호 발송 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' : '인증번호를 보내지 못했습니다. 잠시 후 다시 시도하거나 관리자에게 문의해 주세요.';
    } finally { sendingCode = false; submitting = false; refreshVote(); }
  }
  sendCode.addEventListener('click', sendVerificationCode);
  resendCode.addEventListener('click', sendVerificationCode);
  document.querySelector('#voteChangeEmail').addEventListener('click', () => {
    codeFields.hidden = true; emailFields.hidden = false; voteStatus.textContent = ''; voteEmail.focus();
  });
  function updateCodeBoxes() {
    voteCode.value = voteCode.value.replace(/[^0-9]/g, '').slice(0, 8);
    codeBoxes.forEach((box, index) => { box.textContent = voteCode.value[index] || ''; box.classList.toggle('filled', index < voteCode.value.length); });
  }
  voteCode.addEventListener('input', updateCodeBoxes);
  voteContinue.addEventListener('click', () => document.querySelector('#voteClose').click());
  voteForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (showClosed() || submitting || !currentApp || !requestedEmail || finished) return;
    if (voteEmail.value.trim().toLowerCase() + '@safience.com' !== requestedEmail) { voteStatus.textContent = '변경된 이메일로 인증번호를 다시 받아 주세요.'; return; }
    if (voteCode.value.length !== 8) { voteStatus.textContent = '이메일의 8자리 인증번호를 입력해 주세요.'; return; }
    const app = currentApp;
    if (!confirm(`${app.name}에 투표하시겠습니까? 제출 후 변경할 수 없습니다.`)) return;
    submitting = true; refreshVote();
    try {
      const session = await auth('verify', { email: requestedEmail, token: voteCode.value.trim(), type: 'email' });
      const result = await rpc('gallery_vote', { p_exhibit_id: app.id, p_test_key: beforeStart() ? localStorage.getItem('rn2026-exhibitor-key') : null }, session.access_token);
      finished = true;
      testFinished = result === 'test_duplicate' || result === 'test_ok';
      if (result === 'duplicate' || result === 'test_duplicate') {
        voteStatus.textContent = '이미 투표한 이메일 주소입니다. 도움이 필요하면 관리자에게 문의해 주세요.';
        showContact();
      } else if (result === 'ok' || result === 'test_ok') {
        voteForm.hidden = true; voteDone.hidden = false; voteContinue.hidden = false;
        if (result === 'ok') { try { localStorage.setItem(key, JSON.stringify({ exhibitId: app.id })); } catch {} }
        voteStatus.textContent = result === 'test_ok' ? '테스트 투표를 완료했습니다. 실제 집계에는 반영되지 않습니다.' : '투표를 완료했습니다. 한 번 제출한 투표는 변경할 수 없습니다.';
      } else { finished = false; throw new Error('예상하지 못한 응답'); }
    } catch (error) {
      voteStatus.textContent = error.code === 'otp_expired' || error.code === 'otp_disabled' ? '인증번호가 올바르지 않거나 만료되었습니다. 확인 후 다시 시도해 주세요.' : '인증 또는 투표 저장에 실패했습니다. 인증번호를 다시 받아 시도해 주세요.';
    } finally { submitting = false; refreshVote(); }
  });
  addEventListener('storage', event => { if (event.key === key) { refreshVote(); if (closed()) showClosed(); } });
  let previousState = '';
  setInterval(() => {
    const state = beforeStart() ? 'before' : closed() ? 'closed' : 'open';
    if (state !== previousState) {
      if (previousState === 'before' && state === 'open') {
        if (testFinished) { finished = false; testFinished = false; contact.hidden = true; }
        requestedEmail = ''; resendAt = 0; voteCode.value = ''; codeFields.hidden = true; emailFields.hidden = false; voteForm.hidden = false; voteDone.hidden = true; voteContinue.hidden = true; updateCodeBoxes();
      }
      previousState = state;
      if (state === 'open' && !finished && !requestedEmail) voteStatus.textContent = '';
      showClosed();
    }
    if (resendAt) refreshVote();
    else if (state === 'before' && !local) refreshCountdown();
  }, 1000);
  showClosed();
  return {
    enter() {
      return !showClosed();
    },
    allowExhibitor() { exhibitorAccess = true; showClosed(); if (beforeStart() && !requestedEmail && !finished) voteStatus.textContent = '이메일 인증 후 테스트 투표할 수 있습니다. 실제 집계에는 반영되지 않습니다.'; refreshVote(); },
    select(app) { currentApp = app; document.querySelector('#voteIcon').src = './assets/icons/' + app.id + '.png'; document.querySelector('#voteAuthor').textContent = app.author; document.querySelector('#voteCategory').textContent = app.tag; refreshVote(); }
  };
}
