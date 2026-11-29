import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { Activity, LayoutDashboard, Boxes, Code2, Timer, Search, Plus, ArrowUpRight, CheckCircle2, Clock3, Trash2, Copy, X, Command, Zap, CircleDot, Menu, AlertTriangle } from "lucide-react";
import * as Sentry from "@sentry/react";
import "./styles.css";

const rawApi = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
const API = rawApi.endsWith("/api") ? rawApi : `${rawApi}/api`;

// Frontend Sentry: set VITE_SENTRY_DSN in frontend/.env to enable reporting.
const sentryDsn = import.meta.env.VITE_SENTRY_DSN;
if (sentryDsn) {
  Sentry.init({ dsn: sentryDsn, tracesSampleRate: 0.1 });
}
const request = async (path, options={}) => {
  const res = await fetch(`${API}${path}`, {headers:{"Content-Type":"application/json"}, ...options});
  if (!res.ok) { let msg="Request failed"; try { msg=(await res.json()).detail || msg; } catch {} throw new Error(msg); }
  return res.json();
};
const statusClass = s => s==="Completed"?"done":s==="Planned"?"planned":"progress";
const dateLabel = d => d ? new Date(d).toLocaleDateString(undefined,{month:"short",day:"numeric"}) : "—";

function App(){
  const [page,setPage]=useState("Overview"), [stats,setStats]=useState(null), [projects,setProjects]=useState([]), [snippets,setSnippets]=useState([]), [focus,setFocus]=useState([]);
  const [query,setQuery]=useState(""), [modal,setModal]=useState(""), [busy,setBusy]=useState(false), [error,setError]=useState("");
  const [projectForm,setProjectForm]=useState({name:"",description:"",stack:"",status:"In progress"});
  const [snippetForm,setSnippetForm]=useState({title:"",language:"javascript",code:""});
  const [focusLabel,setFocusLabel]=useState("Deep work"), [focusMinutes,setFocusMinutes]=useState(25), [timer,setTimer]=useState(0), [timerRunning,setTimerRunning]=useState(false);
  const [mobileMenu,setMobileMenu]=useState(false);
  const [deploymentIncident,setDeploymentIncident]=useState(null);
  const [crashWebsite,setCrashWebsite]=useState(false);

  if (crashWebsite) {
    throw new TypeError("Predefined Website Crash: Cannot read properties of undefined (reading 'deploymentConfig')");
  }

  const refresh=async()=>{
    try { const [s,p,n,f]=await Promise.all([request("/dashboard"),request("/projects"),request("/snippets"),request("/focus")]); setStats(s);setProjects(p);setSnippets(n);setFocus(f);setError(""); }
    catch(e){setError(`Cannot reach API (${e.message}). Verify the backend service and DATABASE_URL are configured.`);}
  };
  useEffect(()=>{refresh();},[]);
  useEffect(()=>{if(!timerRunning)return;const id=setInterval(()=>setTimer(t=>{if(t<=1){setTimerRunning(false);return 0;}return t-1;}),1000);return()=>clearInterval(id);},[timerRunning]);
  const filteredProjects=useMemo(()=>projects.filter(p=>(p.name+" "+p.stack+" "+p.description).toLowerCase().includes(query.toLowerCase())),[projects,query]);
  const filteredSnippets=useMemo(()=>snippets.filter(s=>(s.title+" "+s.language).toLowerCase().includes(query.toLowerCase())),[snippets,query]);
  const openProject=()=>{setProjectForm({name:"",description:"",stack:"",status:"In progress"});setModal("project");};
  const saveProject=async e=>{e.preventDefault();setBusy(true);try{await request("/projects",{method:"POST",body:JSON.stringify(projectForm)});setModal("");await refresh();}catch(e){setError(e.message);}finally{setBusy(false);}};
  const saveSnippet=async e=>{e.preventDefault();setBusy(true);try{await request("/snippets",{method:"POST",body:JSON.stringify(snippetForm)});setModal("");setSnippetForm({title:"",language:"javascript",code:""});await refresh();}catch(e){setError(e.message);}finally{setBusy(false);}};
  const removeProject=async id=>{if(!confirm("Delete this project?"))return;await request(`/projects/${id}`,{method:"DELETE"});refresh();};
  const removeSnippet=async id=>{await request(`/snippets/${id}`,{method:"DELETE"});refresh();};
  const changeStatus=async p=>{const statuses=["Planned","In progress","Completed"];const next=statuses[(statuses.indexOf(p.status)+1)%statuses.length];await request(`/projects/${p.id}`,{method:"PATCH",body:JSON.stringify({...p,status:next})});refresh();};
  const startTimer=()=>{setTimer(Math.max(1,Number(focusMinutes))*60);setTimerRunning(true);};
  const finishTimer=async()=>{const elapsed=Math.max(1,Math.round((Math.max(1,Number(focusMinutes))*60-timer)/60));setTimerRunning(false);setTimer(0);await request("/focus",{method:"POST",body:JSON.stringify({label:focusLabel,duration_minutes:elapsed})});refresh();};
  const simulateDeploymentFailure=async()=>{
    const incident={
      title:"Simulated deployment failure",
      message:"A test deployment failure was triggered from the DevNest frontend.",
      time:new Date().toLocaleTimeString(),
    };
    setDeploymentIncident(incident);
    const testError=new Error(incident.message);
    Sentry.withScope(scope=>{
      scope.setTag("incident_type","deployment_failure_test");
      scope.setTag("source","devnest_frontend");
      scope.setContext("deployment",{simulation:true,trigger:"Fail deployment button"});
      Sentry.captureException(testError);
    });
    // Give the SDK a short chance to send the test event before any navigation.
    await Sentry.flush(1500);
  };
  const triggerBackendIncident=async(label, path, detail)=>{
    const time=new Date().toLocaleTimeString();
    try{
      await request(path);
    }catch(e){
      setDeploymentIncident({
        title:label,
        message:`${detail} — Server response: ${e.message}`,
        time,
      });
      Sentry.withScope(scope=>{
        scope.setTag("incident_type", path.replace("/incidents/",""));
        scope.setTag("source","devnest_predefined_error");
        Sentry.captureException(e);
      });
      await Sentry.flush(1500);
    }
  };
  const predefinedErrors=[
    {id:"ui-crash",badge:"CRASHES WEBSITE",title:"Frontend Render Crash",desc:"Throws an unhandled TypeError in React render and crashes the entire page into the ErrorBoundary.",action:()=>setCrashWebsite(true)},
    {id:"backend-500",badge:"STOPS DEPLOYMENT",title:"Backend 500 RuntimeError",desc:"Hits /api/incidents/backend-500 to raise an unhandled FastAPI 500 crash.",action:()=>triggerBackendIncident("Backend 500 RuntimeError","/incidents/backend-500","Unhandled FastAPI RuntimeError triggered")},
    {id:"db-crash",badge:"DB FAILURE",title:"Supabase SQL Table Crash",desc:"Hits /api/incidents/db-crash and queries a missing PostgreSQL table.",action:()=>triggerBackendIncident("Supabase SQL Table Crash","/incidents/db-crash","PostgreSQL UndefinedTable error triggered")},
    {id:"env-missing",badge:"DEPLOY BLOCKER",title:"Missing Env Secret Crash",desc:"Hits /api/incidents/env-missing to simulate a missing production secret KeyError.",action:()=>triggerBackendIncident("Missing Env Secret Crash","/incidents/env-missing","Missing CRITICAL_DEPLOY_SECRET KeyError triggered")},
    {id:"memory-spike",badge:"OOM CRASH",title:"Worker Memory Limit (OOM)",desc:"Hits /api/incidents/memory-spike to simulate a serverless out-of-memory crash.",action:()=>triggerBackendIncident("Worker Memory Limit (OOM)","/incidents/memory-spike","Serverless MemoryError triggered")},
  ];
  const nav=[["Overview",LayoutDashboard],["Projects",Boxes],["Snippet vault",Code2],["Focus room",Timer]];
  const pageIcon=nav.find(n=>n[0]===page)?.[1]||LayoutDashboard;
  const Icon=pageIcon;
  const timeText=`${String(Math.floor(timer/60)).padStart(2,"0")}:${String(timer%60).padStart(2,"0")}`;

  return <div className="shell">
    <aside className={`sidebar ${mobileMenu?"show":""}`}>
      <div className="brand"><div className="brandmark"><Command size={20}/></div><span>dev<span className="brandAccent">nest</span></span><button className="closeMenu" onClick={()=>setMobileMenu(false)}><X size={18}/></button></div>
      <div className="workspace"><div className="workspaceIcon">BK</div><div><b>My workspace</b><small>Personal developer hub</small></div><CircleDot size={15} className="greenDot"/></div>
      <div className="navLabel">WORKSPACE</div>
      <nav>{nav.map(([name,I])=><button key={name} className={`navItem ${page===name?"active":""}`} onClick={()=>{setPage(name);setMobileMenu(false);setQuery("");}}><I size={18}/><span>{name}</span>{name==="Projects"&&<span className="navCount">{projects.length}</span>}</button>)}</nav>
      <div className="sidebarBottom"><div className="upgrade"><div className="upgradeIcon"><Zap size={16}/></div><b>Build in flow</b><p>Your ideas, tools, and focus — all in one space.</p><button onClick={()=>setPage("Focus room")}>Start a focus session <ArrowUpRight size={14}/></button></div><div className="profile"><div className="avatar">BK</div><div><b>Barath Kumar</b><small>Developer</small></div><span className="dots">•••</span></div></div>
    </aside>
    {mobileMenu&&<div className="overlay" onClick={()=>setMobileMenu(false)}/>}
    <main className="main">
      <header className="topbar"><button className="mobileToggle" onClick={()=>setMobileMenu(true)}><Menu size={20}/></button><div className="crumb">Workspace <span>/</span> <b>{page}</b></div><div className="topActions"><div className="search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search workspace..."/><kbd>⌘ K</kbd></div><div className="topAvatar">BK</div></div></header>
      <div className="content">
        {error&&<div className="error"><Activity size={16}/>{error}<button onClick={refresh}>Retry</button></div>}
        {deploymentIncident&&<div className="error" role="alert">
          <AlertTriangle size={17}/>
          <div style={{flex:1}}>
            <b>{deploymentIncident.title}</b>
            <div>{deploymentIncident.message}</div>
            <small>Triggered at {deploymentIncident.time}. Sentry event sent if frontend DSN is configured.</small>
          </div>
          <button onClick={()=>setDeploymentIncident(null)}>Dismiss</button>
        </div>}
        {page==="Overview"&&<><div className="welcome"><div><div className="eyebrow"><span className="pulse"/>{new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})}</div><h1>Make room for <span>great work.</span></h1><p>Your developer workspace is ready. Pick up where you left off.</p></div><div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}}>
            <button className="secondary" onClick={simulateDeploymentFailure}><AlertTriangle size={16}/> Fail deployment</button>
            <button className="primary" onClick={openProject}><Plus size={17}/> New project</button>
          </div></div>
          <div className="stats">{[["Active projects",stats?.active_projects??"—",Boxes,"Across your workspace"],["Saved snippets",stats?.snippets??"—",Code2,"Ready when you need them"],["Focus time",`${Math.floor((stats?.focus_minutes||0)/60)}h ${(stats?.focus_minutes||0)%60}m`,Timer,"Total recorded"],["Project count",stats?.projects??"—",Activity,"All your ideas"]].map(([label,value,I,sub])=><div className="statCard" key={label}><div className="statTop"><span>{label}</span><div className="statIcon"><I size={17}/></div></div><strong>{value}</strong><small>{sub}</small></div>)}</div>
          <div className="sectionGrid"><section className="panel projectsPanel"><div className="panelHead"><div><h2>Projects</h2><p>Keep your builds moving forward.</p></div><button className="textButton" onClick={()=>setPage("Projects")}>View all <ArrowUpRight size={15}/></button></div><div className="projectList">{projects.slice(0,4).map(p=><div className="projectRow" key={p.id}><div className="projectLogo">{p.name.slice(0,1).toUpperCase()}</div><div className="projectInfo"><b>{p.name}</b><small>{p.stack||"Personal project"}</small></div><button className={`status ${statusClass(p.status)}`} onClick={()=>changeStatus(p)} title="Click to change status"><span/>{p.status}</button><button className="iconBtn" onClick={()=>removeProject(p.id)} title="Delete"><Trash2 size={15}/></button></div>)}{projects.length===0&&<div className="empty">No projects yet. Create your first one.</div>}</div></section>
          <section className="panel focusPanel"><div className="panelHead"><div><h2>Focus room</h2><p>A little progress, every day.</p></div><div className="focusBadge"><Timer size={15}/> Focus</div></div><div className="timerCircle"><div><strong>{timeText}</strong><span>{timerRunning?"IN SESSION":"READY TO FOCUS"}</span></div></div><div className="timerControls"><input value={focusLabel} onChange={e=>setFocusLabel(e.target.value)} disabled={timerRunning} aria-label="Focus label"/><select value={focusMinutes} onChange={e=>setFocusMinutes(e.target.value)} disabled={timerRunning}><option value="15">15 min</option><option value="25">25 min</option><option value="45">45 min</option><option value="60">60 min</option></select></div><div className="timerButtons">{!timerRunning?<button className="primary wide" onClick={startTimer}><Timer size={16}/> Start session</button>:<><button className="secondary" onClick={()=>setTimerRunning(false)}>Pause</button><button className="primary" onClick={finishTimer}><CheckCircle2 size={16}/> Finish</button></>}</div><small className="focusFoot">Sessions are saved to your workspace.</small></section></div>
          <section className="panel snippetPreview"><div className="panelHead"><div><h2>Recently saved snippets</h2><p>Your most useful little pieces of code.</p></div><button className="textButton" onClick={()=>setPage("Snippet vault")}>Open vault <ArrowUpRight size={15}/></button></div><div className="snippetGrid">{snippets.slice(0,3).map(s=><div className="snippetMini" key={s.id}><div className="snippetMiniTop"><span className="langDot"/><span>{s.language}</span><button onClick={()=>navigator.clipboard?.writeText(s.code)} title="Copy"><Copy size={14}/></button></div><b>{s.title}</b><pre>{s.code.slice(0,120)}</pre></div>)}{snippets.length===0&&<div className="empty">Save a snippet to see it here.</div>}</div></section>
          <section className="panel" style={{borderColor:"#663346",marginBottom:20}}><div className="panelHead"><div><h2 style={{color:"#ffb6c4",display:"flex",alignItems:"center",gap:8}}><AlertTriangle size={16}/> Predefined Deployment &amp; Crash Errors</h2><p>Trigger predefined deployment-blocking backend failures or a full website crash (captured by Sentry).</p></div></div><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:12}}>{predefinedErrors.map(item=><div key={item.id} style={{background:"#1a111a",border:"1px solid #4d2636",borderRadius:10,padding:14,display:"flex",flexDirection:"column",gap:8}}><span style={{alignSelf:"flex-start",fontSize:9,fontWeight:700,letterSpacing:"0.8px",padding:"3px 7px",borderRadius:5,background:"#4a1f2f",color:"#ffb6c4"}}>{item.badge}</span><b style={{fontSize:12}}>{item.title}</b><small style={{color:"#a895a0",fontSize:10,lineHeight:1.5,flex:1}}>{item.desc}</small><button className="secondary" style={{background:"#572c3a",color:"#ffd3dc",width:"100%",marginTop:4}} onClick={item.action}><AlertTriangle size={14}/> Trigger error</button></div>)}</div></section>
        </>}
        {page==="Projects"&&<><div className="pageTitle"><div><div className="eyebrow">YOUR WORKSPACE</div><h1>Projects <span>board</span></h1><p>Track what you're building, one project at a time.</p></div><button className="primary" onClick={openProject}><Plus size={17}/> Add project</button></div><div className="projectCards">{filteredProjects.map(p=><article className="projectCard" key={p.id}><div className="projectCardTop"><div className="projectLogo large">{p.name.slice(0,1).toUpperCase()}</div><button className="iconBtn" onClick={()=>removeProject(p.id)}><Trash2 size={15}/></button></div><h3>{p.name}</h3><p>{p.description||"No description added yet."}</p><div className="stack">{p.stack||"Stack not specified"}</div><div className="projectCardFoot"><button className={`status ${statusClass(p.status)}`} onClick={()=>changeStatus(p)}><span/>{p.status}</button><small>Added {dateLabel(p.created_at)}</small></div></article>)}<button className="addCard" onClick={openProject}><Plus size={22}/><b>Create a project</b><span>Give your next idea a home.</span></button></div>{filteredProjects.length===0&&<div className="empty">No projects match your search.</div>}</>}
        {page==="Snippet vault"&&<><div className="pageTitle"><div><div className="eyebrow">CODE LIBRARY</div><h1>Snippet <span>vault</span></h1><p>Save reusable code. Find it in seconds.</p></div><button className="primary" onClick={()=>setModal("snippet")}><Plus size={17}/> Save snippet</button></div><div className="snippetVault">{filteredSnippets.map(s=><article className="snippetCard" key={s.id}><div className="snippetCardHead"><div><span className="languageTag">{s.language}</span><h3>{s.title}</h3></div><div className="snippetActions"><button className="iconBtn" onClick={()=>navigator.clipboard?.writeText(s.code)} title="Copy code"><Copy size={15}/></button><button className="iconBtn" onClick={()=>removeSnippet(s.id)} title="Delete"><Trash2 size={15}/></button></div></div><pre>{s.code}</pre><div className="snippetCardFoot">Saved {dateLabel(s.created_at)}</div></article>)}{filteredSnippets.length===0&&<div className="empty">No snippets found. Save a useful piece of code.</div>}</div></>}
        {page==="Focus room"&&<><div className="pageTitle"><div><div className="eyebrow">MAKE IT COUNT</div><h1>Focus <span>room</span></h1><p>Protect your attention and log deep work.</p></div></div><div className="focusPage"><section className="panel focusPanel focusLarge"><div className="panelHead"><div><h2>Deep work timer</h2><p>One task. One session. No distractions.</p></div></div><div className="timerCircle"><div><strong>{timeText}</strong><span>{timerRunning?"IN SESSION":"READY TO FOCUS"}</span></div></div><div className="timerControls"><input value={focusLabel} onChange={e=>setFocusLabel(e.target.value)} disabled={timerRunning}/><select value={focusMinutes} onChange={e=>setFocusMinutes(e.target.value)} disabled={timerRunning}><option value="15">15 min</option><option value="25">25 min</option><option value="45">45 min</option><option value="60">60 min</option></select></div><div className="timerButtons">{!timerRunning?<button className="primary wide" onClick={startTimer}><Timer size={16}/> Start session</button>:<><button className="secondary" onClick={()=>setTimerRunning(false)}>Pause</button><button className="primary" onClick={finishTimer}><CheckCircle2 size={16}/> Finish session</button></>}</div></section><section className="panel historyPanel"><div className="panelHead"><div><h2>Recent sessions</h2><p>Your focus history.</p></div></div>{focus.slice(0,10).map(f=><div className="historyRow" key={f.id}><div className="historyIcon"><Clock3 size={16}/></div><div><b>{f.label}</b><small>{dateLabel(f.created_at)}</small></div><strong>{f.duration_minutes}m</strong></div>)}{focus.length===0&&<div className="empty">Your completed sessions will appear here.</div>}</section></div></>}
      </div><footer><span><span className="pulse"/>&nbsp; DevNest workspace</span><span>Made for builders <span className="heart">✦</span></span></footer>
    </main>
    {modal&&<div className="modalBackdrop" onClick={()=>setModal("")}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modalHead"><div><h2>{modal==="project"?"Create project":"Save snippet"}</h2><p>{modal==="project"?"Add a new build to your workspace.":"Keep a useful piece of code close."}</p></div><button className="iconBtn" onClick={()=>setModal("")}><X size={18}/></button></div>{modal==="project"?<form onSubmit={saveProject}><label>Project name<input required autoFocus maxLength="80" value={projectForm.name} onChange={e=>setProjectForm({...projectForm,name:e.target.value})} placeholder="e.g. API Monitor"/></label><label>Description<input value={projectForm.description} onChange={e=>setProjectForm({...projectForm,description:e.target.value})} placeholder="What are you building?"/></label><label>Tech stack<input value={projectForm.stack} onChange={e=>setProjectForm({...projectForm,stack:e.target.value})} placeholder="React · FastAPI · PostgreSQL"/></label><label>Status<select value={projectForm.status} onChange={e=>setProjectForm({...projectForm,status:e.target.value})}><option>In progress</option><option>Planned</option><option>Completed</option></select></label><button className="primary wide" disabled={busy}>{busy?"Saving...":"Create project"}</button></form>:<form onSubmit={saveSnippet}><label>Snippet title<input required autoFocus value={snippetForm.title} onChange={e=>setSnippetForm({...snippetForm,title:e.target.value})} placeholder="e.g. Fetch JSON"/></label><label>Language<input value={snippetForm.language} onChange={e=>setSnippetForm({...snippetForm,language:e.target.value})} placeholder="javascript"/></label><label>Code<textarea required rows="7" value={snippetForm.code} onChange={e=>setSnippetForm({...snippetForm,code:e.target.value})} placeholder="Paste your code here..."/></label><button className="primary wide" disabled={busy}>{busy?"Saving...":"Save snippet"}</button></form>}</div></div>}
  </div>;
}
createRoot(document.getElementById("root")).render(
  <Sentry.ErrorBoundary fallback={({error})=><div style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,background:"#090d18",color:"#ffb6c4"}}><div style={{maxWidth:520,background:"#1a111a",border:"1px solid #663346",borderRadius:14,padding:24}}><h2 style={{marginTop:0}}>Website Crashed (Predefined Error)</h2><p style={{color:"#e8edf8",fontSize:13}}>{error?.message||"Unhandled frontend exception"}</p><p style={{color:"#a895a0",fontSize:11}}>This crash was caught by Sentry ErrorBoundary and reported if VITE_SENTRY_DSN is configured.</p><button className="primary" onClick={()=>window.location.reload()}>Reload website</button></div></div>}>
    <App/>
  </Sentry.ErrorBoundary>
);