(() => {
"use strict";
const URL="https://dynfngmwwujejbrdatyy.supabase.co", KEY="sb_publishable_60JTvMWSvnXSrnJT96P3Kg_BH6uTxBW";
const $=s=>document.querySelector(s), esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const state={client:null,profile:null,classes:[],subjects:[],assignments:[],assessments:[],live:[],announcements:[],submissions:[]};
function msg(s){$("#loginMessage").textContent=s} function toast(s,bad=false){const t=$("#toast");t.textContent=s;t.className="toast show";if(bad)t.style.background="#8b302c";else t.style.background="";setTimeout(()=>t.className="toast",3500)}
function showLogin(s=""){$("#authScreen").style.display="grid";$("#portal").style.display="none";msg(s)}
function section(n){document.querySelectorAll(".section").forEach(x=>x.classList.remove("active"));$("#section-"+n).classList.add("active");document.querySelectorAll("[data-section]").forEach(x=>x.classList.toggle("active",x.dataset.section===n));$("#sidebar").classList.remove("open")}
function date(v){if(!v)return "Not set";const d=new Date(v);return isNaN(d)?esc(v):esc(d.toLocaleString())}
function list(rows,detail){return rows.length?rows.map(r=>'<article class="item"><strong>'+esc(r.title||r.class_name||"Record")+'</strong>'+(detail(r)?'<p>'+esc(detail(r))+'</p>':'')+'<small>'+esc(date(r.due_date||r.starts_at||r.created_at))+'</small></article>').join(""):'<div class="empty">Nothing here yet.</div>'}
async function fetchRows(table,select="*"){const {data,error}=await state.client.from(table).select(select);if(error)throw error;return data||[]}
function setSelect(id,rows,label){$(id).innerHTML='<option value="">Select '+label+'</option>'+rows.map(r=>'<option value="'+esc(r.id)+'">'+esc(r[label==="class"?"class_name":"subject_name"])+'</option>').join("")}
async function load(){
 const tid=state.profile.id;
 const {data:links,error:linksError}=await state.client.from("class_teachers").select("class_id").eq("teacher_id",tid);if(linksError)throw linksError;
 const classIds=[...new Set(links.map(x=>x.class_id).filter(Boolean))];
 if(classIds.length){state.classes=await state.client.from("classes").select("id,class_name").in("id",classIds).then(({data,error})=>{if(error)throw error;return data||[]});
 const subjLinks=await state.client.from("class_subjects").select("class_id,subject_id").in("class_id",classIds);if(subjLinks.error)throw subjLinks.error;
 const subjectIds=[...new Set((subjLinks.data||[]).map(x=>x.subject_id).filter(Boolean))];
 if(subjectIds.length){const {data,error}=await state.client.from("subjects").select("id,subject_name").in("id",subjectIds);if(error)throw error;state.subjects=data||[]}
 } else {state.classes=[];state.subjects=[]}
 const [a,ass,l,ann]=await Promise.all([
 state.client.from("assignments").select("id,title,instructions,due_date,class_id,subject_id").eq("teacher_id",tid).order("created_at",{ascending:false}),
 state.client.from("assessments").select("id,title,class_id,subject_id,term,academic_year,maximum_score").eq("teacher_id",tid).order("id",{ascending:false}),
 state.client.from("live_classes").select("id,title,class_id,meeting_url,starts_at").eq("teacher_id",tid).order("starts_at",{ascending:true}),
 state.client.from("announcements").select("id,title,message,created_at").order("created_at",{ascending:false})
 ]);
 for(const r of [a,ass,l,ann])if(r.error)throw r.error;
 state.assignments=a.data||[];state.assessments=ass.data||[];state.live=l.data||[];state.announcements=ann.data||[];if(state.assignments.length){const {data:subs,error:subsError}=await state.client.from("assignment_submissions").select("id,assignment_id,student_id,submission_text,submitted_at,teacher_feedback,score").in("assignment_id",state.assignments.map(x=>x.id)).order("submitted_at",{ascending:false});if(subsError)throw subsError;state.submissions=subs||[];}else state.submissions=[];
 $("#classCount").textContent=state.classes.length;$("#assignmentCount").textContent=state.assignments.length;$("#assessmentCount").textContent=state.assessments.length;$("#liveCount").textContent=state.live.length;
 $("#overviewClasses").innerHTML=list(state.classes,r=>state.subjects.map(s=>s.subject_name).join(", "));
 $("#classesList").innerHTML=list(state.classes,()=> "Assigned teaching class");
 $("#overviewAssignments").innerHTML=list(state.assignments,r=>r.instructions||"Assignment");
 $("#assignmentsList").innerHTML=list(state.assignments,r=>r.instructions||"No instructions provided");
 $("#assessmentsList").innerHTML=list(state.assessments,r=>[r.term,r.academic_year,"Maximum score: "+r.maximum_score].filter(Boolean).join(" · "));
 $("#liveList").innerHTML=state.live.length?state.live.map(r=>'<article class="item"><strong>'+esc(r.title)+'</strong><p>'+esc(state.classes.find(c=>String(c.id)===String(r.class_id))?.class_name||"Class")+' · '+esc(date(r.starts_at))+'</p>'+(r.meeting_url&&/^https?:\/\//i.test(r.meeting_url)?'<a class="link" target="_blank" rel="noopener" href="'+esc(r.meeting_url)+'">Open meeting ↗</a>':'')+'</article>').join(""):'<div class="empty">No live classes scheduled.</div>';
 $("#announcementsList").innerHTML=list(state.announcements,r=>r.message);$("#submissionsList").innerHTML=state.submissions.length?state.submissions.map(sub=>{const assignment=state.assignments.find(a=>String(a.id)===String(sub.assignment_id));return '<article class="item"><strong>'+esc(assignment?.title||"Assignment submission")+'</strong><p><strong>Student ID:</strong> '+esc(sub.student_id)+'</p><p><strong>Submitted:</strong> '+esc(date(sub.submitted_at))+'</p><div class="submission-text">'+esc(sub.submission_text||"")+'</div><form class="grade-form" data-submission-id="'+esc(sub.id)+'"><label>Score</label><input name="score" type="number" min="0" step="0.01" value="'+(sub.score===null||sub.score===undefined?"":esc(sub.score))+'" placeholder="Enter mark"><label>Feedback</label><textarea name="teacher_feedback" rows="3">'+esc(sub.teacher_feedback||"")+'</textarea><button class="primary" type="submit">Save grade and feedback</button></form></article>';}).join(""):'<div class="empty">No student submissions yet.</div>';
 ["#assignmentClass","#assessmentClass","#liveClass"].forEach(id=>setSelect(id,state.classes,"class"));
 ["#assignmentSubject","#assessmentSubject"].forEach(id=>$(id).innerHTML='<option value="">Select subject (optional)</option>'+state.subjects.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.subject_name)+'</option>').join(""));
}
async function openTeacher(user){
 const {data:p,error}=await state.client.from("profiles").select("id,full_name,email,role").eq("id",user.id).maybeSingle();
 if(error)throw error;if(!p)throw new Error("Your teacher profile was not found. Contact your administrator.");
 if(p.role!=="teacher"){await state.client.auth.signOut();throw new Error("This portal is for teacher accounts only. Please use the correct login portal.");}
 state.profile=p;$("#authScreen").style.display="none";$("#portal").style.display="block";$("#teacherName").textContent=p.full_name||"Teacher";$("#welcomeName").textContent="Welcome, Teacher!";$("#year").textContent=new Date().getFullYear();
 try{await load()}catch(e){$("#overviewClasses").innerHTML='<div class="error">Could not load your teaching data: '+esc(e.message||e)+'</div>';toast("Some teacher records could not load. Check database permissions.",true)}
}
async function save(form,table,extra={}){
 const fd=new FormData(form),payload={...extra};
 for(const [k,v] of fd.entries())payload[k]=v===""?null:v;
 if(payload.due_date)payload.due_date=new Date(payload.due_date).toISOString();
 if(payload.starts_at)payload.starts_at=new Date(payload.starts_at).toISOString();
 const {error}=await state.client.from(table).insert(payload);if(error)throw error;form.reset();await load();toast("Saved successfully.");
}
function init(){
 if(!window.supabase?.createClient){showLogin("Sign-in service failed to load. Refresh this page.");return}
 state.client=window.supabase.createClient(URL,KEY,{auth:{storageKey:"learnwithfavour-teacher-auth"}});
 $("#loginForm").onsubmit=async e=>{e.preventDefault();const b=$("#loginButton");b.disabled=true;b.textContent="Signing in…";msg("Checking your teacher account…");try{const {data,error}=await state.client.auth.signInWithPassword({email:$("#email").value.trim(),password:$("#password").value});if(error)throw error;await openTeacher(data.user)}catch(err){msg(err.message||"Could not sign in.");}finally{b.disabled=false;b.textContent="Sign in to teacher portal"}};
 $("#logoutButton").onclick=async()=>{await state.client.auth.signOut();state.profile=null;showLogin("You have signed out.")};
 $("#menuButton").onclick=()=>$("#sidebar").classList.toggle("open");
 document.querySelectorAll("[data-section]").forEach(b=>b.onclick=()=>section(b.dataset.section));
 $("#submissionsList").addEventListener("submit",async e=>{const form=e.target.closest(".grade-form");if(!form)return;e.preventDefault();const button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent="Saving…";try{const fd=new FormData(form),raw=String(fd.get("score")||"").trim(),score=raw===""?null:Number(raw);if(score!==null&&(!Number.isFinite(score)||score<0))throw new Error("Enter a valid non-negative score.");const {error}=await state.client.from("assignment_submissions").update({score,teacher_feedback:String(fd.get("teacher_feedback")||"").trim()||null}).eq("id",form.dataset.submissionId);if(error)throw error;await load();toast("Grade and feedback saved.");}catch(err){toast(err.message||"Could not save grade.",true);button.disabled=false;button.textContent="Save grade and feedback";}});
 $("#assignmentForm").onsubmit=async e=>{e.preventDefault();try{await save(e.currentTarget,"assignments",{teacher_id:state.profile.id})}catch(err){toast(err.message||"Could not create assignment.",true)}};
 $("#assessmentForm").onsubmit=async e=>{e.preventDefault();const f=e.currentTarget;try{const payload={teacher_id:state.profile.id,maximum_score:Number(new FormData(f).get("maximum_score"))};await save(f,"assessments",payload)}catch(err){toast(err.message||"Could not create assessment.",true)}};
 $("#liveForm").onsubmit=async e=>{e.preventDefault();try{await save(e.currentTarget,"live_classes",{teacher_id:state.profile.id})}catch(err){toast(err.message||"Could not schedule live class.",true)}};
 $("#announcementForm").onsubmit=async e=>{e.preventDefault();try{await save(e.currentTarget,"announcements",{created_by:state.profile.id})}catch(err){toast(err.message||"Could not publish announcement.",true)}};
 state.client.auth.getSession().then(({data,error})=>{if(error)throw error;if(data.session)return openTeacher(data.session.user)}).catch(e=>showLogin(e.message||"Could not restore session."));
}
document.addEventListener("DOMContentLoaded",init);
})();