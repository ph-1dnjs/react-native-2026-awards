// Awards are derived only from the server's closed-exhibition aggregates.
export function selectAwards(stats, apps) {
  const byId = new Map(apps.map(app => [app.id, app]));
  const totals = stats.reduce((sum, row) => sum + Number(row.votes || 0), 0);
  const categories = [
    { key: 'applause', name: '환호상', metric: n => `받은 박수 ${n.toLocaleString('ko-KR')}회`, explanation: n => `관람객에게 ${n.toLocaleString('ko-KR')}회의 박수를 받아 환호상을 수상하게 되었습니다.` },
    { key: 'npc_dialogues', name: '수다쟁이상', metric: n => `NPC 대화 ${n.toLocaleString('ko-KR')}회`, explanation: n => `NPC가 관람객과 ${n.toLocaleString('ko-KR')}번 대화해 수다쟁이상을 수상하게 되었습니다.` },
    { key: 'guestbook', name: '따뜻한 한마디상', metric: n => `방명록 ${n.toLocaleString('ko-KR')}개`, explanation: n => `따뜻한 방명록 ${n.toLocaleString('ko-KR')}개가 모여 따뜻한 한마디상을 수상하게 되었습니다.` },
    { key: 'votes', name: '인기상', metric: n => `득표율 ${(n / totals * 100).toFixed(1)}% · ${n.toLocaleString('ko-KR')}표 / ${totals.toLocaleString('ko-KR')}표`, explanation: n => `${totals.toLocaleString('ko-KR')}표 중 ${n.toLocaleString('ko-KR')}표, ${(n / totals * 100).toFixed(1)}%의 득표율로 인기상을 수상하게 되었습니다.` }
  ];
  return categories.flatMap(category => {
    const rows = stats.filter(row => byId.has(row.exhibit_id));
    const maximum = Math.max(0, ...rows.map(row => Number(row[category.key]) || 0));
    if (!maximum) return [];
    const winners = rows.filter(row => Number(row[category.key]) === maximum).sort((a, b) => a.exhibit_id.localeCompare(b.exhibit_id));
    return winners.map(row => ({
      category: category.name, exhibitId: row.exhibit_id, app: byId.get(row.exhibit_id),
      metric: category.metric(maximum),
      explanation: `${category.explanation(maximum)}${winners.length > 1 ? ' 같은 기록으로 공동 수상하셨습니다.' : ''} 축하합니다!`
    }));
  });
}
