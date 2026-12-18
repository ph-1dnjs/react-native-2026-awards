import * as THREE from 'three';
import { createParticipant, createRandomVisitor, MEMBERS } from './participant.js';
import { selectAwards } from './award-results.js';

// The order matches the exhibition's participant-to-character mapping.
const memberByExhibit = { eonmyeongnok: 2, snap: 1, where: 0, sketchcatch: 3, ilguda: 4, harugi: 5, inuna: 6 };
const bannerByExhibit = { eonmyeongnok: './assets/ads/ad-3.png', snap: './assets/ads/snap.png', where: './assets/ads/where.png', sketchcatch: './assets/ads/ad-2.png', ilguda: './assets/ads/ilguda.png', inuna: './assets/ads/inuna.png' };

export function setupCeremony(apps, { preview = false, previewAwards = [] } = {}) {
  const root = document.createElement('section');
  root.id = 'ceremony';
  root.hidden = true;
  root.innerHTML = '<div class="ceremony-header"><span>REACT NATIVE STUDY · 2026</span><button type="button" class="ceremony-results">투표 결과 보기</button></div><div class="ceremony-stage"><div class="stage-darkness" aria-hidden="true"></div><div class="ceremony-show-intro" aria-label="RN 스터디 시상식 인트로"><iframe class="intro-timelapse" title="시상식 타임랩스" tabindex="-1" aria-hidden="true"></iframe><div class="intro-dim"></div><div class="intro-scene intro-scene-one"><p>한 해 동안,<br>모두의 노력이 모여</p></div><div class="intro-scene intro-scene-two"><p>각자의 개성이 담긴<br>앱이 탄생했습니다</p></div><div class="intro-scene intro-scene-final"><strong>RN<br>AWARDS</strong><span>2026</span></div></div><div class="ceremony-lights" aria-hidden="true"><i></i><i></i><i></i></div><div class="ceremony-screen"><img class="ceremony-banner" alt="" hidden><small>REACT NATIVE STUDY PRESENTS</small><strong>RN AWARDS <em>2026</em></strong><span class="ceremony-category">시상식 준비 중</span><span class="ceremony-recipient"></span><span class="ceremony-metric"></span></div><div class="ceremony-bubble ceremony-host-bubble" aria-live="polite"></div><div class="ceremony-bubble ceremony-winner-bubble"></div><div class="ceremony-curtain"><div class="curtain-left"></div><div class="curtain-right"></div><div class="curtain-intro"><span>REACT NATIVE STUDY PRESENTS</span><strong>RN AWARDS 2026</strong><button type="button" class="ceremony-start">시상식 보기 ✦</button><p class="ceremony-load-status" role="status" hidden></p></div></div></div><div class="ceremony-footer"><span>RN AWARDS 2026 · AWARD CEREMONY</span><button type="button" class="ceremony-replay">다시 보기 ↺</button></div>';
  document.body.appendChild(root);
  const stage = root.querySelector('.ceremony-stage');
  const introFrame = root.querySelector('.intro-timelapse');
  introFrame.src = './assets/cokacmotion/160-time-lapse/?render=1&v=perf3';
  let introFrameBusy = false, lastIntroFrame = -1;
  const banner = root.querySelector('.ceremony-banner');
  const category = root.querySelector('.ceremony-category');
  const recipient = root.querySelector('.ceremony-recipient');
  const metric = root.querySelector('.ceremony-metric');
  root.querySelector('.ceremony-replay').hidden = !preview;
  if (preview) {
    root.classList.add('is-preview');
    root.querySelector('.ceremony-header span').textContent = '미리보기 · 수상자와 수치는 모두 예시입니다';
    root.querySelector('.ceremony-results').hidden = true;
    const finaleButton = document.createElement('button');
    finaleButton.type = 'button'; finaleButton.textContent = '인기상부터 미리보기 ✦';
    finaleButton.onclick = () => {
      prepare();
      const now = performance.now();
      const popularityIndex = awards.findIndex(award => award.category === '인기상');
      const startIndex = popularityIndex < 0 ? Math.max(0, awards.length - 1) : popularityIndex;
      introEndAt = now - 2000 - (openingDuration + startIndex * 19) * 1000;
      last = now; root.querySelector('.ceremony-start').hidden = true;
      frame = requestAnimationFrame(animate);
    };
    root.querySelector('.ceremony-footer').prepend(finaleButton);
  }
  const hostBubble = root.querySelector('.ceremony-host-bubble');
  const winnerBubble = root.querySelector('.ceremony-winner-bubble');
  const opening = [
    '안녕하세요! RN 스터디 시상식의 사회를 맡게 되어 영광입니다!',
    '그동안 보내주신 많은 관심과 따뜻한 응원 덕분에 전시를 무사히 마칠 수 있었습니다. 함께해 주신 모든 분께 진심으로 감사드립니다.',
    '그럼 한 해 동안 빛난 작품들과 참가자들을 위한 RN AWARDS 2026 시상식을 시작하겠습니다!'
  ];
  const openingDuration = 21;
  let awards = preview ? previewAwards.map(award => ({ ...award, app: apps.find(app => app.id === award.exhibitId) })).filter(award => award.category && award.app && memberByExhibit[award.exhibitId] !== undefined) : [];
  let awardsState = preview ? 'ready' : 'idle';
  const loadStatus = root.querySelector('.ceremony-load-status');
  const startButton = root.querySelector('.ceremony-start');
  async function loadAwards() {
    if (awardsState === 'loading') return;
    awardsState = 'loading'; startButton.disabled = true; loadStatus.hidden = false;
    loadStatus.textContent = '전시 결과를 불러오는 중입니다…';
    try {
      const config = window.GALLERY_CONFIG || {};
      if (!config.supabaseUrl || !config.supabaseAnonKey) throw new Error('서버 설정이 없습니다');
      const response = await fetch(config.supabaseUrl + '/rest/v1/rpc/gallery_award_stats', {
        method: 'POST', headers: { apikey: config.supabaseAnonKey, Authorization: 'Bearer ' + config.supabaseAnonKey, 'Content-Type': 'application/json' }, body: '{}'
      });
      if (!response.ok) throw new Error('집계 요청 실패');
      const stats = await response.json();
      const ids = new Set(stats.map(row => row.exhibit_id));
      if (!Array.isArray(stats) || ids.size !== apps.length || apps.some(app => !ids.has(app.id)) || stats.some(row => ['votes', 'applause', 'npc_dialogues', 'guestbook'].some(key => !Number.isSafeInteger(Number(row[key])) || Number(row[key]) < 0))) throw new Error('집계 형식 오류');
      awards = selectAwards(stats, apps);
      awardsState = 'ready'; loadStatus.hidden = true; startButton.textContent = '시상식 보기 ✦';
    } catch {
      awardsState = 'error'; loadStatus.textContent = '전시 결과를 불러오지 못했습니다. 다시 시도해 주세요.';
      startButton.textContent = '다시 시도';
    } finally { startButton.disabled = false; }
  }
  let renderer, scene, camera, host, lectern, winner, started = false, startedAt = 0, last = 0, frame, applauding = false, finaleApplausePlayed = false;
  const audience = [], finaleMembers = [];
  const confetti = document.createElement('div');
  confetti.className = 'ceremony-confetti'; confetti.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 60; i++) {
    const piece = document.createElement('i');
    piece.style.cssText = `--x:${(i * 37) % 100}%;--delay:${(i % 15) * -.23}s;--duration:${3 + (i % 7) * .3}s;--color:${['#f4ce72', '#f48ba3', '#a5d9ef', '#ffffff'][i % 4]}`;
    confetti.appendChild(piece);
  }
  stage.appendChild(confetti);
  const screenPoint = new THREE.Vector3();
  function projectPosition(object, height) {
    object.getWorldPosition(screenPoint);
    screenPoint.y += height;
    screenPoint.project(camera);
    return { x: (screenPoint.x * .5 + .5) * stage.clientWidth, y: (-screenPoint.y * .5 + .5) * stage.clientHeight };
  }
  function positionBubble(element, object) {
    const point = projectPosition(object, 1.8);
    const halfWidth = element.offsetWidth / 2;
    const x = Math.max(halfWidth + 8, Math.min(stage.clientWidth - halfWidth - 8, point.x));
    element.style.left = `${x}px`;
    element.style.setProperty('--bubble-tail-x', `${Math.max(16, Math.min(element.offsetWidth - 16, point.x - x + halfWidth))}px`);
    element.style.top = `${Math.max(element.offsetHeight + 8, point.y - 12)}px`;
  }
  function setLightPosition(prefix, object) {
    const point = projectPosition(object, .9);
    root.style.setProperty(`--${prefix}-light-x`, `${point.x}px`);
    root.style.setProperty(`--${prefix}-light-y`, `${point.y}px`);
  }
  const introSound = new Audio('./assets/audio/ceremony-intro.m4a');
  introSound.preload = 'auto';
  root.appendChild(introSound);
  introSound.loop = false;
  const introDuration = 16.672;
  let introEndAt = 0, introAudioUnavailable = false, runId = 0;
  const applause = new Audio('./assets/audio/ceremony-applause.mp3');
  root.appendChild(applause);
  applause.loop = true;
  applause.preload = 'auto';
  function stopApplause() { applause.pause(); applause.currentTime = 0; applauding = false; }

  function resize() {
    if (!renderer) return;
    const width = stage.clientWidth, height = stage.clientHeight;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.position.z = Math.max(10, 8 / camera.aspect);
    camera.lookAt(0, 1.6, 0);
    if (host) {
      host.object.position.x = Math.min(2.7, camera.aspect * 2.5); lectern.position.x = host.object.position.x;
      const spacing = Math.min(1.35, Math.max(.8, camera.aspect * 1.6));
      audience.forEach((person, index) => {
        const row = Math.floor(index / 5);
        person.object.position.x = ((index % 5) - 2 + (row === 1 ? .35 : 0)) * spacing;
      });
    }
    camera.updateProjectionMatrix();
  }
  function init() {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(36, 1, .1, 50);
    camera.position.set(0, 2.8, 10); camera.lookAt(0, 1.6, 0);
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    stage.prepend(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x77537b, 2.4));
    const light = new THREE.DirectionalLight(0xffe5bd, 2.2); light.position.set(1, 6, 5); scene.add(light);
    host = createRandomVisitor({ seed: 2026 });
    host.object.position.set(2.7, 0, 0); host.object.rotation.y = -.35; scene.add(host.object);
    lectern = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x352339, roughness: .42, metalness: .2 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xcba765, roughness: .35, metalness: .65 });
    const stand = new THREE.Mesh(new THREE.BoxGeometry(.85, .87, .34), wood); stand.position.y = .44; lectern.add(stand);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.04, .1, .53), gold); top.position.y = .91; lectern.add(top);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(.72, .035, .015), gold); trim.position.set(0, .55, .18); lectern.add(trim);
    lectern.position.z = .48; scene.add(lectern);
    for (let i = 0; i < 15; i++) {
      const person = createRandomVisitor({ seed: 420 + i * 103 });
      const row = Math.floor(i / 5);
      person.object.position.set(0, -2.05 + row * .18, 2.2 - row * .55 + (i % 2) * .1);
      person.object.rotation.y = Math.PI;
      person.object.scale.setScalar(.7);
      scene.add(person.object); audience.push(person);
    }
    for (const [id, memberIndex] of Object.entries(memberByExhibit)) {
      const person = createParticipant(MEMBERS[memberIndex], { seed: memberIndex * 41.7 });
      const app = apps.find(item => item.id === id);
      if (app?.screens?.[0]) person.setScreen(app.screens[0]);
      person.object.visible = false; person.object.scale.setScalar(.72);
      scene.add(person.object); finaleMembers.push(person);
    }
    addEventListener('resize', resize); resize();
  }
  function prepare() {
    runId++; stopApplause(); finaleApplausePlayed = false; introSound.pause(); introSound.currentTime = 0; introSound.volume = 1; cancelAnimationFrame(frame);
    root.querySelector('.ceremony-start').disabled = awardsState === 'loading';
    root.classList.remove('curtain-open', 'suspense', 'award-revealed', 'intro-playing', 'lights-off', 'host-lit', 'winner-lit', 'finale');
    finaleMembers.forEach(person => { person.object.visible = false; });
    if (host) host.object.visible = true;
    if (lectern) lectern.visible = true;
    root.querySelector('.ceremony-start').hidden = false;
  }
  async function replay() {
    const thisRun = ++runId;
    finaleApplausePlayed = false;
    const startButton = root.querySelector('.ceremony-start');
    startButton.disabled = true;
    if (winner) { scene.remove(winner.object); winner = null; }
    stopApplause();
    introSound.pause(); introSound.currentTime = 0; introSound.volume = 1;
    let video = introFrame.contentWindow?.__video;
    for (let i = 0; i < 50 && !video?.ready && thisRun === runId; i++) {
      await new Promise(resolve => setTimeout(resolve, 100));
      video = introFrame.contentWindow?.__video;
    }
    if (thisRun !== runId) return;
    if (video?.ready) await video.seek(0).catch(() => {});
    if (thisRun !== runId) return;
    lastIntroFrame = 0; introEndAt = 0; introAudioUnavailable = false;
    try { await introSound.play(); } catch { introAudioUnavailable = true; }
    if (thisRun !== runId) { introSound.pause(); return; }
    startedAt = performance.now(); last = startedAt;
    root.classList.add('intro-playing');
    startButton.hidden = true; startButton.disabled = false;
    cancelAnimationFrame(frame); frame = requestAnimationFrame(animate);
  }
  function animate(now) {
    frame = requestAnimationFrame(animate);
    const dt = Math.min((now - last) / 1000, .06); last = now;
    const introTime = introAudioUnavailable ? Math.max(0, (now - startedAt) / 1000) : introSound.currentTime;
    if (!introEndAt && (introSound.ended || (introAudioUnavailable && introTime >= introDuration))) introEndAt = now;
    const introPlaying = !introEndAt;
    const untilOpening = introPlaying ? 2 : (introEndAt + 2000 - now) / 1000;
    root.classList.toggle('intro-playing', introPlaying);
    if (introPlaying) {
      const t = Math.max(0, Math.min(10, introTime / introDuration * 10));
      const video = introFrame.contentWindow?.__video;
      if (video?.ready && !introFrameBusy && t - lastIntroFrame >= 1 / 75) {
        introFrameBusy = true; lastIntroFrame = t;
        video.seek(t).catch(() => {}).finally(() => { introFrameBusy = false; });
      }
    }
    root.classList.toggle('curtain-open', !introPlaying);
    root.classList.toggle('lights-off', !introPlaying && untilOpening > 0);
    root.classList.toggle('host-lit', !introPlaying && untilOpening <= 0);
    hostBubble.hidden = introPlaying || untilOpening > 0;
    const elapsed = Math.max(0, -untilOpening);
    host.setState('idle'); host.update(dt);
    let audienceApplauds = false;
    if (elapsed < openingDuration) {
      banner.hidden = true;
      category.textContent = '시상식에 오신 것을 환영합니다';
      recipient.textContent = ''; metric.textContent = '';
      hostBubble.textContent = opening[elapsed < 6 ? 0 : elapsed < 15 ? 1 : 2];
      winnerBubble.hidden = true;
    } else if (!awards.length) {
      banner.hidden = true;
      category.textContent = '시상식 준비 중'; recipient.textContent = ''; metric.textContent = '';
      hostBubble.textContent = '시상 기준에 해당하는 기록이 없어 발표할 수상자가 없습니다. 참여해 주셔서 감사합니다.';
      winnerBubble.hidden = true;
    } else {
      const awardsElapsed = elapsed - openingDuration;
      const duration = 19, index = Math.min(Math.floor(awardsElapsed / duration), awards.length - 1);
      const award = awards[index];
      const isFirstInCategory = index === 0 || awards[index - 1].category !== award.category;
      const finalAward = award.category === '인기상' && isFirstInCategory;
      const finished = awardsElapsed >= awards.length * duration;
      const phase = awardsElapsed - index * duration - (finalAward ? 2 : 0);
      if (winner?.awardIndex !== index) {
        if (winner) scene.remove(winner.object);
        winner = createParticipant(MEMBERS[memberByExhibit[award.exhibitId]], { seed: index * 41.7 });
        if (award.app.screens?.[0]) winner.setScreen(award.app.screens[0]);
        winner.awardIndex = index; scene.add(winner.object);
        banner.src = bannerByExhibit[award.exhibitId] || award.app.screens?.[0] || '';
        banner.alt = `${award.app.name} 작품 이미지`;
      }
      banner.hidden = phase < 5 || finished;
      root.classList.toggle('award-revealed', phase >= 5 && !finished);
      root.classList.toggle('winner-lit', phase >= 5 && phase < 16 && !finished);
      root.classList.toggle('host-lit', !(phase >= 5 && phase < 16 && !finished));
      category.textContent = award.category; recipient.textContent = phase >= 5 && !finished ? `${award.app.author} · ${award.app.name}` : '';
      metric.textContent = phase >= 5 && !finished ? (award.metric || '') : '';
      root.classList.toggle('suspense', !finished && phase >= 2 && phase < 5);
      hostBubble.textContent = finished ? '이제 모든 시상이 끝났습니다. 전시를 빛내 주신 모든 분들을 무대로 모시겠습니다!'  : phase < 2 ? (!isFirstInCategory ? `${award.category}의 공동 수상자를 발표하겠습니다.` : finalAward ? `대망의 마지막 시상입니다! 마지막 부문은 ${award.category}입니다.` : index === 0 ? `첫 번째는 ${award.category} 부문입니다.` : `다음 시상 부문은 ${award.category}입니다.`) : phase < 5 ? `${award.category}을 받게 될 참가자는... 두구두구!` : phase < 8 ? `${award.category}을 받게 된 참가자 ${award.app.author}님입니다! 축하합니다!` : (award.explanation || (award.metric ? `${award.metric}의 기록으로 수상하게 되었습니다. 축하합니다!` : `${award.app.author}님, 수상을 축하합니다!`));
      const shouldApplaud = !finished && phase >= 5 && phase < 12;
      audienceApplauds = shouldApplaud;
      if (shouldApplaud && !applauding) { applause.loop = true; applauding = true; applause.play().catch(() => {}); }
      if (!shouldApplaud && applauding) stopApplause();
      winner.object.visible = !finished && phase >= 5 && phase < 16;
      if (phase < 9) { winner.object.position.set(-4.4 + Math.max(0, phase - 5) * .8, 0, 0); winner.object.rotation.y = Math.PI / 2; winner.setState('walk'); }
      else if (phase < 12) { winner.object.position.set(-1.2, 0, 0); winner.object.rotation.y = 0; winner.setState('wave'); }
      else { winner.object.position.set(-1.2 - (phase - 12) * .8, 0, 0); winner.object.rotation.y = -Math.PI / 2; winner.setState('walk'); }
      winnerBubble.hidden = finished || phase < 9 || phase >= 12;
      winnerBubble.textContent = '감사합니다!';
      winner.update(dt);
      setLightPosition('winner', winner.object);
      if (!winnerBubble.hidden) positionBubble(winnerBubble, winner.object);
    }
    hostBubble.textContent = hostBubble.textContent.replace(/([.!?])\s+/g, '$1\n');
    const finaleTime = elapsed - openingDuration - (awards.length ? awards.length * 19 + 8 : 6);
    const finale = !introPlaying && untilOpening <= 0 && finaleTime >= 0;
    root.classList.toggle('finale', finale);
    if (finale) {
      root.classList.remove('host-lit', 'winner-lit', 'lights-off', 'suspense', 'award-revealed');
      host.object.visible = false; lectern.visible = false; hostBubble.hidden = true; winnerBubble.hidden = true;
      if (winner) winner.object.visible = false;
      banner.hidden = true; category.textContent = '함께해 주셔서 감사합니다!'; recipient.textContent = ''; metric.textContent = '';
      audienceApplauds = true;
      if (!finaleApplausePlayed) {
        stopApplause(); finaleApplausePlayed = true; applause.loop = false;
        applause.play().catch(() => {});
      }
      finaleMembers.forEach((person, index) => {
        const target = (index - (finaleMembers.length - 1) / 2) * .72;
        const entranceTime = finaleTime - (finaleMembers.length - 1 - index) * .7;
        const start = -5.5;
        const x = Math.min(target, start + Math.max(0, entranceTime) * 2.5);
        person.object.visible = entranceTime >= 0;
        person.object.position.set(x, 0, 0);
        person.object.rotation.y = x < target ? Math.PI / 2 : 0;
        person.setState(x < target ? 'walk' : 'wave'); person.update(dt);
      });
    }
    for (const person of audience) {
      person.setState(audienceApplauds ? 'clap' : 'idle');
      person.update(dt);
    }
    if (!introPlaying) {
      camera.updateMatrixWorld();
      if (root.classList.contains('award-revealed')) {
        const screenRect = root.querySelector('.ceremony-screen').getBoundingClientRect();
        const stageRect = stage.getBoundingClientRect();
        root.style.setProperty('--screen-left', `${screenRect.left - stageRect.left}px`);
        root.style.setProperty('--screen-top', `${screenRect.top - stageRect.top}px`);
        root.style.setProperty('--screen-width', `${screenRect.width}px`);
        root.style.setProperty('--screen-height', `${screenRect.height}px`);
      }
      setLightPosition('host', host.object);
      if (!hostBubble.hidden) positionBubble(hostBubble, host.object);
      renderer.render(scene, camera);
    }
  }
  const returnButton = document.createElement('button');
  returnButton.type = 'button'; returnButton.textContent = '시상식 보기';
  returnButton.onclick = () => { root.hidden = false; resize(); prepare(); if (awardsState !== 'ready') loadAwards(); };
  if (!preview) document.querySelector('#voteResults').appendChild(returnButton);
  root.querySelector('.ceremony-start').onclick = () => { if (awardsState === 'error') loadAwards(); else if (awardsState === 'ready') replay(); };
  root.querySelector('.ceremony-replay').onclick = prepare;
  root.querySelector('.ceremony-results').onclick = () => { root.hidden = true; prepare(); document.querySelector('#overlay').style.display = 'grid'; };
  return {
    openInterim() {
      root.hidden = false;
      if (!started) { started = true; init(); }
      prepare();
      resize();
      root.classList.add('interim');
      host.object.visible = lectern.visible = false;
      audience.forEach(person => { person.object.visible = false; });
      const members = apps.map(app => finaleMembers[Object.keys(memberByExhibit).indexOf(app.id)]);
      return {
        root, stage, members, scene, camera, renderer,
        close() {
          root.hidden = true;
          root.classList.remove('interim');
          audience.forEach(person => { person.object.visible = true; });
          prepare();
        }
      };
    },
    show() {
      root.hidden = false;
      if (!started) { started = true; init(); }
      resize(); prepare();
      if (!preview && awardsState !== 'ready') loadAwards();
    }
  };
}
