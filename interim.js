const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.protocol === 'file:';const cutoff = Date.parse('2026-12-18T14:00:00+09:00');import * as THREE from 'three';async function totals(apps, signal) {  if (local) return [3, 2, 3, 2, 2, 4, 2];  const { supabaseUrl, supabaseAnonKey } = window.GALLERY_CONFIG;  const response = await fetch(supabaseUrl + '/rest/v1/rpc/gallery_interim_results', {    method: 'POST', signal, headers: { apikey: supabaseAnonKey, Authorization: 'Bearer ' + supabaseAnonKey }  });  if (!response.ok) throw new Error('Interim results unavailable');  const rows = await response.json();  return apps.map(app => rows.find(row => row.exhibit_id === app.id)?.votes ?? 0);}export function revealOrder(counts) {  const order = [];  for (let round = 0; round < Math.max(...counts); round++) {    const remaining = counts.flatMap((count, i) => count > round ? [i] : []);    while (remaining.length) {      order.push(remaining.splice(Math.floor(Math.random() * remaining.length), 1)[0]);    }  }  return order;}export function setupInterim(apps, ceremony) {  const button = document.querySelector('#interimButton');  function unlock() {    const remaining = cutoff - Date.now();    if (local || remaining <= 0) button.hidden = false;    else setTimeout(unlock, Math.min(remaining, 86400000));  }  unlock();  button.onclick = async () => {    const view = ceremony.openInterim();    const { root, stage, members, scene, camera, renderer } = view;    const panel = document.createElement('div');    panel.className = 'tally';    panel.innerHTML = `<header>${local ? '예시 데이터 · ' : ''}12.18 (금) 14:00 KST 기준</header>      <button aria-label="닫기">닫기 ×</button>      <div class="announcement" aria-live="polite">
        <div class="tally-logo" aria-hidden="true"><span>REACT NATIVE</span>Awards<em>.</em></div>
        <span class="tally-title">중간 집계</span>
      </div>      <div class="scores">${apps.map(app => `<div>${app.author}<b>0</b></div>`).join('')}</div>`;    stage.append(panel);    const caption = panel.querySelector('.announcement');    const scores = panel.querySelectorAll('b');    const controller = new AbortController();    const geometry = new THREE.BoxGeometry(.84, 1, .72);    const material = new THREE.MeshStandardMaterial({ color: 0xb98747 });    const stands = members.map(() => new THREE.Mesh(geometry, material));    scene.add(...stands);    let frame, timer, rising, last = performance.now();    const heights = members.map(() => 0);    members.forEach(person => {
      person.object.visible = true;
      person.setState('idle');
    });
    function render(now) {      const dt = Math.min(.1, (now - last) / 1000);      last = now;      const spacing = Math.min(1.2, camera.aspect * camera.position.z * .083);      members.forEach((person, i) => {        const stand = stands[i];        const x = (i - 3) * spacing;        const y = rising?.index === i
          ? THREE.MathUtils.lerp(rising.from, heights[i], THREE.MathUtils.smoothstep(now - rising.start, 0, 1300))
          : heights[i];        stand.scale.set(spacing, y + .32, 1);        stand.position.set(x, (y - .32) / 2, 0);        person.object.position.set(x, y, 0);        person.object.rotation.y = 0;        person.update(dt);        const point = stand.position.clone().project(camera);        scores[i].parentElement.style.left = (point.x + 1) * 50 + '%';      });      renderer.render(scene, camera);      frame = requestAnimationFrame(render);    }    function close() {      controller.abort();      cancelAnimationFrame(frame);      clearTimeout(timer);      scene.remove(...stands);      geometry.dispose();      material.dispose();      panel.remove();      view.close();      button.focus();    }    const exit = panel.querySelector('button');    exit.onclick = close;    exit.focus();    document.addEventListener('keydown', event => {      if (event.key === 'Escape') close();    }, { signal: controller.signal });    render(performance.now());    root.classList.add('curtain-open');    let counts;    try {      counts = await totals(apps, controller.signal);    } catch {      caption.textContent = '집계를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.';      return;    }    if (controller.signal.aborted) return;    const order = revealOrder(counts);    const peak = Math.max(...counts);
    const participation = document.createElement('small');
    participation.textContent = `${order.length}명이 현재까지 참여해 주셨습니다.`;
    if (!peak) {
      caption.textContent = "중간 집계";
      caption.append(participation);
      return;
    }
    let cursor = 0;
    function reveal() {
      if (cursor === order.length) {
        const leaders = [];
        members.forEach((person, i) => {
          if (counts[i] === peak) {
            leaders.push(apps[i].author);
            person.setState('clap');
            scores[i].parentElement.classList.add('leader');
          }
        });
        caption.textContent = `현재 ${leaders.length > 1 ? '공동 ' : ''}1등 ${leaders.join(', ')}님, 축하드립니다!`;
        caption.append(participation);
        return;
      }
      const i = order[cursor++];
      rising = { index: i, from: heights[i], start: performance.now() };
      const votes = Number(scores[i].textContent) + 1;
      scores[i].textContent = votes;
      heights[i] = 1.32 * votes / peak;
      timer = setTimeout(reveal, 1700);
    }
    timer = setTimeout(reveal, 4000);
  };
}
