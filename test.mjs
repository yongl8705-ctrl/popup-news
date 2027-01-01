import{extract,merge,period,today}from"./popup-rules.mjs";import assert from"node:assert/strict";
const at=Date.parse("2026-12-30T10:00:00+09:00"),now=Date.parse("2027-01-02T06:00:00+09:00");
const A=[
["가","더현대 서울은 1월 2일부터 17일까지 지하 1층 행사장에서 모형 자동차 브랜드 ‘미니지티(MINI GT)’ 팝업스토어를 진행한다. 판교점에선 1월 2일부터 14일까지 5층에서 ‘포켓몬 포코피아’ 팝업스토어를 진행한다. 무역센터점은 지하 1층에서 1월 4일부터 17일까지 디저트 전문점 ‘윤숲’ 팝업스토어를 연다. 더현대 서울은 지하 1층에서 1월 4일부터 17일까지 성수동 디저트 브랜드 ‘아바(AVA)’ 팝업스토어를 운영한다."],
["나","더현대 서울은 1월 2~17일 지하 1층에서 모형 자동차 브랜드 '미니지티(MINI GT)' 팝업스토어를 연다. 디저트 팝업스토어는 1월 4~17일 진행된다. 무역센터점에서는 디저트 전문점 윤숲을, 더현대 서울에서는 디저트 브랜드 아바(AVA)를 만날 수 있다."],
["다","무역센터점 지하 1층에서는 1월 4일부터 17일까지 제철 과일을 쓰는 ‘윤숲’ 팝업이 열려 후르츠산도를 선보인다."],
["라","꾸로셰는 1월 11일부터 이구홈 성수에서 팝업을 연다. 밴드 ‘술탄 오브 더 디스코’는 1월 15일부터 성수에서 팝업을 연다."],
];
const f=A.flatMap(([source,t])=>extract(t,{at,source}));const r=merge([],f,now);
const show=l=>l.map(x=>`${x.area} / ${x.name} / ${x.place} / ${x.start}~${x.end}`);
console.log("올림",show(r.live));console.log("대기",show(r.wait));
assert.deepEqual(r.live.map(x=>x.name).sort(),["미니지티","윤숲"]);
assert.deepEqual(r.wait.map(x=>x.name),["아바"]);assert(!f.some(x=>/포켓몬|술탄/.test(x.name)));
assert.deepEqual(period("오는 24일부터 내년 1월 10일까지",Date.parse("2026-12-18T10:00:00+09:00")),{start:"2026-12-24",end:"2027-01-10"});
assert.equal(period("2월 30일부터 31일까지",at),null);
// 끝나는 날까지는 남고, 다음 날에는 지워진다
const z=d=>merge([...r.live,...r.wait],[],Date.parse(d)).live.length;
assert.equal(z("2027-01-17T23:59:00+09:00"),2);assert.equal(z("2027-01-18T06:00:00+09:00"),0);
// 끝나는 날이 서로 다르면 올리지 않는다
const c=merge([],[...extract("더현대 서울은 1월 2일부터 17일까지 ‘가나다’ 팝업을 연다.",{at,source:"가"}),...extract("더현대 서울은 1월 2일부터 15일까지 ‘가나다’ 팝업을 연다.",{at,source:"나"})],now);assert.equal(c.live.length,0);
// 같은 언론사 기사 두 개는 한 곳으로 센다
const d=merge([],[1,2].flatMap(()=>extract("더현대 서울은 1월 2일부터 17일까지 ‘가나다’ 팝업을 연다.",{at,source:"가"})),now);assert.equal(d.live.length,0);
console.log("모두 통과",today(now));
