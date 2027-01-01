// 기사 글에서 팝업 이름, 장소, 기간을 뽑는 규칙. 셋 중 하나라도 분명하지 않으면 버린다.
export const PLACES=[
  ["더현대 서울",/더현대\s?서울/,"더현대 서울"],
  ["강남",/신세계(?:백화점)?\s?강남점/,"신세계 강남점"],
  ["강남",/(?:현대백화점\s?)?무역센터점/,"현대 무역센터점"],
  ["강남",/압구정본점/,"현대 압구정본점"],
  ["강남",/코엑스/,"코엑스"],
  ["강남",/레드버튼\s?컬[쳐처]스테이지/,"레드버튼 컬쳐스테이지"],
  ["강남",/강남역|신사동|가로수길|도산공원|압구정|청담/,null],
  ["성수",/올리브영N\s?성수/,"올리브영N 성수"],
  ["성수",/이구홈\s?성수/,"이구홈 성수"],
  ["성수",/성수동?(?![가-힣])|성수(?:동|역)/,null],
];
// 우리가 다루지 않는 곳. 같은 문장에 섞이면 어느 곳 날짜인지 모르므로 버린다.
const OTHER=/판교점|잠실|홍대|센텀|부산|대구|광주|대전|인천|수원|용산|한남|목동점|천호점|신촌점|본점|월드몰|스타필드\s?(?!코엑스)/;
const DAY=864e5,kst=t=>new Date(t+324e5),iso=(y,m,d)=>{const t=new Date(Date.UTC(y,m-1,d));return t.getUTCMonth()==m-1&&t.getUTCDate()==d?t.toISOString().slice(0,10):null};
export const today=(now=Date.now())=>kst(now).toISOString().slice(0,10);
// 연도가 없으면 기사 날짜에서 가장 가까운 해로 본다
const near=(m,d,at)=>{const y=kst(at).getUTCFullYear();return[y-1,y,y+1].map(y=>iso(y,m,d)).filter(Boolean).sort((a,b)=>Math.abs(Date.parse(a)-at)-Math.abs(Date.parse(b)-at))[0]||null};
export function period(s,at){
  let m=s.match(/(?:(\d{4})년\s*)?(?:(\d{1,2})월\s*)?(\d{1,2})일(?:\([^)]*\))?\s*(?:부터|~|∼|-)\s*(?:(내년|다음\s?해|\d{4}년)\s*)?(?:(\d{1,2})월\s*)?(\d{1,2})일/)||s.match(/()(\d{1,2})월\s*(\d{1,2})\s*[~∼-]\s*()()(\d{1,2})일/);
  if(!m)return null;
  const p=kst(at),sm=+m[2]||p.getUTCMonth()+1,start=m[1]?iso(+m[1],sm,+m[3]):near(sm,+m[3],at);if(!start)return null;
  const sy=+start.slice(0,4),em=+m[5]||sm;let ey=/^\d{4}/.test(m[4]||"")?parseInt(m[4]):sy;
  let end=iso(ey,em,+m[6]);if(end&&end<start&&!/^\d/.test(m[4]||""))end=iso(ey+1,em,+m[6]);
  if(!end||end<start||Date.parse(end)-Date.parse(start)>200*DAY)return null;
  return{start,end};
}
const Q=/[‘'“"「『<〈]([^‘’'“”"「」『』<>〈〉]{2,40})[’'”"」』>〉]/g;
function nameOf(s){
  // '이름' 팝업 : 따옴표 바로 뒤 25자 안에 팝업이 나오는 것만
  const hit=[...s.matchAll(Q)].filter(m=>/^\s*(?:[가-힣A-Za-z\s]{0,25})?팝업/.test(s.slice(m.index+m[0].length)));
  const names=[...new Set(hit.map(m=>m[1].trim()))];
  return names.length==1&&!/팝업\s*(스토어)?$/.test(names[0])?names[0]:null;
}
export const key=n=>n.replace(/\([^)]*\)/g,"").replace(/[^가-힣0-9A-Za-z]/g,"").toLowerCase();
export function extract(text,{at,source}){
  const out=[];
  for(const s of text.replace(/\s+/g," ").split(/(?<=[다요]\.)\s*|(?<=[.!?])\s+(?=[가-힣‘'“"])/)){
    if(!/팝업/.test(s)||OTHER.test(s.replace(/압구정본점/g,"")))continue;
    let hit=PLACES.filter(p=>p[1].test(s));const named=hit.filter(h=>h[2]);if(named.length)hit=named; // 건물 이름이 있으면 그곳이 장소
    if(!hit.length||new Set(hit.map(h=>h[0])).size>1)continue;if(new Set(named.map(h=>h[2])).size>1)continue;
    const per=period(s,at),name=nameOf(s);if(!per||!name)continue;
    const fl=s.match(/지하\s?\d층|(?<!\d)\d{1,2}층/)?.[0];
    out.push({area:hit[0][0],name:name.replace(/\s*\([^)]*\)/g,"").trim(),place:(named[0]?.[2]||hit[0][0])+(fl?" "+fl.replace(/지하\s?/,"지하 "):""),...per,
      book:/사전\s?예약|예약제|예매/.test(s),paid:/입장권|관람권|입장료\s?\d/.test(s),source,at});
  }
  return out;
}
// 서로 다른 언론사 두 곳 이상에서 이름, 지역, 끝나는 날이 같아야 올린다. 끝난 것은 지운다.
export function merge(old,fresh,now=Date.now()){
  const t=today(now),all=new Map();
  for(const x of[...old,...fresh.map(f=>({...f,seen:[{s:f.source,end:f.end,at:f.at}]}))]){
    const k=x.area+"|"+key(x.name),p=all.get(k);
    if(!p){all.set(k,{...x,seen:[...x.seen]});continue}
    for(const v of x.seen){const i=p.seen.findIndex(q=>q.s==v.s);if(i<0)p.seen.push(v);else if(v.at>=p.seen[i].at)p.seen[i]=v}
    if(x.at>p.at)Object.assign(p,{start:x.start,at:x.at,place:x.place.length>=p.place.length?x.place:p.place});
    p.book||=x.book;p.paid||=x.paid;
  }
  const list=[...all.values()].map(x=>{const n={};x.seen.forEach(v=>n[v.end]=(n[v.end]||0)+1);const[end,c]=Object.entries(n).sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1))[0];return{...x,end,ok:c>=2}}).filter(x=>x.end>=t);
  return{live:list.filter(x=>x.ok),wait:list.filter(x=>!x.ok)};
}
