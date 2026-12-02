(() => {
"use strict";
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const state = {client:null, profile:null, page:"overview", cache:{}, rows:[], modal:null};
const config = {
 classes:{table:"classes",title:"Classes",fields:[["class_name","Class name","text",true]],cols:["id","class_name","created_at"]},
 subjects:{table:"subjects",title:"Subjects",fields:[["subject_name","Subject name","text",true]],cols:["id","subject_name"]},
 assignments:{table:"assignments",title:"Assignments",fields:[["title","Title","text",true],["class_id","Class","class",false],["subject_id","Subject","subject",false],["teacher_id","Teacher","teacher",false],["instructions","Instructions","textarea",false],["due_date","Due date","datetime-local",false]],cols:["id","title","class_id","subject_id","due_date","created_at"]},
 assessments:{table:"assessments",title:"Assessments",fields:[["title","Title","text",true],["class_id","Class","class",false],["subject_id","Subject","subject",false],["teacher_id","Teacher","teacher",false],["term","Term","text",true],["academic_year","Academic year","text",true],["maximum_score","Maximum score","number",true]],cols:["id","title","class_id","subject_id","term","academic_year","maximum_score"]},
 results:{table:"student_results",title:"Student results",fields:[["assessment_id","Assessment","assessment",true],["student_id","Student","student",true],["score","Score","number",true],["teacher_comment","Teacher comment","textarea",false]],cols:["id","assessment_id","student_id","score","teacher_comment","created_at"]},
 announcements:{table:"announcements",title:"Announcements",fields:[["title","Title","text",true],["message","Message","textarea",true]],cols:["id","title","message","created_at"]},
 live:{table:"live_classes",title:"Live classes",fields:[["title","Session title","text",true],["class_id","Class","class",false],["teacher_id","Teacher","teacher",false],["meeting_url","Meeting URL","url",false],["starts_at","Start time","datetime-local",false]],cols:["id","title","class_id","teacher_id","meeting_url","starts_at"]},
};
const nav = [
["overview","▦","Overview"],["students","♙","Students"],["teachers","♟","Teachers"],["classes","▣","Classes"],["subjects","◈","Subjects"],["classSubjects","⛓","Class subjects"],["assignments","✎","Assignments"],["assessments","✓","Assessments"],["results","▤","Results"],["submissions","↥","Submissions"],["announcements","◉","Announcements"],["live","▶","Live classes"]
];
function errorText(err){
  if(err===null||err===undefined)return "Unknown error";
  if(typeof err==="string")return err;
  const parts=[];
  for(const key of ["message","details","hint","code","status","statusCode"]){
    const value=err[key];
    if(value!==undefined&&value!==null&&value!==""){
      const rendered=typeof value==="string"?value:((()=>{try{return JSON.stringify(value)}catch(_){return String(value)}})());
      parts.push(key+": "+rendered);
    }
  }
  if(parts.length)return parts.join(" · ");
  try{return JSON.stringify(err)}catch(_){return String(err)}
}
function toast(msg, bad=false){const t=$("#toast");t.textContent=msg;t.className="toast show"+(bad?" bad":"");setTimeout(()=>t.className="toast",3200)}
function setPage(page){state.page=page;$$(".nav button").forEach(b=>b.classList.toggle("active",b.dataset.page===page));$("#pageTitle").textContent=(nav.find(x=>x[0]===page)||[])[2]||"Overview";$("#sidebar").classList.remove("open");renderPage()}
function shell(){return `
<div class="app">
<aside class="sidebar" id="sidebar"><div class="brand"><span class="brandmark">L</span> LearnwithFavour</div>
<div class="school-tag">SCHOOL ADMINISTRATION</div><nav class="nav">${nav.map(([id,ic,n])=>`<button data-page="${id}" class="${id==="overview"?"active":""}"><span class="ico">${ic}</span>${n}</button>`).join("")}</nav>
<div class="sidebar-bottom"><strong>LearnwithFavour</strong><p>School management workspace</p><small>Administrator access</small></div></aside>
<main class="main"><header class="topbar"><div class="top-left"><button class="icon-btn mobile-menu" id="mobileMenu">☰</button><span class="crumb">Administration / <b id="pageTitle">Overview</b></span></div><div class="top-actions"><span class="admin-name" id="adminName">Administrator</span><div class="avatar" id="userAvatar">A</div><button class="signout-btn" id="logoutButton">Sign out</button></div></header>
<div id="workspace"><div class="loading">Loading your school workspace…</div></div>
<footer class="footer">© <span id="year"></span> LearnwithFavour · Learn today. Grow tomorrow.</footer></main></div>
<div id="modalRoot"></div><div class="toast" id="toast"></div>`}
function layout(){document.body.classList.add("signed-in");$("#authScreen").style.display="none";$("#appRoot").innerHTML=shell();$("#year").textContent=new Date().getFullYear();$("#adminName").textContent=state.profile.full_name||"Administrator";$("#userAvatar").textContent=(state.profile.full_name||"A").trim()[0].toUpperCase();$$(".nav button").forEach(b=>b.addEventListener("click",()=>setPage(b.dataset.page)));$("#mobileMenu").onclick=()=>$("#sidebar").classList.toggle("open");$("#logoutButton").onclick=logout;setPage("overview")}
async function getRows(table,select="*"){const {data,error}=await state.client.from(table).select(select);if(error)throw new Error("Could not read "+table+": "+errorText(error));return data||[]}
async function count(table,filters){let q=state.client.from(table).select("*",{count:"exact",head:true});(filters||[]).forEach(([k,v])=>q=q.eq(k,v));const {count,error}=await q;if(error)throw new Error("Could not count "+table+": "+errorText(error));return count||0}
function fmt(v){if(!v)return "—";if(typeof v==="string"&&v.includes("T")){const d=new Date(v);if(!isNaN(d))return d.toLocaleString()}return String(v)}
function titleCase(s){return s.replace(/_/g," ").replace(/\b\w/g,c=>c.toUpperCase())}
async function overview(){
  const metricDefs=[
    ["Students",()=>count("profiles",[["role","student"]]),"♙"],
    ["Teachers",()=>count("profiles",[["role","teacher"]]),"♟"],
    ["Classes",()=>count("classes"),"▣"],
    ["Subjects",()=>count("subjects"),"◈"],
    ["Assignments",()=>count("assignments"),"✎"],
    ["Results",()=>count("student_results"),"▤"],
    ["Assessments",()=>count("assessments"),"✓"],
    ["Live sessions",()=>count("live_classes"),"▶"]
  ];
  const metrics=await Promise.all(metricDefs.map(async ([label,fn,icon])=>{
    try{return {label,icon,value:await fn()}}
    catch(error){return {label,icon,error:errorText(error)}}
  }));
  let recent=[],announcementError="";
  try{recent=await getRows("announcements")}
  catch(error){announcementError=errorText(error)}
  $("#workspace").innerHTML=`
  <div class="welcome"><div><div class="eyebrow">SCHOOL CONTROL CENTRE</div><h1>Welcome, ${esc(state.profile.full_name||"Administrator")} 👋</h1><p>Here is an overview of your school's learning activities.</p></div><div class="date-pill">${new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric",year:"numeric"})}</div></div>
  <div class="stats">${metrics.map(m=>`<div class="stat"><div class="stat-top">${esc(m.label)}<span class="stat-icon">${m.icon}</span></div><strong>${m.error?"—":m.value}</strong><small>${m.error?esc(m.error):"Live records in your database"}</small></div>`).join("")}</div>
  ${metrics.some(m=>m.error)||announcementError?`<div class="notice warning-notice"><b>Some database records could not be loaded.</b><br>${metrics.filter(m=>m.error).map(m=>esc(m.label+": "+m.error)).join("<br>")}${announcementError?"<br>Announcements: "+esc(announcementError):""}</div>`:""}
  <div class="content-grid"><section class="panel"><div class="section-head"><h3>Quick actions</h3></div><div class="quick-grid">${[["students","Add / manage students","♙"],["teachers","Manage teachers","♟"],["classes","Create a class","▣"],["results","Enter student results","▤"],["announcements","Publish announcement","◉"],["live","Schedule live class","▶"]].map(([p,t,i])=>`<button class="quick-action" data-go="${p}"><span>${i}</span>${t}<b>→</b></button>`).join("")}</div></section>
  <section class="panel"><div class="section-head"><h3>Latest announcements</h3><button class="text-btn" data-go="announcements">Manage →</button></div>${announcementError?`<p class="muted">${esc(announcementError)}</p>`:recent.length?recent.slice(-5).reverse().map(a=>`<div class="activity"><div class="activity-icon">◉</div><div><strong>${esc(a.title)}</strong><small>${esc(fmt(a.created_at))}</small></div></div>`).join(""):'<p class="muted">No announcements have been published yet.</p>'}</section></div>
  <div class="notice"><b>Account creation note:</b> Student and teacher login accounts must first be created through a secure Supabase invitation/sign-up process. This dashboard manages their profiles and class assignments; it does not expose secret keys or create passwords in the browser.</div>`;
  $$("[data-go]").forEach(b=>b.onclick=()=>setPage(b.dataset.go));
}
function humanValue(key,val){if(val===null||val===undefined||val==="")return "—";if(key.endsWith("_id"))return String(val);return fmt(val)}
function tableHtml(rows,cols,table,editable=true){if(!rows.length)return '<div class="empty">No records found yet. Use the button above to add the first record.</div>';return `<div class="table-wrap"><table><thead><tr>${cols.map(c=>`<th>${esc(titleCase(c))}</th>`).join("")}${editable?"<th>Actions</th>":""}</tr></thead><tbody>${rows.map(r=>`<tr>${cols.map(c=>`<td>${esc(humanValue(c,r[c]))}</td>`).join("")}${editable?`<td class="actions"><button class="small-btn" data-edit="${r.id}">Edit</button><button class="small-btn danger" data-delete="${r.id}">Delete</button></td>`:""}</tr>`).join("")}</tbody></table></div>`}
async function renderCrud(key){const cfg=config[key];let rows=await getRows(cfg.table);state.cache[key]=rows;$("#workspace").innerHTML=`<div class="page-intro"><div><div class="eyebrow">SCHOOL RECORDS</div><h1>${cfg.title}</h1><p>Manage ${cfg.title.toLowerCase()} using records stored in Supabase.</p></div><button class="primary" id="addRecord">＋ Add ${cfg.title.slice(0,-1)}</button></div><div class="panel"><div class="catalog-tools"><input id="recordSearch" placeholder="Search records…"></div><div id="recordTable">${tableHtml(rows,cfg.cols,cfg.table)}</div></div>`;
$("#addRecord").onclick=()=>openForm(key,null);$("#recordSearch").oninput=()=>{const q=$("#recordSearch").value.toLowerCase();const filtered=rows.filter(r=>cfg.cols.some(c=>String(r[c]??"").toLowerCase().includes(q)));$("#recordTable").innerHTML=tableHtml(filtered,cfg.cols,cfg.table)};wireCrud(key)}
function wireCrud(key){const cfg=config[key];$$("[data-edit]").forEach(b=>b.onclick=()=>openForm(key,state.cache[key].find(r=>String(r.id)===b.dataset.edit)));$$("[data-delete]").forEach(b=>b.onclick=()=>removeRecord(cfg.table,b.dataset.delete,key))}
async function optionsFor(type){let rows=[];if(type==="class")rows=await getRows("classes");if(type==="subject")rows=await getRows("subjects");if(type==="teacher")rows=(await getRows("profiles")).filter(p=>p.role==="teacher");if(type==="student")rows=(await getRows("profiles")).filter(p=>p.role==="student");if(type==="assessment")rows=await getRows("assessments");const label=type==="class"?"class_name":type==="subject"?"subject_name":type==="assessment"?"title":"full_name";return rows.map(r=>({id:r.id,label:r[label]||r.email||r.id}))}
async function openForm(key,row){const cfg=config[key];let html="";for(const [name,label,type,required] of cfg.fields){let val=row?.[name]??"";if(type==="datetime-local"&&val)val=new Date(val).toISOString().slice(0,16);let control="";if(["class","subject","teacher","student","assessment"].includes(type)){const opts=await optionsFor(type);control=`<select name="${name}" ${required?"required":""}><option value="">Select ${label.toLowerCase()}</option>${opts.map(o=>`<option value="${esc(o.id)}" ${String(val)===String(o.id)?"selected":""}>${esc(o.label)}</option>`).join("")}</select>`}else if(type==="textarea")control=`<textarea name="${name}" ${required?"required":""}>${esc(val)}</textarea>`;else control=`<input name="${name}" type="${type}" value="${esc(val)}" ${required?"required":""} ${type==="number"?'min="0" step="0.01"':""}>`;html+=`<label>${label}${required?" *":""}</label>${control}`}
$("#modalRoot").innerHTML=`<div class="modal-backdrop"><form class="modal-card" id="recordForm"><div class="modal-head"><h2>${row?"Edit":"Add"} ${cfg.title}</h2><button type="button" class="close-btn" id="closeModal">×</button></div>${html}<div class="modal-actions"><button type="button" class="secondary" id="cancelModal">Cancel</button><button class="primary" type="submit">${row?"Save changes":"Save record"}</button></div></form></div>`;
$("#closeModal").onclick=$("#cancelModal").onclick=()=>$("#modalRoot").innerHTML="";$("#recordForm").onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.currentTarget);const payload={};for(const [k,v] of fd.entries()){const field=cfg.fields.find(f=>f[0]===k);const type=field?.[2];payload[k]=v===""?null:type==="number"?Number(v):type==="datetime-local"?new Date(v).toISOString():v}if(key==="announcements")payload.created_by=state.profile.id;try{if(key==="results"){const check=await state.client.from("assessments").select("maximum_score").eq("id",payload.assessment_id).single();if(check.error)throw check.error;if(payload.score>Number(check.data.maximum_score))throw new Error("The score cannot exceed this assessment’s maximum score of "+check.data.maximum_score+".")}let q=state.client.from(cfg.table);const result=row?await q.update(payload).eq("id",row.id):await q.insert(payload);if(result.error)throw result.error;$("#modalRoot").innerHTML="";toast("Record saved successfully.");await renderCrud(key)}catch(err){toast(err.message||"Could not save record.",true)}}}
async function removeRecord(table,id,key){if(!confirm("Delete this record? This action cannot be undone."))return;const {error}=await state.client.from(table).delete().eq("id",id);if(error){toast(error.message,true);return}toast("Record deleted.");await renderCrud(key)}
async function peoplePage(role){
  const rows=(await getRows("profiles")).filter(p=>p.role===role);
  state.cache[role]=rows;
  const title=role==="student"?"Students":"Teachers";
  const joinTable=role==="student"?"class_students":"class_teachers";
  const joinKey=role==="student"?"student_id":"teacher_id";
  $("#workspace").innerHTML=`<div class="page-intro"><div><div class="eyebrow">PEOPLE DIRECTORY</div><h1>${title}</h1><p>Register new ${title.toLowerCase()}, view accounts and assign them to classes.</p></div><div class="page-actions"><button class="primary" id="registerPerson">＋ Register ${role}</button><button class="secondary" id="assignPerson">Assign to class</button></div></div><div class="notice">New accounts are created securely through your Supabase registration function. A temporary password must be shared privately with the user, who should change it after signing in.</div><div class="panel"><div class="catalog-tools"><input id="peopleSearch" placeholder="Search by name or email…"></div><div id="peopleTable">${peopleTable(rows)}</div></div>`;
  $("#registerPerson").onclick=()=>registrationModal(role);
  $("#assignPerson").onclick=()=>assignmentModal(role,joinTable,joinKey);
  $("#peopleSearch").oninput=()=>{let q=$("#peopleSearch").value.toLowerCase();$("#peopleTable").innerHTML=peopleTable(rows.filter(p=>(p.full_name+" "+(p.email||"")).toLowerCase().includes(q)))};
}
async function registrationModal(role){
  const title=role==="student"?"Student":"Teacher";
  $("#modalRoot").innerHTML=`<div class="modal-backdrop"><form class="modal-card" id="registrationForm"><div class="modal-head"><h2>Register ${title}</h2><button type="button" class="close-btn" id="closeModal">×</button></div><label>Full name *</label><input name="full_name" type="text" required maxlength="120" placeholder="Enter full name"><label>Email address *</label><input name="email" type="email" required placeholder="name@example.com"><label>Temporary password *</label><input name="password" type="password" required minlength="8" autocomplete="new-password" placeholder="At least 8 characters"><p class="muted">Share this temporary password privately. Never send it in a public group or announcement.</p><div class="modal-actions"><button type="button" class="secondary" id="cancelModal">Cancel</button><button class="primary" type="submit">Create account</button></div></form></div>`;
  $("#closeModal").onclick=$("#cancelModal").onclick=()=>$("#modalRoot").innerHTML="";
  $("#registrationForm").onsubmit=async e=>{
    e.preventDefault();
    const form=e.currentTarget;
    const submit=form.querySelector('button[type="submit"]');
    const fd=new FormData(form);
    submit.disabled=true;submit.textContent="Creating account…";
    try{
      const {data,error}=await state.client.functions.invoke("register-user",{body:{full_name:String(fd.get("full_name")).trim(),email:String(fd.get("email")).trim(),password:String(fd.get("password")),role}});
      if(error)throw error;
      if(data?.error)throw new Error(data.error);
      $("#modalRoot").innerHTML="";
      toast(title+" account created successfully.");
      await peoplePage(role);
    }catch(err){
      let message=err?.message||"Could not create account.";
      try{
        if(err?.context){
          const response=typeof err.context.clone==="function"?err.context.clone():err.context;
          const details=await response.json();
          if(details?.error)message=details.error;
          else if(details?.message)message=details.message;
        }
      }catch(_){}
      toast(message,true);
      submit.disabled=false;submit.textContent="Create account";
    }
  };
}
function peopleTable(rows){if(!rows.length)return '<div class="empty">No matching profiles yet. Registered accounts with this role will appear here.</div>';return `<div class="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Account ID</th><th>Created</th></tr></thead><tbody>${rows.map(p=>`<tr><td>${esc(p.full_name)}</td><td>${esc(p.email||"—")}</td><td class="mono">${esc(p.id)}</td><td>${esc(fmt(p.created_at))}</td></tr>`).join("")}</tbody></table></div>`}
async function assignmentModal(role,table,key){const people=state.cache[role]||[],classes=await optionsFor("class");$("#modalRoot").innerHTML=`<div class="modal-backdrop"><form class="modal-card" id="assignForm"><div class="modal-head"><h2>Assign ${role} to a class</h2><button type="button" class="close-btn" id="closeModal">×</button></div><label>${role==="student"?"Student":"Teacher"}</label><select name="person" required><option value="">Choose a person</option>${people.map(p=>`<option value="${p.id}">${esc(p.full_name)} — ${esc(p.email||"")}</option>`).join("")}</select><label>Class</label><select name="class_id" required><option value="">Choose a class</option>${classes.map(c=>`<option value="${c.id}">${esc(c.label)}</option>`).join("")}</select><div class="modal-actions"><button type="button" class="secondary" id="cancelModal">Cancel</button><button class="primary">Assign</button></div></form></div>`;
$("#closeModal").onclick=$("#cancelModal").onclick=()=>$("#modalRoot").innerHTML="";$("#assignForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const payload={class_id:Number(f.get("class_id"))};payload[key]=f.get("person");const {error}=await state.client.from(table).insert(payload);if(error){toast(error.message,true);return}$("#modalRoot").innerHTML="";toast("Class assignment saved.")}}
async function classSubjects(){
  const [links,classes,subjects]=await Promise.all([getRows('class_subjects'),getRows('classes'),getRows('subjects')]);
  const classMap=new Map(classes.map(x=>[String(x.id),x.class_name]));
  const subjectMap=new Map(subjects.map(x=>[String(x.id),x.subject_name]));
  const body=links.length?links.map(x=>'<tr><td>'+esc(classMap.get(String(x.class_id))||x.class_id)+'</td><td>'+esc(subjectMap.get(String(x.subject_id))||x.subject_id)+'</td><td><button class="small-btn danger" data-unlink-class="'+esc(x.class_id)+'" data-unlink-subject="'+esc(x.subject_id)+'">Remove</button></td></tr>').join(''):'<tr><td colspan="3" class="empty">No subjects have been assigned to classes yet.</td></tr>';
  $('#workspace').innerHTML='<div class="page-intro"><div><div class="eyebrow">CURRICULUM SETUP</div><h1>Class subjects</h1><p>Choose which subjects are taught in each class.</p></div><button class="primary" id="linkSubject">＋ Assign subject</button></div><div class="panel"><div class="table-wrap"><table><thead><tr><th>Class</th><th>Subject</th><th>Action</th></tr></thead><tbody>'+body+'</tbody></table></div></div>';
  $('#linkSubject').onclick=async()=>{
    const modalClasses=await optionsFor('class'),modalSubjects=await optionsFor('subject');
    $('#modalRoot').innerHTML='<div class="modal-backdrop"><form class="modal-card" id="linkForm"><div class="modal-head"><h2>Assign subject to class</h2><button type="button" class="close-btn" id="closeModal">×</button></div><label>Class</label><select name="class_id" required><option value="">Choose a class</option>'+modalClasses.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.label)+'</option>').join('')+'</select><label>Subject</label><select name="subject_id" required><option value="">Choose a subject</option>'+modalSubjects.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.label)+'</option>').join('')+'</select><div class="modal-actions"><button type="button" class="secondary" id="cancelModal">Cancel</button><button class="primary">Assign</button></div></form></div>';
    $('#closeModal').onclick=$('#cancelModal').onclick=()=>$('#modalRoot').innerHTML='';
    $('#linkForm').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.currentTarget);const {error}=await state.client.from('class_subjects').insert({class_id:Number(fd.get('class_id')),subject_id:Number(fd.get('subject_id'))});if(error){toast(error.message,true);return}$('#modalRoot').innerHTML='';toast('Subject assigned to class.');await classSubjects()};
  };
  $$('[data-unlink-class]').forEach(b=>b.onclick=async()=>{if(!confirm('Remove this subject from the selected class?'))return;const {error}=await state.client.from('class_subjects').delete().eq('class_id',Number(b.dataset.unlinkClass)).eq('subject_id',Number(b.dataset.unlinkSubject));if(error){toast(error.message,true);return}toast('Class subject removed.');await classSubjects()});
}
async function submissions(){
  const rows=await getRows('assignment_submissions');
  state.cache.submissions=rows;
  const cols=['id','assignment_id','student_id','submitted_at','score','teacher_feedback'];
  const headings=cols.map(c=>'<th>'+esc(titleCase(c))+'</th>').join('')+'<th>Actions</th>';
  const body=rows.length?rows.map(r=>'<tr>'+cols.map(c=>'<td>'+esc(humanValue(c,r[c]))+'</td>').join('')+'<td><button class="small-btn" data-grade="'+esc(r.id)+'">Grade / feedback</button></td></tr>').join(''):'<tr><td colspan="7" class="empty">No assignment submissions have been received yet.</td></tr>';
  $('#workspace').innerHTML='<div class="page-intro"><div><div class="eyebrow">STUDENT WORK</div><h1>Assignment submissions</h1><p>Review submitted work and record marks and teacher feedback.</p></div></div><div class="panel"><div class="table-wrap"><table><thead><tr>'+headings+'</tr></thead><tbody>'+body+'</tbody></table></div></div>';
  $$('[data-grade]').forEach(b=>b.onclick=()=>gradeSubmission(rows.find(r=>String(r.id)===b.dataset.grade)));
}
async function gradeSubmission(row){$("#modalRoot").innerHTML=`<div class="modal-backdrop"><form class="modal-card" id="gradeForm"><div class="modal-head"><h2>Grade submission #${row.id}</h2><button type="button" class="close-btn" id="closeModal">×</button></div><label>Score</label><input name="score" type="number" min="0" step="0.01" value="${esc(row.score??"")}"><label>Teacher feedback</label><textarea name="teacher_feedback">${esc(row.teacher_feedback||"")}</textarea><div class="modal-actions"><button type="button" class="secondary" id="cancelModal">Cancel</button><button class="primary">Save grade</button></div></form></div>`;$("#closeModal").onclick=$("#cancelModal").onclick=()=>$("#modalRoot").innerHTML="";$("#gradeForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const {error}=await state.client.from("assignment_submissions").update({score:f.get("score")===""?null:Number(f.get("score")),teacher_feedback:f.get("teacher_feedback")||null}).eq("id",row.id);if(error){toast(error.message,true);return}$("#modalRoot").innerHTML="";toast("Grade saved.");await submissions()}}
async function renderPage(){try{if(state.page==="overview")return await overview();if(state.page==="students")return await peoplePage("student");if(state.page==="teachers")return await peoplePage("teacher");if(state.page==="submissions")return await submissions();if(state.page==="classSubjects")return await classSubjects();return await renderCrud(state.page)}catch(e){const detail=errorText(e);$("#workspace").innerHTML=`<div class="panel error-panel"><h2>Could not load this section</h2><p>${esc(detail||"Unknown error")}</p><button class="secondary" id="retry">Try again</button></div>` ;$("#retry").onclick=renderPage}}
async function logout(){await state.client.auth.signOut();document.body.classList.remove("signed-in");location.reload()}
async function openAdmin(user){$("#authMessage").textContent="Login successful. Loading administrator profile…";const {data:profile,error}=await state.client.from("profiles").select("id,full_name,email,role").eq("id",user.id).maybeSingle();if(error)throw error;if(!profile)throw new Error("No profile was found for this account.");if(profile.role!=="admin"){await state.client.auth.signOut();throw new Error("This account does not have administrator access.");}state.profile=profile;layout()}
function init(){const form=$("#loginForm"),msg=$("#authMessage"),btn=$("#loginButton");if(!window.supabase?.createClient){msg.textContent="Supabase sign-in service did not load. Refresh and try again.";return}state.client=window.supabase.createClient("https://dynfngmwwujejbrdatyy.supabase.co","sb_publishable_60JTvMWSvnXSrnJT96P3Kg_BH6uTxBW");form.onsubmit=async e=>{e.preventDefault();btn.disabled=true;btn.textContent="Signing in…";msg.textContent="Connecting securely…";try{const {data,error}=await state.client.auth.signInWithPassword({email:$("#loginEmail").value.trim(),password:$("#loginPassword").value});if(error)throw error;await openAdmin(data.user)}catch(err){msg.textContent=err.message||String(err)}finally{btn.disabled=false;btn.textContent="Sign in securely"}};state.client.auth.getSession().then(({data,error})=>{if(error)throw error;if(data.session)openAdmin(data.session.user)}).catch(e=>{msg.textContent=e.message||String(e)})}
document.addEventListener("DOMContentLoaded",init);
})();