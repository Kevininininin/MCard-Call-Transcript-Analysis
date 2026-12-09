const labels = {
  "PT_REP": "Replace a lost, stolen, or damaged card",
  "PT_ACCESS": "Building or facility access",
  "PT_REG": "Initial card issuance",
  "PT_RENEW": "Card expiration or retiree renewal",
  "PT_BEN": "Card benefits and uses",
  "PT_FOUND_CARD": "Report or return a found card",
  "PT_APPT": "Appointment scheduling or directions",
  "PT_CALLBACK_UNSPECIFIED": "Missed-call or unspecified callback",
  "PT_ELIG": "Eligibility or which card applies",
  "PT_STATUS": "Card production, delivery, or e-form status",
  "PT_PICK": "Walk-in pickup location or hours",
  "PT_UPDATE": "Update card information",
  "PT_OTHER": "Other card inquiry",
  "AFF_UNKNOWN": "Affiliation unknown or unstated",
  "AFF_STU": "Student",
  "AFF_STAFF": "Staff or employee",
  "AFF_RETIREE": "Retiree or emeritus/emerita",
  "AFF_TEMP_VENDOR": "Temp, vendor, contractor, or volunteer",
  "AFF_ALUM": "Alumni",
  "AFF_FAC": "Faculty",
  "AFF_OTHER": "Other stated affiliation",
  "AFF_THIRD_PARTY": "External caller or organization",
  "IB_UNCLEAR": "Instructions were unclear",
  "IB_SYSTEM": "Technical or portal/e-form blocker",
  "IB_CONFLICT": "Conflicting information",
  "IB_FIND": "Could not find information",
  "OBJ_INQUIRE_PROCESS": "Ask about process, steps, or eligibility",
  "OBJ_REPLACE_LOST": "Replace/deactivate lost or stolen card",
  "OBJ_OBTAIN": "Obtain an MCard",
  "OBJ_RENEW": "Renew expired or expiring card",
  "OBJ_ACCESS_FIX": "Troubleshoot or restore broken access",
  "OBJ_CALLBACK": "Return missed call or request callback",
  "OBJ_RETURN_FOUND": "Report or return someone else's found card",
  "OBJ_USE_BENEFITS": "Use or ask about discounts/benefits",
  "OBJ_ACCESS_GRANT": "Request new building/door access",
  "OBJ_CHECK_STATUS": "Check production, delivery, or e-form status",
  "OBJ_SCHEDULE": "Schedule, reschedule, or locate appt",
  "OBJ_UPDATE": "Update cardholder information",
  "OBJ_OTHER": "Other user objective",
  "OBJ_REPLACE_DAMAGED": "Replace damaged or worn card"
};
const dimensions = [
  ['PT','Problem type','#d9c7db','#947499'], ['AFF','Affiliation','#d9dfc6','#879668'],
  ['IB','Information barrier','#ecd0bf','#ac8068'], ['OBJ','User objective','#f1dfab','#af914f']
];
const $ = selector => document.querySelector(selector);
function element(tag,text,className){
  const node=document.createElement(tag);
  node.textContent=text;
  if(className) node.className=className;
  return node;
}
function parseCSV(text){
  const rows=[];
  let row=[], field='', quoted=false;
  text=text.replace(/^\uFEFF/,'');
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='"'){
      if(quoted && text[i+1]==='"'){field+='"';i++;}
      else quoted=!quoted;
    }else if(!quoted && c===','){row.push(field);field='';}
    else if(!quoted && (c==='\r'||c==='\n')){
      if(c==='\r' && text[i+1]==='\n') i++;
      row.push(field); if(row.some(Boolean))rows.push(row);
      row=[]; field='';
    }else field+=c;
  }
  if(quoted) throw Error('Unclosed quotation mark in CSV.');
  row.push(field);if(row.some(Boolean))rows.push(row);
  const headers=rows.shift()||[];
  for(const key of ['transcript_id','transcript','evidence',...Object.keys(labels)])
    if(!headers.includes(key)) throw Error('Missing CSV column: '+key);
  const parsed=rows.map((cells,i)=>{
    if(cells.length!==headers.length) throw Error('Column count mismatch in record '+(i+2));
    return Object.fromEntries(headers.map((key,index)=>[key,cells[index]]));
  });
  return {rows:parsed,headers,records:rows};
}
let active;
let dataset;
function showRaw(row){
  const table=$('#raw table');
  table.tHead.replaceChildren();
  table.tBodies[0].replaceChildren();
  const header=table.tHead.insertRow();
  for(const name of dataset.headers){
    const cell=element('th',name);
    cell.scope='col';
    header.append(cell);
  }

  const body=table.tBodies[0];
  for(const record of dataset.records){
    const line=body.insertRow();
    for(const value of record) line.append(element('td',value));
  }

  const selected=body.rows[dataset.rows.indexOf(row)];
  selected.classList.add('selected-record');
  selected.tabIndex=-1;
  selected.setAttribute('aria-label','Selected CSV record for transcript '+row.transcript_id);
  $('dialog').showModal();
  selected.focus({preventScroll:true});
  selected.scrollIntoView({block:'center',inline:'start'});
  $('#raw').scrollLeft=0;
}
function transcript(text,excerpts){
  const paragraph=element('p',''), spans=[];
  for(const {excerpt} of excerpts){
    const words=String(excerpt).trim().split(/\s+/).map(word=>Array.from(word,c=>'\\u{'+c.codePointAt(0).toString(16)+'}').join(''));
    if(!words[0])continue;
    for(const match of text.matchAll(new RegExp(words.join('\\s+'),'giu')))
      spans.push([match.index,match.index+match[0].length]);
  }
  let cursor=0;
  const merged=[];
  for(const span of spans.sort((a,b)=>a[0]-b[0])){
    const prev=merged.at(-1);
    if(prev && span[0]<=prev[1])prev[1]=Math.max(prev[1],span[1]);
    else merged.push(span);
  }
  for(const [start,end] of merged){
    paragraph.append(text.slice(cursor,start),element('span','Evidence begins. ','sr'),element('mark',text.slice(start,end)),element('span',' Evidence ends. ','sr'));
    cursor=end;
  }
  paragraph.append(text.slice(cursor));
  return paragraph;
}
function closePanel(){
  $('#panel').hidden=true;
  $('#layout').classList.remove('open');
  active?.setAttribute('aria-expanded','false');
  active?.focus();
  active=null;
}
function showSources(code,rows,button){
  if(active===button){closePanel();return;}
  active?.setAttribute('aria-expanded','false');
  active=button;
  active.setAttribute('aria-expanded','true');
  $('#layout').classList.add('open');
  $('#panel').hidden=false;
  $('#code').textContent=code;
  $('h3').textContent=labels[code];
  $('#count').textContent=rows.length+' matching transcripts';
  $('#sources').replaceChildren();
  for(const row of rows){
    const article=element('article','');
    const source=element('button','View CSV row','source');
    source.setAttribute('aria-label','View CSV row for transcript '+row.transcript_id);
    source.onclick=()=>showRaw(row);
    const heading=element('div','','transcript-heading');
    heading.append(element('small','Transcript '+row.transcript_id),source);
    article.append(heading);
    let evidence;
    try{evidence=JSON.parse(row.evidence);}catch{evidence=[];}
    const excerpts=Array.isArray(evidence)?evidence.filter(e=>e?.code_id===code && e.excerpt):[];
    for(const e of excerpts) article.append(element('blockquote',e.excerpt));
    const details=element('details','');
    details.open=!excerpts.length;
    details.append(element('summary','Full transcript'),transcript(row.transcript,excerpts));
    article.append(details);$('#sources').append(article);
  }
  $('#theme').focus({preventScroll:true});
  $('#panel').scrollTop=0;
  button.closest('section').querySelector('h2').scrollIntoView({block:'start',inline:'nearest'});
  button.scrollIntoView({block:'nearest',inline:'nearest'});
}
function render(data,name){
  closePanel();dataset=data;const rows=data.rows;
  $('#groups').replaceChildren();$('nav').replaceChildren();
  $('#status').textContent=name+' · '+rows.length+' transcripts · Percentages use all transcripts. A transcript can carry multiple codes.';
  for(const [prefix,title,tint,ink] of dimensions){
    const section=element('section','');section.id=prefix;
    section.style.setProperty('--tint',tint);section.style.setProperty('--ink',ink);
    const link=element('a',title);link.href='#'+prefix;$('nav').append(link);
    const codes=Object.keys(labels).filter(code=>code.startsWith(prefix+'_'));
    const groupedRows=rows.filter(row=>codes.some(code=>row[code]==='1')).length;
    const heading=element('div','','category-heading');
    const total=groupedRows.toLocaleString()+(groupedRows===1?' row':' rows');
    heading.append(element('h2',title),element('p',total,'category-total'));
    section.append(heading);
    const tallies=codes.map(code=>({code,matches:rows.filter(row=>row[code]==='1')}));
    for(const {code,matches} of tallies.sort((a,b)=>b.matches.length-a.matches.length)){
      const percent=rows.length?100*matches.length/rows.length:0;
      const button=element('button','','row'),track=element('span','','track'),bar=element('span','','bar');
      bar.style.width=percent+'%';track.append(bar);
      button.append(element('span',labels[code]),track,element('b',matches.length,'num'),element('small',percent.toFixed(1)+'%','num'),element('span','›'));
      button.setAttribute('aria-controls','panel');
      button.setAttribute('aria-expanded','false');
      button.setAttribute('aria-label',labels[code]+', '+matches.length+' transcripts, '+percent.toFixed(1)+' percent');
      button.onclick=()=>showSources(code,matches,button);section.append(button);
    }
    $('#groups').append(section);
  }
}
let generation=0;
$('#choose').onclick=()=>$('#file').click();
$('#close').onclick=closePanel;
$('#dismiss').onclick=()=>$('dialog').close();
$('#panel').addEventListener('keydown',e=>{if(e.key==='Escape')closePanel();});
$('#file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  const current=++generation;
  try{const rows=parseCSV(await file.text());if(current===generation)render(rows,file.name);}
  catch(err){if(current===generation)$('#status').textContent=err.message;}
  e.target.value='';
};
if(location.protocol==='file:') $('#status').textContent='Open your coded transcripts CSV to explore the results.';
else fetch('../Thematic Analysis/output/coded_transcripts_v2.csv',{cache:'no-store'}).then(r=>{
  if(!r.ok)throw Error();return r.text();
}).then(text=>{if(!generation)render(parseCSV(text),'coded_transcripts_v2.csv');}).catch(()=>{
  if(!generation)$('#status').textContent='Open your coded transcripts CSV to explore the results.';
});
