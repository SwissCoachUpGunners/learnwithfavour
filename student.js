(() => {
"use strict";
const SUPABASE_URL = "https://dynfngmwwujejbrdatyy.supabase.co";
const SUPABASE_KEY = "sb_publishable_60JTvMWSvnXSrnJT96P3Kg_BH6uTxBW";
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmtDate = (v) => { if(!v) return "Not set"; const d=new Date(v); return isNaN(d) ? esc(v) : esc(d.toLocaleString()); };
const state = { client:null, profile:null, classes:[], subjects:[], assignments:[], results:[], assessments:[], announcements:[], live:[], submissions:[] };

function showLogin(message="") {
  $("#authScreen").style.display="grid";
  $("#portal").style.display="none";
  $("#loginMessage").textContent=message;
}
function showPortal() {
  $("#authScreen").style.display="none";
  $("#portal").style.display="block";
  $("#studentName").textContent=state.profile.full_name || "Student";
  $("#welcomeName").textContent="Welcome, Students!";
  $("#year").textContent=new Date().getFullYear();
}
function showError(target, message) {
  $(target).innerHTML='<div class="error">'+esc(message)+'</div>';
}
async function read(query, target, label) {
  const {data,error}=await query;
  if(error) { showError(target, "Could not load "+label+": "+error.message); return null; }
  return data || [];
}
function section(name) {
  document.querySelectorAll(".section").forEach(x=>x.classList.remove("active"));
  $("#section-"+name).classList.add("active");
  document.querySelectorAll("[data-section]").forEach(x=>x.classList.toggle("active",x.dataset.section===name));
  $("#sidebar").classList.remove("open");
}
function item(title, detail="", meta="", extra="") {
  return '<article class="item"><strong>'+esc(title)+'</strong>'+(detail?'<p>'+esc(detail)+'</p>':'')+(meta?'<small>'+esc(meta)+'</small>':'')+extra+'</article>';
}
function emptyIfNone(rows, label) {
  return rows.length ? null : '<div class="empty">No '+label+' available yet. Your school will add them here.</div>';
}
function render() {
  const classMap=new Map(state.classes.map(c=>[String(c.id),c.class_name]));
  const subjectMap=new Map(state.subjects.map(s=>[String(s.id),s.subject_name]));
  const assessmentMap=new Map(state.assessments.map(a=>[String(a.id),a]));
  const submitted=new Map(state.submissions.map(s=>[String(s.assignment_id),s]));
  $("#classCount").textContent=state.classes.length;
  $("#assignmentCount").textContent=state.assignments.length;
  $("#resultCount").textContent=state.results.length;
  $("#liveCount").textContent=state.live.length;

  const classHtml=emptyIfNone(state.classes,"classes") || state.classes.map(c=>{
    const subs=state.classSubjectLinks.filter(x=>String(x.class_id)===String(c.id)).map(x=>subjectMap.get(String(x.subject_id))).filter(Boolean);
    return item(c.class_name, subs.length ? "Subjects: "+subs.join(", ") : "No subjects assigned yet.");
  }).join("");
  $("#classesList").innerHTML=classHtml;

  const assignmentHtml=emptyIfNone(state.assignments,"assignments") || state.assignments.map(a=>{
    const sub=submitted.get(String(a.id));
    const status=sub ? "Submitted "+(sub.submitted_at ? "· "+new Date(sub.submitted_at).toLocaleDateString() : "") : "Not submitted";
    const details=[classMap.get(String(a.class_id)),subjectMap.get(String(a.subject_id))].filter(Boolean).join(" · ");
    const work=sub?'<div class="submission-box"><strong>Your submission</strong><p>'+esc(sub.submission_text||"")+'</p>'+(sub.score!==null&&sub.score!==undefined?'<p><strong>Score:</strong> '+esc(sub.score)+'</p>':'')+(sub.teacher_feedback?'<p><strong>Teacher feedback:</strong> '+esc(sub.teacher_feedback)+'</p>':'<small>Waiting for teacher feedback.</small>')+'</div>':'<form class="submission-form" data-assignment-id="'+esc(a.id)+'"><label>Write your answer</label><textarea name="submission_text" rows="4" required maxlength="20000" placeholder="Type your assignment answer here..."></textarea><button type="submit">Submit assignment</button></form>';
    return '<article class="item"><strong>'+esc(a.title)+'</strong><p>'+esc(a.instructions||"No additional instructions.")+'</p><small>Due: '+(a.due_date?fmtDate(a.due_date):"Not specified")+' · '+esc(status)+(details?" · "+esc(details):"")+'</small>'+work+'</article>';
  }).join("");
  $("#assignmentsList").innerHTML=assignmentHtml;
  $("#recentAssignments").innerHTML=state.assignments.length ? state.assignments.slice(0,4).map(a=>item(a.title,a.instructions||"", "Due: "+(a.due_date?fmtDate(a.due_date):"Not specified"))).join("") : '<div class="empty">No assignments yet.</div>';

  const resultHtml=emptyIfNone(state.results,"results") || state.results.map(r=>{
    const a=assessmentMap.get(String(r.assessment_id));
    return item(a?.title || "Assessment", "Score: "+r.score+(a?.maximum_score!=null?" / "+a.maximum_score:"")+(r.teacher_comment?"\nTeacher comment: "+r.teacher_comment:""), a ? [a.term,a.academic_year].filter(Boolean).join(" · ") : "");
  }).join("");
  $("#resultsList").innerHTML=resultHtml;

  const announcementHtml=emptyIfNone(state.announcements,"announcements") || state.announcements.map(a=>item(a.title,a.message,fmtDate(a.created_at))).join("");
  $("#announcementsList").innerHTML=announcementHtml;
  $("#recentAnnouncements").innerHTML=state.announcements.length ? state.announcements.slice(0,4).map(a=>item(a.title,a.message,fmtDate(a.created_at))).join("") : '<div class="empty">No announcements yet.</div>';

  const liveHtml=emptyIfNone(state.live,"live classes") || state.live.map(l=>{
    const url=String(l.meeting_url||"");
    const link=/^https?:\/\//i.test(url) ? '<a class="link" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Join live class ↗</a>' : "";
    return item(l.title,"Class: "+(classMap.get(String(l.class_id))||"Your class"),"Starts: "+fmtDate(l.starts_at),link);
  }).join("");
  $("#liveList").innerHTML=liveHtml;
}
async function loadStudentData() {
  const id=state.profile.id;
  const membership=await read(state.client.from("class_students").select("class_id").eq("student_id",id),"#classesList","your class enrolments");
  if(membership===null) return;
  const classIds=[...new Set(membership.map(x=>x.class_id).filter(x=>x!==null))];
  if(classIds.length) {
    const [classes, links]=await Promise.all([
      read(state.client.from("classes").select("id,class_name").in("id",classIds),"#classesList","your classes"),
      read(state.client.from("class_subjects").select("class_id,subject_id").in("class_id",classIds),"#classesList","class subjects")
    ]);
    state.classes=classes||[];
    state.classSubjectLinks=links||[];
    const subjectIds=[...new Set(state.classSubjectLinks.map(x=>x.subject_id))];
    if(subjectIds.length) state.subjects=await read(state.client.from("subjects").select("id,subject_name").in("id",subjectIds),"#classesList","subjects")||[];
    state.assignments=await read(state.client.from("assignments").select("id,title,instructions,due_date,class_id,subject_id").in("class_id",classIds).order("due_date",{ascending:true}),"#assignmentsList","assignments")||[];
    state.live=await read(state.client.from("live_classes").select("id,title,class_id,meeting_url,starts_at").in("class_id",classIds).order("starts_at",{ascending:true}),"#liveList","live classes")||[];
  } else {
    state.classes=[];state.classSubjectLinks=[];state.subjects=[];state.assignments=[];state.live=[];
  }
  state.results=await read(state.client.from("student_results").select("id,assessment_id,score,teacher_comment").eq("student_id",id).order("created_at",{ascending:false}),"#resultsList","your results")||[];
  const assessmentIds=[...new Set(state.results.map(r=>r.assessment_id).filter(Boolean))];
  if(assessmentIds.length) state.assessments=await read(state.client.from("assessments").select("id,title,maximum_score,term,academic_year").in("id",assessmentIds),"#resultsList","assessment details")||[];
  state.announcements=await read(state.client.from("announcements").select("id,title,message,created_at").order("created_at",{ascending:false}),"#announcementsList","announcements")||[];
  if(classIds.length) state.submissions=await read(state.client.from("assignment_submissions").select("id,assignment_id,submitted_at,submission_text,teacher_feedback,score").eq("student_id",id),"#assignmentsList","submission status")||[];
  render();
}
async function openStudent(user) {
  const {data:profile,error}=await state.client.from("profiles").select("id,full_name,email,role").eq("id",user.id).maybeSingle();
  if(error) throw error;
  if(!profile) throw new Error("Your student profile could not be found. Please contact your school administrator.");
  if(profile.role!=="student") {
    await state.client.auth.signOut();
    throw new Error("This portal is for student accounts only. Please use the correct login portal.");
  }
  state.profile=profile;
  showPortal();
  await loadStudentData();
}
async function logout() {
  await state.client.auth.signOut();
  state.profile=null;
  showLogin("You have signed out.");
}
function init() {
  if(!window.supabase?.createClient) { showLogin("The secure sign-in service did not load. Refresh and try again."); return; }
  state.client=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{storageKey:"learnwithfavour-student-auth"}});
  $("#loginForm").addEventListener("submit",async e=>{
    e.preventDefault();
    const btn=$("#loginButton");btn.disabled=true;btn.textContent="Signing in…";$("#loginMessage").textContent="Checking your account…";
    try {
      const {data,error}=await state.client.auth.signInWithPassword({email:$("#email").value.trim(),password:$("#password").value});
      if(error) throw error;
      await openStudent(data.user);
    } catch(err) {
      $("#loginMessage").textContent=err.message||"Could not sign in.";
    } finally { btn.disabled=false;btn.textContent="Sign in to student portal"; }
  });
  $("#assignmentsList").addEventListener("submit",async e=>{const form=e.target.closest(".submission-form");if(!form)return;e.preventDefault();const button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent="Submitting…";try{const submissionText=String(new FormData(form).get("submission_text")||"").trim();if(!submissionText)throw new Error("Please write your answer first.");const {error}=await state.client.from("assignment_submissions").insert({assignment_id:form.dataset.assignmentId,student_id:state.profile.id,submission_text:submissionText});if(error)throw error;const {data,error:readError}=await state.client.from("assignment_submissions").select("id,assignment_id,submitted_at,submission_text,teacher_feedback,score").eq("student_id",state.profile.id);if(readError)throw readError;state.submissions=data||[];render();}catch(err){button.disabled=false;button.textContent="Submit assignment";showError("#assignmentsList",err.message||"Could not submit assignment.");}});
  $("#logoutButton").onclick=logout;
  $("#menuButton").onclick=()=>$("#sidebar").classList.toggle("open");
  document.querySelectorAll("[data-section]").forEach(b=>b.addEventListener("click",()=>section(b.dataset.section)));
  state.client.auth.getSession().then(({data,error})=>{
    if(error) throw error;
    if(data.session) return openStudent(data.session.user);
  }).catch(err=>showLogin(err.message||"Could not restore your session."));
}
document.addEventListener("DOMContentLoaded",init);
})();