// 전국 박물관, 미술관, 과학관, 체험관처럼 늘 열려 있는 곳을 받아 docs/places.json으로 저장한다. 요금, 시간, 소개는 하루 900번씩만 물어 며칠에 걸쳐 채운다
import{readFile,writeFile,mkdir}from"node:fs/promises";
const KEY=(process.env.DATA_GO_KR_KEY||"").trim(),BASE=process.env.BASE||"https://apis.data.go.kr/B551011/KorService2",OUT=process.env.OUT||"docs/places.json",MAX=+process.env.MAX||900;
if(!KEY){console.log("인증키가 없어요.");process.exit(1)}
const SK=/%[0-9A-F]{2}/i.test(KEY)?KEY:encodeURIComponent(KEY),hide=s=>String(s).split(KEY).join("(키)").split(SK).join("(키)").replace(/\s+/g," ").slice(0,200),today=new Date(Date.now()+324e5).toISOString().slice(0,10);
async function call(op,q){for(let n=0;;n++)try{
  const r=await fetch(`${BASE}/${op}?serviceKey=${SK}&MobileOS=ETC&MobileApp=weekend&_type=json&${new URLSearchParams(q)}`,{signal:AbortSignal.timeout(3e4)}),t=await r.text();let j;try{j=JSON.parse(t)}catch{throw Error(r.status+" "+t)}
  if(j.response?.header?.resultCode!=="0000")throw Error(r.status+" "+t);const b=j.response.body,i=b.items?.item;return{total:+b.totalCount||0,items:i?[].concat(i):[]};
}catch(e){if(n>4||/LIMITED|^429|quota/i.test(e.message))throw Error(hide(e.message+" "+(e.cause?.code||"")));await new Promise(r=>setTimeout(r,(process.env.BASE?10:4e3)*(n+1)))}}
const SIDO=[["서울",/^서울/],["부산",/^부산/],["대구",/^대구/],["인천",/^인천/],["광주",/^(광주광역|전남광주통합특별시\s*(동구|서구|남구|북구|광산구))/],["대전",/^대전/],["울산",/^울산/],["세종",/^세종/],["경기",/^경기/],["강원",/^강원/],["충북",/^충(청)?북/],["충남",/^충(청)?남/],["전북",/^전(라)?북/],["전남",/^전(라)?남/],["경북",/^경(상)?북/],["경남",/^경(상)?남/],["제주",/^제주/]];
const un=s=>String(s||"").replace(/<br\s*\/?>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;/g," ").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,"&").replace(/\s+/g," ").trim(),cut=(s,n)=>s.length>n?s.slice(0,n-1)+"…":s;
const fee=s=>!s?"모름":/무료/.test(s)?(/유료|\d\s*원|체험비|별도/.test(s)?"일부 유료":"무료"):/유료|\d\s*원/.test(s)?"유료":"모름";
// 공공누리 1유형과 3유형(변경 금지) 사진만 쓴다. 3유형은 앱이 자르지 않고 그대로 보여 준다
const photo=x=>/^Type[13]$/.test(x.cpyrhtDivCd||"")&&x.firstimage?{img:x.firstimage.replace(/^http:/,"https:"),lic:x.cpyrhtDivCd}:{img:"",lic:""};
// 소개 글에서 어떤 곳인지 알려 주는 한두 문장만 골라 앱 말투로 바꾼다
const soft=s=>s.replace(/([가-힣])(이다|입니다)([.!])$/,(m,c,_,p)=>c+((c.charCodeAt(0)-44032)%28?"이에요":"예요")+p).replace(/([가-힣])(다|습니다)([.!])$/,(m,c,_,p)=>(c.charCodeAt(0)-44032)%28===20||c==="없"?c+"어요"+p:"많좋않".includes(c)?c+"아요"+p:m).replace(/(한다|합니다)([.!])$/,"해요$2").replace(/(된다|됩니다)([.!])$/,"돼요$2").replace(/(준다|줍니다)([.!])$/,"줘요$2").replace(/(진다|집니다)([.!])$/,"져요$2");
const VER=2,WHAT="박물관|미술관|전시관|기념관|문학관|과학관|체험관|역사관|홍보관|갤러리|화랑|공간|곳|시설|센터|장소|명소|파크|천문대|전시장";
const brief=(s,name="")=>{
  const t=un(s),all=(t.match(/\S.*?[다요죠][.!](?=\s|$|[가-힣(‘'"])/g)||[]).slice(0,9).map(v=>{v=v.trim();const k=v.startsWith(name)&&name?v.slice(name.length).match(/^\s*(\([^)]*\))?\s*(은|는)\s+/):null;return(k?v.slice(name.length+k[0].length):v).replace(/^이곳은\s+/,"")});
  // 무엇을 보고 하는 곳인지 말하는 문장에 점수를 준다
  const point=(v,i)=>(/[가-힣](볼|날|길|할|낄|울|힐|릴) 수 있|^(볼|즐길) 수 있/.test(v)?3:0)+(RegExp("("+WHAT+")(이다|입니다)[.!]$").test(v)?3:0)+(/전시|체험|소장|소개|배우|관람/.test(v)?1:0)-(/^(또한|또|그리고|특히|이는|이를|이에|그 |그의|이 |이후|한편|따라서|그러나|하지만|다만|주변|인근|제?\d)/.test(v)?3:0)-(v.length<60&&/(위치|자리|소재)(해|하고|한다|했|잡|하여)/.test(v)?3:0)-(/주차|휴관|입장료|관람료|예약|문의|요금|등록|면적|㎡|평 /.test(v)?2:0)-(/[었았였]다[.!]$/.test(v)?1:0)-(v.length>75?1:0)-i*.4;
  const ok=all.map((v,i)=>({v,i,p:point(v,i)})).filter(o=>o.v.length>=14&&o.v.length<=95).sort((a,b)=>b.p-a.p),a=ok[0];
  if(!a)return t?cut(all[0]||t,80):"";
  const b=a.v.length<30&&ok.find(o=>o.i===a.i+1&&o.p>0);return soft(a.v)+(b&&a.v.length+b.v.length<95?" "+soft(b.v):"");
};
const KIND=[["미술관",/미술관|갤러리|아트센터|아트홀|뮤지엄 ?산/],["과학관",/과학관|천문|우주|과학/],["체험관",/체험|키즈|어린이|놀이|안전/],["박물관",/박물관|뮤지엄|유물|민속/],["전시관",/전시관|기념관|문학관|홍보관|역사관|생태관|전시/]],NO=/도서관|서점|영화관|컨벤션|문화원|문예회관|공연장|극장|학교|CGV|메가박스|롯데시네마/;
const all=new Map();
for(let p=1,total=1;(p-1)*1000<total&&p<12;p++){const r=await call("areaBasedList2",{contentTypeId:14,numOfRows:1000,pageNo:p,arrange:"A"});total=r.total;if(!r.items.length)break;r.items.forEach(x=>all.set(x.contentid,x))}
const old=new Map((await readFile(OUT,"utf8").then(JSON.parse).catch(()=>({places:[]}))).places.map(e=>[e.id,e])),list=[];
for(const x of all.values()){
  const name=un(x.title),area=SIDO.find(s=>s[1].test(x.addr1||""))?.[0],kind=KIND.find(k=>k[1].test(name))?.[0];if(!area||!kind||NO.test(name))continue;
  const o=old.get(x.contentid),same=o&&o.mod===x.modifiedtime&&o.got;
  list.push({id:x.contentid,name,kind,area,addr:un(x.addr1),x:+x.mapx||null,y:+x.mapy||null,...photo(x),fee:same?o.fee:"모름",price:same?o.price:"",time:same?o.time:"",rest:same?o.rest:"",got:same?1:0,...(o&&o.mod===x.modifiedtime&&o.desc!==undefined?{desc:o.desc,dv:o.dv}:{}),mod:x.modifiedtime});
}
// 관광공사 자료는 기능마다 하루 1,000번까지라서 소개와 요금을 따로 센다. 지역마다 고르게, 소개가 없는 곳부터 채운다
const even=l=>{const g=Object.values(l.reduce((o,e)=>((o[e.area]??=[]).push(e),o),{})),o=[];for(let i=0;o.length<l.length;i++)for(const v of g)if(v[i])o.push(v[i]);return o};
let miss=0,asked=0;
const fill=async(q,f)=>{q=q.slice(0,MAX);let bad=0;await Promise.all(Array.from({length:4},async()=>{for(let e;e=q.shift();)try{asked++;await f(e)}catch(x){miss++;if(++bad>20||/LIMITED|^429|quota/i.test(x.message)){if(q.length)console.log("여기까지만 받음:",x.message);q.length=0}}}))};
await fill([...even(list.filter(e=>!e.desc)),...even(list.filter(e=>e.desc&&e.dv!==VER))].filter(e=>e.dv!==VER),async e=>{e.desc=brief((await call("detailCommon2",{contentId:e.id})).items[0]?.overview,e.name);e.dv=VER});
await fill(even(list.filter(e=>!e.got)),async e=>{const i=(await call("detailIntro2",{contentId:e.id,contentTypeId:14})).items[0]||{},p=un(i.usefee);Object.assign(e,{fee:fee(p),price:cut(p,80),time:cut(un(i.usetimeculture),60),rest:cut(un(i.restdateculture),60),got:1})});
const cnt=(l,f)=>Object.entries(l.reduce((o,e)=>(o[f(e)]=(o[f(e)]||0)+1,o),{})).sort((a,b)=>b[1]-a[1]).map(v=>v.join(" ")).join(", ");
console.log(`자료 ${all.size}곳 중 ${list.length}곳, 물어봄 ${asked}번, 실패 ${miss}곳, 요금 채운 곳 ${list.filter(e=>e.got).length}곳, 소개 채운 곳 ${list.filter(e=>e.desc).length}곳`);console.log("지역:",cnt(list,e=>e.area));console.log("종류:",cnt(list,e=>e.kind));console.log("요금:",cnt(list,e=>e.fee));console.log("사진 이용 조건:",cnt(list,e=>e.lic||"없음"),"/ 쓸 수 있는 사진",list.filter(e=>e.img).length);
if(list.length){await mkdir(OUT.replace(/\/[^/]*$/,"")||".",{recursive:true});await writeFile(OUT,JSON.stringify({day:today,places:list}))}
