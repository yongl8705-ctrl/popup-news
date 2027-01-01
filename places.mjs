// 전국 박물관, 미술관, 과학관, 체험관처럼 늘 열려 있는 곳을 받아 docs/places.json으로 저장한다. 요금과 시간은 하루 600곳씩 채운다
import{readFile,writeFile,mkdir}from"node:fs/promises";
const KEY=(process.env.DATA_GO_KR_KEY||"").trim(),BASE=process.env.BASE||"https://apis.data.go.kr/B551011/KorService2",OUT=process.env.OUT||"docs/places.json",MAX=+process.env.MAX||600;
if(!KEY){console.log("인증키가 없어요.");process.exit(1)}
const SK=/%[0-9A-F]{2}/i.test(KEY)?KEY:encodeURIComponent(KEY),hide=s=>String(s).split(KEY).join("(키)").split(SK).join("(키)").replace(/\s+/g," ").slice(0,200),today=new Date(Date.now()+324e5).toISOString().slice(0,10);
async function call(op,q){for(let n=0;;n++)try{
  const r=await fetch(`${BASE}/${op}?serviceKey=${SK}&MobileOS=ETC&MobileApp=weekend&_type=json&${new URLSearchParams(q)}`,{signal:AbortSignal.timeout(3e4)}),t=await r.text();let j;try{j=JSON.parse(t)}catch{throw Error(r.status+" "+t)}
  if(j.response?.header?.resultCode!=="0000")throw Error(r.status+" "+t);const b=j.response.body,i=b.items?.item;return{total:+b.totalCount||0,items:i?[].concat(i):[]};
}catch(e){if(n>4)throw Error(hide(e.message+" "+(e.cause?.code||"")));await new Promise(r=>setTimeout(r,(process.env.BASE?10:4e3)*(n+1)))}}
const SIDO=[["서울",/^서울/],["부산",/^부산/],["대구",/^대구/],["인천",/^인천/],["광주",/^광주광역/],["대전",/^대전/],["울산",/^울산/],["세종",/^세종/],["경기",/^경기/],["강원",/^강원/],["충북",/^충(청)?북/],["충남",/^충(청)?남/],["전북",/^전(라)?북/],["전남",/^전(라)?남/],["경북",/^경(상)?북/],["경남",/^경(상)?남/],["제주",/^제주/]];
const un=s=>String(s||"").replace(/<br\s*\/?>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;/g," ").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,"&").replace(/\s+/g," ").trim(),cut=(s,n)=>s.length>n?s.slice(0,n-1)+"…":s;
const fee=s=>!s?"모름":/무료/.test(s)?(/유료|\d\s*원|체험비|별도/.test(s)?"일부 유료":"무료"):/유료|\d\s*원/.test(s)?"유료":"모름";
const KIND=[["미술관",/미술관|갤러리|아트센터|아트홀|뮤지엄 ?산/],["과학관",/과학관|천문|우주|과학/],["체험관",/체험|키즈|어린이|놀이|안전/],["박물관",/박물관|뮤지엄|유물|민속/],["전시관",/전시관|기념관|문학관|홍보관|역사관|생태관|전시/]],NO=/도서관|서점|영화관|컨벤션|문화원|문예회관|공연장|극장|학교|CGV|메가박스|롯데시네마/;
const all=new Map();
for(let p=1,total=1;(p-1)*1000<total&&p<12;p++){const r=await call("areaBasedList2",{contentTypeId:14,numOfRows:1000,pageNo:p,arrange:"A"});total=r.total;if(!r.items.length)break;r.items.forEach(x=>all.set(x.contentid,x))}
const old=new Map((await readFile(OUT,"utf8").then(JSON.parse).catch(()=>({places:[]}))).places.map(e=>[e.id,e])),list=[];
for(const x of all.values()){
  const name=un(x.title),area=SIDO.find(s=>s[1].test(x.addr1||""))?.[0],kind=KIND.find(k=>k[1].test(name))?.[0];if(!area||!kind||NO.test(name))continue;
  const o=old.get(x.contentid),same=o&&o.mod===x.modifiedtime&&o.got;
  list.push({id:x.contentid,name,kind,area,addr:un(x.addr1),x:+x.mapx||null,y:+x.mapy||null,img:x.cpyrhtDivCd==="Type1"&&x.firstimage?x.firstimage.replace(/^http:/,"https:"):"",lic:x.firstimage?x.cpyrhtDivCd||"":"",fee:same?o.fee:"모름",price:same?o.price:"",time:same?o.time:"",rest:same?o.rest:"",got:same?1:0,mod:x.modifiedtime});
}
// 지역마다 고르게 채운다
const by={};for(const e of list)if(!e.got)(by[e.area]??=[]).push(e);
const q=[];for(let i=0;q.length<MAX;i++){let n=0;for(const a in by)if(by[a][i]){n++;if(q.length<MAX)q.push(by[a][i])}if(!n)break}
let miss=0;const asked=q.length;
await Promise.all(Array.from({length:4},async()=>{for(let e;e=q.shift();)try{const i=(await call("detailIntro2",{contentId:e.id,contentTypeId:14})).items[0]||{},p=un(i.usefee);Object.assign(e,{fee:fee(p),price:cut(p,80),time:cut(un(i.usetimeculture),60),rest:cut(un(i.restdateculture),60),got:1})}catch{if(++miss>20)q.length=0}}));
const cnt=(l,f)=>Object.entries(l.reduce((o,e)=>(o[f(e)]=(o[f(e)]||0)+1,o),{})).sort((a,b)=>b[1]-a[1]).map(v=>v.join(" ")).join(", ");
console.log(`자료 ${all.size}곳 중 ${list.length}곳, 요금과 시간 물어봄 ${asked}곳, 실패 ${miss}곳, 채운 곳 ${list.filter(e=>e.got).length}곳`);console.log("지역:",cnt(list,e=>e.area));console.log("종류:",cnt(list,e=>e.kind));console.log("요금:",cnt(list,e=>e.fee));console.log("사진 이용 조건:",cnt(list,e=>e.lic||"없음"),"/ 쓸 수 있는 사진",list.filter(e=>e.img).length);
if(list.length){await mkdir(OUT.replace(/\/[^/]*$/,"")||".",{recursive:true});await writeFile(OUT,JSON.stringify({day:today,places:list}))}
