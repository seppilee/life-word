// Run from repo root: node scripts/catalog-audit.cjs
const fs=require("node:fs");
const assert=require("node:assert/strict");
const html=fs.readFileSync(process.argv[2]||"index.html","utf8");
const raw=JSON.parse(html.match(/<script[^>]*id=["']catalog-people["'][^>]*>([\s\S]*?)<\/script>/)[1]);
const catalogCode=html.slice(html.indexOf("const catalogRows="),html.indexOf("const formatNumber"));
const runCatalog=new Function("document",catalogCode+"\nreturn {catalog,matchedAuthorIds};");
const {catalog,matchedAuthorIds}=runCatalog({querySelector:()=>({textContent:JSON.stringify(raw)})});
assert.equal(matchedAuthorIds.size,24);
assert.equal(catalog.length,raw.length-matchedAuthorIds.size);
assert.equal(new Set(catalog.map(x=>x.key)).size,catalog.length);
assert.deepEqual(catalog.filter(x=>x.profile).map(x=>JSON.stringify(x.profile)).sort(),raw.filter(x=>x[8]).map(x=>JSON.stringify(x[8])).sort());
assert.equal(catalog.filter(x=>x.supplement).length,raw.filter(x=>x[10]).length);
assert.equal(catalog.filter(x=>x.badge[0]==="g").length,raw.filter(x=>x[11][0]==="g").length);
assert.ok(raw.filter(x=>!x[0].startsWith("author-")).every(x=>catalog.some(y=>y.id===x[0])));
const lookup=new Map(catalog.map(x=>[x.id,x]));
for(const [a,b] of matchedAuthorIds){
  const author=raw.find(x=>x[0]===a),source=raw.find(x=>x[0]===b),merged=lookup.get(b);
  assert.deepEqual(merged.profile,author[8]);
  assert.ok(source[3].concat(author[3]).filter(Boolean).every(alias=>merged.aliases.includes(alias)));
  assert.ok(source[4].concat(author[4]).every(ref=>merged.refs.includes(ref)));
  assert.equal(merged.signals,source[9]|author[9]);
}
assert.equal(lookup.get("Jozacar_2Ki.12.21").name,"요사갈");
assert.equal(lookup.get("Luke_2Co.13.14").osis,"Col.4.14");
const codes=JSON.parse(html.match(/const bibleRefCodes=(\{.*?\});/)[1]);
const max=JSON.parse(html.match(/const bibleRefMax=(\{.*?\});/)[1]);
let checked=0;
for(const x of catalog){
  const refs=[...x.refs,...(x.profile?[x.profile[2],x.profile[3],x.profile[4][2]]:[]),...(x.supplement?[x.supplement[0]]:[])].filter(Boolean);
  for(const text of refs){
    const matches=[...String(text).matchAll(/([가-힣]+)\s*(\d+)\s*:\s*(\d+)(?:\s*[-–—~]\s*(?:(\d+)\s*:\s*)?(\d+))?/g)];
    assert.ok(matches.length,x.id+": "+text);
    for(const m of matches){
      const ch=max[codes[m[1]]],a=+m[2],start=+m[3],z=+(m[4]||m[2]),end=+(m[5]||m[3]);
      assert.ok(ch&&a&&start&&end&&z>=a&&z-a<=3&&ch[a]&&ch[z]&&start<=ch[a]&&end<=ch[z]&&(a!==z||start<=end),x.id+": "+m[0]);
    }
    checked++;
  }
}
for(const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){
  if(!m[1].includes("application/json")) new Function(m[2]);
}
console.log("PASS: raw",raw.length,"display",catalog.length,"merged",matchedAuthorIds.size,"reference fields checked",checked,"profiles",catalog.filter(x=>x.profile).length);
