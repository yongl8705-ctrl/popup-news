// 한국관광공사 국문 관광정보 서비스에서 전국 축제와 행사를 받아 docs/events.json으로 저장한다. 설치할 것 없음(Node 18+)
import{readFile,writeFile,mkdir}from"node:fs/promises";
const KEY=(process.env.DATA_GO_KR_KEY||"").trim(),BASE=process.env.BASE||"https://apis.data.go.kr/B551011/KorService2",OUT=process.env.OUT||"docs/events.json";
if(!KEY){console.log("인증키가 없어요. 저장소 비밀 값 DATA_GO_KR_KEY를 확인하세요.");process.exit(1)}
const DAY=864e5,ymd=t=>new Date(t+324e5).toISOString().slice(0,10),now=Date.now(),today=ymd(now),far=ymd(now+90*DAY);
const SK=/%[0-9A-F]{2}/i.test(KEY)?KEY:encodeURIComponent(KEY);
// 오류 글에 인증키가 섞여 나오지 않게 지운다
const hide=s=>String(s).split(KEY).join("(키)").split(SK).join("(키)").replace(/\s+/g," ").slice(0,200);
async function call(op,q){
  for(let n=0;;n++)try{
    const r=await fetch(`${BASE}/${op}?serviceKey=${SK}&MobileOS=ETC&MobileApp=weekend&_type=json&${new URLSearchParams(q)}`,{signal:AbortSignal.timeout(2e4)}),t=await r.text();
    let j;try{j=JSON.parse(t)}catch{throw Error(`${r.status} ${t}`)}
    const h=j.response?.header;if(h?.resultCode!=="0000")throw Error(`${r.status} ${t}`);
    const b=j.response.body,i=b.items?.item;return{total:+b.totalCount||0,items:i?[].concat(i):[]};
  }catch(e){if(n>1)throw Error(hide(e.message));await new Promise(r=>setTimeout(r,2e3*(n+1)))}
}
const SIDO=[["서울",/^서울/,"11"],["부산",/^부산/,"26"],["대구",/^대구/,"27"],["인천",/^인천/,"28"],["광주",/^(광주광역|전남광주통합특별시\s*(동구|서구|남구|북구|광산구))/,"29"],["대전",/^대전/,"30"],["울산",/^울산/,"31"],["세종",/^세종/,"36"],["경기",/^경기/,"41"],["강원",/^강원/,"51"],["충북",/^충(청)?북/,"43"],["충남",/^충(청)?남/,"44"],["전북",/^전(라)?북/,"52"],["전남",/^전(라)?남/,"46"],["경북",/^경(상)?북/,"47"],["경남",/^경(상)?남/,"48"],["제주",/^제주/,"50"]];
const sido=x=>(SIDO.find(s=>s[1].test(x.addr1||""))||SIDO.find(s=>String(x.lDongRegnCd||"").startsWith(s[2])))?.[0]||null;
// 공공누리 1유형과 3유형(변경 금지) 사진만 쓴다. 3유형은 앱이 자르지 않고 그대로 보여 준다
const photo=x=>/^Type[13]$/.test(x.cpyrhtDivCd||"")&&x.firstimage?{img:x.firstimage.replace(/^http:/,"https:"),lic:x.cpyrhtDivCd}:{img:"",lic:""};
// 소개 글에서 어떤 곳인지 알려 주는 한두 문장만 골라 앱 말투로 바꾼다
const soft=s=>s.replace(/([가-힣])(이다|입니다)([.!])$/,(m,c,_,p)=>c+((c.charCodeAt(0)-44032)%28?"이에요":"예요")+p).replace(/(있|없)(다|습니다)([.!])$/,"$1어요$3").replace(/([았었였했됐겠갔왔])(다|습니다)([.!])$/,"$1어요$3").replace(/(한다|합니다)([.!])$/,"해요$2").replace(/(된다|됩니다)([.!])$/,"돼요$2").replace(/(준다|줍니다)([.!])$/,"줘요$2").replace(/(진다|집니다)([.!])$/,"져요$2").replace(/(많|좋|않)(다|습니다)([.!])$/,"$1아요$3");
const brief=(s,name="")=>{
  const t=un(s),all=(t.match(/\S.*?[다요죠][.!](?=\s|$|[가-힣(‘'"])/g)||[]).slice(0,6).map(v=>{v=v.trim();const k=v.startsWith(name)&&name?v.slice(name.length).match(/^\s*(\([^)]*\))?\s*(은|는)\s+/):null;return k?v.slice(name.length+k[0].length):v});
  const where=v=>v.length<60&&/(위치|자리|소재)(해|하고|한다|했|잡|하여)/.test(v),ok=all.filter(v=>v.length>=14&&v.length<=95),l=ok.filter(v=>!where(v)),a=l[0]||ok[0];
  if(!a)return t?cut((all[0]||t),80):"";
  const b=a.length<32?l[l.indexOf(a)+1]:"";return soft(a)+(b&&a.length+b.length<95?" "+soft(b):"");
};
const d8=s=>/^\d{8}$/.test(s||"")?`${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6)}`:null;
const un=s=>String(s||"").replace(/<br\s*\/?>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;/g," ").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,"&").replace(/\s+/g," ").trim();
const cut=(s,n)=>s.length>n?s.slice(0,n-1)+"…":s;
// 무료, 일부 유료, 유료, 모름
const fee=s=>!s?"모름":/무료/.test(s)?(/유료|\d\s*원|체험비|별도/.test(s)?"일부 유료":"무료"):/유료|\d\s*원/.test(s)?"유료":"모름";
const all=new Map();
for(let p=1,total=1;(p-1)*500<total&&p<20;p++){
  const r=await call("searchFestival2",{eventStartDate:ymd(now-200*DAY).replace(/-/g,""),numOfRows:500,pageNo:p,arrange:"A"});total=r.total;r.items.forEach(x=>all.set(x.contentid,x));
  if(!r.items.length)break;
}
const pick=[...all.values()].map(x=>({x,start:d8(x.eventstartdate),end:d8(x.eventenddate),area:sido(x)})).filter(v=>v.start&&v.end&&v.area&&v.end>=today&&v.start<=far);
const old=new Map((await readFile(OUT,"utf8").then(JSON.parse).catch(()=>({events:[]}))).events.map(e=>[e.id,e]));
const q=[...pick],events=[];let asked=0,miss=0;
await Promise.all(Array.from({length:4},async()=>{for(let v;v=q.shift();){
  const{x}=v,o=old.get(x.contentid);let i={};
  // 바뀌지 않은 행사는 다시 묻지 않는다. 하루 호출 수를 아끼려고
  if(o&&o.mod===x.modifiedtime&&o.desc!==undefined)i=null;else if(asked<700)try{asked++;i=(await call("detailIntro2",{contentId:x.contentid,contentTypeId:15})).items[0]||{}}catch(e){miss++;i={}}
  let desc=o?.desc;if(i)try{asked++;desc=brief((await call("detailCommon2",{contentId:x.contentid})).items[0]?.overview,un(x.title))}catch{miss++}
  const price=i?un(i.usetimefestival):"";
  events.push(i?{id:x.contentid,name:un(x.title),area:v.area,addr:un(x.addr1),place:cut(un(i.eventplace),60),start:v.start,end:v.end,fee:fee(price),price:cut(price,80),time:cut(un(i.playtime),80),book:/예약|예매|신청/.test(un(i.bookingplace)+price),x:+x.mapx||null,y:+x.mapy||null,...photo(x),desc,mod:x.modifiedtime}:{...o,area:v.area,start:v.start,end:v.end,...photo(x)});
}}));
events.sort((a,b)=>a.end<b.end?-1:a.end>b.end?1:a.id<b.id?-1:1);
if(!events.length){console.log("받은 행사가 없어서 예전 파일을 그대로 둬요. 전체",all.size);process.exit(0)}
await mkdir(OUT.replace(/\/[^/]*$/,"")||".",{recursive:true});await writeFile(OUT,JSON.stringify({day:today,events}));
const cnt=(l,f)=>Object.entries(l.reduce((o,e)=>(o[f(e)]=(o[f(e)]||0)+1,o),{})).sort((a,b)=>b[1]-a[1]).map(v=>v.join(" ")).join(", ");
const live=events.filter(e=>e.start<=today);
console.log(`자료 ${all.size}개, 저장 ${events.length}개(지금 열림 ${live.length}개), 상세 조회 ${asked}번, 실패 ${miss}번`);
console.log("지역(90일 안):",cnt(events,e=>e.area));console.log("지역(지금 열림):",cnt(live,e=>e.area));console.log("요금:",cnt(events,e=>e.fee));console.log("사진 있음:",events.filter(e=>e.img).length);
// 전시 자료도 같은 인증키로 열려 있는지 한 번 물어본다
if(!process.env.BASE)for(const u of["https://apis.data.go.kr/B553457/cultureinfo/period2"])try{const r=await fetch(`${u}?serviceKey=${SK}&from=${today.replace(/-/g,"")}&to=${far.replace(/-/g,"")}&cPage=1&rows=3`,{signal:AbortSignal.timeout(2e4)});console.log("전시 자료 확인:",r.status,hide(await r.text()))}catch(e){console.log("전시 자료 확인: 연결 안 됨",hide(e.message))}
