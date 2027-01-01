// 2시간마다 팝업 기사를 읽어 docs/popup.json을 새로 쓴다. 설치할 것 없음(Node 18+)
import{extract,merge,today}from"./popup-rules.mjs";
import{readFile,writeFile,mkdir}from"node:fs/promises";
const FEEDS=process.env.FEEDS?JSON.parse(process.env.FEEDS):JSON.parse(await readFile(new URL("./feeds.json",import.meta.url),"utf8"));
const OUT=process.env.OUT||"docs/popup.json",MAX=120,WORD=/팝업|백화점|더현대|성수동|올리브영|무신사|스타필드/,UA={"user-agent":"Mozilla/5.0 (news-reader)"};
const un=s=>s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/<(script|style)[\s\S]*?<\/\1>/gi," ").replace(/<[^>]+>/g," ").replace(/&(#x?[0-9a-f]+|\w+);/gi,(m,e)=>e[0]=="#"?String.fromCodePoint(e[1]=="x"?parseInt(e.slice(2),16):+e.slice(1)):({amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" ",lsquo:"‘",rsquo:"’",ldquo:"“",rdquo:"”",hellip:"…",middot:"·"})[e]??m).replace(/\s+/g," ").trim();
const tag=(x,t)=>un(x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`,"i"))?.[1]||"");
const get=async u=>{const r=await fetch(u,{signal:AbortSignal.timeout(1e4),headers:UA});if(!r.ok)throw Error(r.status);const b=Buffer.from(await r.arrayBuffer()),h=b.subarray(0,1500).toString("latin1")+(r.headers.get("content-type")||"");return new TextDecoder(/euc-kr|ks_c/i.test(h)?"euc-kr":"utf-8").decode(b)};
const old=await readFile(OUT,"utf8").then(JSON.parse).catch(()=>({live:[],wait:[]}));
const seed=await readFile(new URL("./seed.json",import.meta.url),"utf8").then(JSON.parse).then(L=>L.map(([area,name,place,start,end,book,paid])=>{const at=Date.parse("2027-01-01");return{area,name,place,start,end,book,paid,source:"직접 확인",at,seen:[1,2].map(n=>({s:"직접 확인 "+n,end,at}))}})).catch(()=>[]);
// 처음에는 사흘치, 다음부터는 8시간치만 읽는다
const SPAN=(old.live.length||old.wait.length?8:72)*36e5,fresh=[],todo=[],seen=new Set();let ok=0;
await Promise.all(FEEDS.map(async([source,url])=>{try{
  const xml=await get(url);let n=0,m=0;
  for(const[x]of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)){
    n++;const title=tag(x,"title"),desc=tag(x,"description"),link=tag(x,"link"),at=Date.parse(tag(x,"pubDate")||tag(x,"dc:date"));
    if(!(at>0)||Date.now()-at>SPAN||!WORD.test(title+desc)||seen.has(link))continue;
    seen.add(link);m++;todo.push({source,title,desc,link,at});
  }
  ok++;console.log(source,`기사 ${n}개 중 후보 ${m}개`);
}catch(e){console.log(source,"받지 못함:",e.message)}}));
todo.sort((a,b)=>b.at-a.at).splice(MAX);
const list=[...todo];
await Promise.all(Array.from({length:6},async()=>{for(let a;a=list.shift();){
  let text=a.title+". "+a.desc;
  if(/^https?:\/\//.test(a.link))try{text+=" "+un(await get(a.link))}catch{}
  const e=extract(text,{at:a.at,source:a.source});e.forEach(v=>console.log("찾음",v.area,v.name,v.place,v.start,v.end,a.source));fresh.push(...e);
}}));
// 기사를 하나도 못 받아도 끝난 팝업은 지운다
const r=merge([...old.live,...old.wait,...seed],fresh);
await mkdir(OUT.replace(/\/[^/]*$/,"")||".",{recursive:true});
const next={day:today(),live:r.live,wait:r.wait};
// 바뀐 것이 없으면 파일을 그대로 둔다
if(JSON.stringify({day:old.day,live:old.live,wait:old.wait})!==JSON.stringify(next))await writeFile(OUT,JSON.stringify(next));
console.log(`기사 ${todo.length}개, 올림 ${r.live.length}개, 확인 대기 ${r.wait.length}개, 못 받은 곳 ${FEEDS.length-ok}곳`);
