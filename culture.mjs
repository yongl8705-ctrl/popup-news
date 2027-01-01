// 서울시 문화행사(SEOUL_KEY)와 문화데이터광장 전시정보(KCISA_KEY)를 받아 docs/culture.json으로 저장한다. 키가 없는 쪽은 건너뛴다
import{readFile,writeFile,mkdir}from"node:fs/promises";
const SK=(process.env.SEOUL_KEY||"").trim(),CK=(process.env.KCISA_KEY||"").trim(),OUT=process.env.OUT||"docs/culture.json";
const SU=process.env.SU||"http://openapi.seoul.go.kr:8088",CU=process.env.CU||"https://api.kcisa.kr/openapi/API_CCA_145/request";
const DAY=864e5,ymd=t=>new Date(t+324e5).toISOString().slice(0,10),now=Date.now(),today=ymd(now),far=ymd(now+90*DAY);
const hide=s=>[SK,CK].filter(Boolean).reduce((t,k)=>t.split(k).join("(키)").split(encodeURIComponent(k)).join("(키)"),String(s)).replace(/\s+/g," ").slice(0,200);
const un=s=>String(s??"").replace(/<br\s*\/?>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;/g," ").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,"&").replace(/\s+/g," ").trim();
const cut=(s,n)=>s.length>n?s.slice(0,n-1)+"…":s,https=u=>/^https?:\/\//.test(u||"")?u.replace(/^http:/,"https:"):"";
const ok=e=>e.name&&/^\d{4}-\d\d-\d\d$/.test(e.start)&&/^\d{4}-\d\d-\d\d$/.test(e.end)&&e.end>=today&&e.start<=far&&e.end>=e.start;
async function get(u){for(let n=0;;n++)try{const r=await fetch(u,{signal:AbortSignal.timeout(6e4),headers:{accept:"application/json"}}),t=await r.text();try{return JSON.parse(t)}catch{throw Error(r.status+" "+t)}}catch(e){if(n>1)throw Error(hide(e.message));await new Promise(r=>setTimeout(r,3e3*(n+1)))}}
const fee=(s,f)=>/무료/.test(f)?"무료":/유료/.test(f)?"유료":!s?"모름":/무료/.test(s)?(/\d\s*원|유료/.test(s)?"일부 유료":"무료"):/\d\s*원|유료/.test(s)?"유료":"모름";
const kind=c=>/전시|미술/.test(c)?"전시":/축제/.test(c)?"축제":/교육|체험/.test(c)?"체험":"공연";
async function seoul(){
  const out=[];let total=1,seen=0;
  for(let a=1;a<=total&&a<40000;a+=1000){
    const j=await get(`${SU}/${SK}/json/culturalEventInfo/${a}/${a+999}/`),b=j.culturalEventInfo;
    if(!b)throw Error(hide(JSON.stringify(j.RESULT||j)));
    total=b.list_total_count;for(const x of b.row){seen++;
      const t=un(x.USE_FEE),p=+x.LAT,q=+x.LOT,e={id:"s"+(String(x.HMPG_ADDR||"").match(/cultcode=(\d+)/)?.[1]||un(x.TITLE)+x.STRTDATE),name:un(x.TITLE),kind:kind(x.CODENAME||""),genre:/전시|축제|체험/.test(x.CODENAME||"")?"":un(x.CODENAME),area:"서울",gu:un(x.GUNAME),place:cut(un(x.PLACE),60),start:String(x.STRTDATE).slice(0,10),end:String(x.END_DATE).slice(0,10),fee:fee(t,x.IS_FREE||""),price:cut(t,80),time:cut(un(x.PRO_TIME),60),who:cut(un(x.USE_TRGT),40),book:/예약|예매|신청/.test(t+un(x.ETC_DESC)),
        // 위도와 경도가 뒤바뀐 줄이 있어 값으로 가린다
        x:[p,q].find(v=>v>120&&v<135)||null,y:[p,q].find(v=>v>30&&v<45)||null,img:https(x.MAIN_IMG),src:"서울문화포털"};
      if(ok(e))out.push(e);}
  }
  console.log(`서울: 자료 ${seen}개 중 ${out.length}개`);return out;
}
const WHERE=[[/과천/,"경기"],[/청주/,"충북"],[/경주/,"경북"],[/공주|부여/,"충남"],[/아시아문화전당|국립광주/,"광주"],[/김해|진주/,"경남"],[/대구/,"대구"],[/익산|태권도|전주/,"전북"],[/제주/,"제주"],[/춘천/,"강원"],[/나주/,"전남"]];
async function kcisa(){
  const out=[];let total=1,seen=0;
  for(let p=1;(p-1)*500<total&&p<=40;p++){
    const j=await get(`${CU}?serviceKey=${/%[0-9A-F]{2}/i.test(CK)?CK:encodeURIComponent(CK)}&numOfRows=500&pageNo=${p}`),b=j.response?.body;
    if(!b)throw Error(hide(JSON.stringify(j)));
    total=+b.totalCount||0;const l=[].concat(b.items?.item||[]);if(!l.length)break;
    for(const x of l){seen++;
      const d=String(x.PERIOD||x.EVENT_PERIOD||"").match(/(\d{4})\D{0,2}(\d{1,2})\D{0,2}(\d{1,2})\D+(\d{4})\D{0,2}(\d{1,2})\D{0,2}(\d{1,2})/);if(!d)continue;
      const f=(y,m,g)=>`${y}-${m.padStart(2,"0")}-${g.padStart(2,"0")}`,o=un(x.CNTC_INSTT_NM),t=un(x.CHARGE),w=o+" "+un(x.EVENT_SITE);
      const e={id:"c"+o+(x.LOCAL_ID||un(x.TITLE)),name:un(x.TITLE),kind:"전시",area:WHERE.find(v=>v[0].test(w))?.[1]||"서울",gu:"",place:cut(o+(x.EVENT_SITE?", "+un(x.EVENT_SITE):""),60),start:f(d[1],d[2],d[3]),end:f(d[4],d[5],d[6]),fee:fee(t,""),price:cut(t,80),time:cut(un(x.DURATION),60),who:"",book:/예약|예매/.test(t),x:null,y:null,img:https(x.IMAGE_OBJECT),src:o};
      if(ok(e))out.push(e);}
  }
  console.log(`전시정보: 자료 ${seen}개 중 ${out.length}개`);return out;
}
// 서울 자료에는 소개 칸이 비어 있어 안내 페이지의 첫 문장을 쓰고, 없으면 장소와 갈래로 한 줄을 만든다. 직접 쓴 소개(docs/desc.json)가 있으면 건너뛴다
const SP=process.env.SP||"https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do";
async function intro(list,old,hand){
  const was=new Map(old.map(e=>[e.id,e]));let n=0,bad=0;
  for(const e of list){
    const o=was.get(e.id);if(hand[e.id])continue;if(o?.desc){e.desc=o.desc;continue}
    const id=e.id.match(/^s(\d+)$/)?.[1];
    if(id&&bad<3)try{
      const h=await fetch(`${SP}?cultcode=${id}&menuNo=200008`,{signal:AbortSignal.timeout(15e3)}).then(r=>{if(!r.ok)throw 0;return r.text()}),c=h.split(/class="culture-content[^"]*"[^>]*>/)[1]||"";
      const t=un(c.split(/class="view-btn/)[0].replace(/<(script|style)[\s\S]*?<\/\1>/g," "));
      e.desc=(t.match(/[^.!?]+[다요죠][.!?]/g)||[]).map(s=>s.trim()).find(s=>s.length>24&&s.length<111&&!/일시|장소 ?[:|-]|신청|접수|예약|주차|입장|문의|참고/.test(s));n++;
      await new Promise(r=>setTimeout(r,300));
    }catch{bad++}
    if(!e.desc&&e.place)e.desc=`${e.place.split(/[,(]/)[0].trim()}에서 열리는 ${e.genre&&e.genre!=="기타"?e.genre+" ":""}${e.kind==="체험"?"체험 프로그램":e.kind}${e.kind==="전시"||e.kind==="축제"?"예요":"이에요"}.`;
  }
  console.log(`소개: 안내 페이지 ${n}개 읽음, 실패 ${bad}번`);
}
const old=await readFile(OUT,"utf8").then(JSON.parse).catch(()=>({events:[]})),all=new Map();let bad=0;
for(const[n,k,f,keep]of[["서울",SK,seoul,e=>e.id[0]=="s"],["전시정보",CK,kcisa,e=>e.id[0]=="c"]]){
  if(!k){console.log(n+": 키가 없어서 건너뜀");continue}
  // 받지 못한 날은 예전 것을 그대로 두되 끝난 것은 뺀다
  let l;try{l=await f()}catch(e){bad++;console.log(n+": 받지 못함",hide(e.message));l=old.events.filter(v=>keep(v)&&v.end>=today)}
  for(const e of l)all.set(e.id,e);
}
const key=e=>e.name.replace(/[^가-힣0-9A-Za-z]/g,"")+e.end,names=new Set(),events=[...all.values()].filter(e=>!names.has(key(e))&&names.add(key(e))).sort((a,b)=>a.end<b.end?-1:a.end>b.end?1:a.id<b.id?-1:1);
await intro(events,old.events,await readFile("docs/desc.json","utf8").then(JSON.parse).catch(()=>({})));
const cnt=(l,f)=>Object.entries(l.reduce((o,e)=>(o[f(e)]=(o[f(e)]||0)+1,o),{})).sort((a,b)=>b[1]-a[1]).map(v=>v.join(" ")).join(", "),live=events.filter(e=>e.start<=today);
console.log(`합계 ${events.length}개, 지금 열림 ${live.length}개`);console.log("종류:",cnt(events,e=>e.kind),"/ 지금:",cnt(live,e=>e.kind));console.log("지역:",cnt(events,e=>e.area));console.log("서울 구:",cnt(events.filter(e=>e.gu),e=>e.gu));console.log("요금:",cnt(events,e=>e.fee),"/ 사진 있음",events.filter(e=>e.img).length);
if(events.length){await mkdir(OUT.replace(/\/[^/]*$/,"")||".",{recursive:true});await writeFile(OUT,JSON.stringify({day:today,events}))}
if(bad&&!events.length)process.exit(1);
