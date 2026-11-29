import{a as D,b as x,c as $,z as T,d as y,p as I,e as N,i as b,l as h}from"./index-DL4piUIh.js";import{g as B}from"./index-DL4piUIh.js";import{leafPdf as m,md5Bytes as S}from"./pdfgen-BKOcKrl4.js";import"./PDFButton-BAI20mMz.js";import"./fontkit.es-DFAdsjMq.js";const p=new Date("2026-01-01T00:00:00Z"),O=(t,l,f)=>`TRAINING ONLY - NOT FOR SUBMISSION
====================================

This folder was exported from the eCTD Dossier Builder, a practice platform for regulatory
publishing. Every product, company, document, study and person in it is fictional. The PDFs are
stub files watermarked "TRAINING ONLY"; the XML is modelled on public ICH and regional
specifications and is simplified. Nothing here is suitable for a real submission.

Project:   ${t.name}
Region:    ${t.region} (${t.ectdVersion==="CTD"?"CTD for the online portal, no backbone":`eCTD ${t.ectdVersion}`})
Exported:  ${new Date().toISOString()}
Sequences: ${l.map(e=>`${e.number} (${e.status})`).join(", ")}

${t.ectdVersion==="3.2.2"?`DTDs are not bundled. Each util/dtd folder has a note on where the real files come from.
`:""}${f.length?`Checks:
${f.map(e=>`- ${e}`).join(`
`)}
`:`Checks: every file checksum matches the value recorded in the backbone.
`}
Built by Khan Gulrez Shagufa Fazal Ahmed. Apache-2.0.
`,w=`The DTDs referenced by the XML in this sequence are not bundled with this training export.
Use the ICH eCTD v3.2.2 DTD and the regional DTDs published by the ICH and the agency concerned.
TRAINING ONLY - NOT FOR SUBMISSION.
`;async function v(t,l,f=[]){const e=y(t,l),i=I(t,l),r=[],o=(n,s)=>r.push({path:n,bytes:typeof s=="string"?$(s):s});if(i.v4){const n=String(parseInt(e.number,10));o(`${n}/submissionunit.xml`,i.unit.xml),o(`${n}/sha256.txt`,i.unit.shaTxt);for(const s of i.unit.files){if(s.path.startsWith("("))continue;const a=e.leaves.find(g=>g.id===s.leafId),u=await m(t,e.number,a);if(!u)continue;const d=N(u);s.sha256&&d!==s.sha256&&f.push(`${n}/${s.path}: SHA-256 differs from sha256.txt (${e.status==="published"?"unexpected":"draft: preview hash until published"})`),o(`${n}/${s.path}`,u)}return r}if(i.portal){for(const n of e.leaves){if(b(n.operation))continue;const s=await m(t,e.number,n);s&&o(`${e.number}/${h(t,n)}`,s)}return r}o(`${e.number}/index.xml`,i.index),o(`${e.number}/index-md5.txt`,i.md5txt);const c=i.log.find(n=>n.node==="regional");c&&o(c.file,i.regional);for(const n of i.stfs)o(`${e.number}/${n.path}`,n.xml);o(`${e.number}/util/dtd/README.txt`,w);for(const n of e.leaves){if(b(n.operation))continue;const s=await m(t,e.number,n);if(!s)continue;const a=i.log.find(d=>d.leafId===n.id),u=S(s);a&&a.checksum!==u&&f.push(`${e.number}/${h(t,n)}: MD5 differs from index.xml (${e.status==="published"?"unexpected":"draft: preview checksum until published"})`),o(`${e.number}/${h(t,n)}`,s)}return r}async function C(t,{sequences:l=null,onProgress:f=()=>{}}={}){const e=D(t),i=l?e.filter(a=>l.includes(a.number)):e.some(a=>a.status==="published")?e.filter(a=>a.status==="published"):e,r=[],o={},c=x(t.name,50)||"dossier";let n=0;for(const a of i){f(++n,i.length,a.number);for(const u of await v(t,a.number,r))o[`${c}/${u.path}`]=[u.bytes,{mtime:p}]}return o[`${c}/README-TRAINING-ONLY.txt`]=[$(O(t,i,r)),{mtime:p}],{zip:T(o,{level:6}),name:`${c}-${i.map(a=>a.number).join("-")}.zip`,count:Object.keys(o).length,notes:r}}export{B as docForLeaf,C as dossierZip,v as sequenceFiles};
