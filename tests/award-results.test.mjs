import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../award-results.js', import.meta.url), 'utf8');
const { selectAwards } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const apps = [{ id: 'snap', name: 'Snap', author: '코비' }, { id: 'where', name: '어디쯤', author: '아르민' }, { id: 'inuna', name: 'inuna', author: '우나' }];
const stats = [
  { exhibit_id: 'snap', votes: 10, applause: 80, npc_dialogues: 2, guestbook: 0 },
  { exhibit_id: 'where', votes: 10, applause: 80, npc_dialogues: 9, guestbook: 3 },
  { exhibit_id: 'inuna', votes: 5, applause: 1, npc_dialogues: 0, guestbook: 8 }
];
const awards = selectAwards(stats, apps);
assert.deepEqual(awards.map(a => [a.category, a.exhibitId]), [['환호상','snap'],['환호상','where'],['수다쟁이상','where'],['따뜻한 한마디상','inuna'],['인기상','snap'],['인기상','where']]);
assert.match(awards[0].explanation, /공동 수상/);
assert.match(awards[4].metric, /40\.0%.*10표 \/ 25표/);
assert.deepEqual(selectAwards(stats.map(row => ({ ...row, votes: 0, applause: 0, npc_dialogues: 0, guestbook: 0 })), apps), []);
assert.equal(selectAwards([{ ...stats[0], applause: 4 }, { ...stats[1], applause: 0 }, { ...stats[2], applause: 0 }], apps).filter(a => a.category === '환호상').length, 1);
console.log('부문 순서, 공동 수상, 득표율, 무기록, 단독 수상 검증 통과');
