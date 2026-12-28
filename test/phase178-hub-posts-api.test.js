"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const express=require("express");
const Database=require("better-sqlite3");
const {createHubRouter}=require("../src/routes/hub-posts");
const migration=require("node:fs").readFileSync(require("node:path").join(__dirname,"..","migrations/sqlite/20261216_phase178_hub_posts.sql"),"utf8");

async function fixture(){
  const db=new Database(":memory:");
  db.pragma("foreign_keys=ON");
  db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY,username TEXT NOT NULL UNIQUE,full_name TEXT,role TEXT NOT NULL DEFAULT 'member')");
  db.prepare("INSERT INTO users(id,username,full_name,role) VALUES(1,'member','Member One','member'),(2,'admin','Hub Admin','admin'),(3,'other','Member Two','member')").run();
  db.exec(migration);
  const app=express();app.use(express.json());
  app.use("/api/hub",createHubRouter({
    db,jwtSecret:"x".repeat(40),
    verifyAccessToken:token=>({userId:token==="admin"?2:token==="other"?3:1}),
    rateLimitImpl:()=> (req,res,next)=>next()
  }));
  const server=app.listen(0,"127.0.0.1");
  await new Promise(resolve=>server.once("listening",resolve));
  const base="http://127.0.0.1:"+server.address().port;
  async function request(path,token="member",options={}){
    const headers={Accept:"application/json",...(token?{Authorization:"Bearer "+token}:{}),...(options.headers||{})};
    if(options.body)headers["Content-Type"]="application/json";
    const response=await fetch(base+path,{...options,headers});
    return {status:response.status,body:await response.json()};
  }
  return {db,server,request,close:()=>new Promise(resolve=>server.close(()=>{db.close();resolve();}))};
}

test("ordinary members publish, edit and report Hub content while only administrators moderate",async()=>{
  const f=await fixture();
  try{
    assert.deepEqual((await f.request("/api/hub/me","member")).body,{role:"member"});
    assert.deepEqual((await f.request("/api/hub/me","admin")).body,{role:"admin"});
    const event=await f.request("/api/hub/posts","member",{method:"POST",body:JSON.stringify({
      kind:"event",title:"Jimma community meeting",description:"An open community discussion.",
      category:"community",location:"Jimma",venue:"Community hall",startsAt:"2027-01-20T09:00:00Z"
    })});
    const service=await f.request("/api/hub/posts","member",{method:"POST",body:JSON.stringify({
      kind:"service",title:"Afaan Oromo translation",category:"language",contact:"contact@example.org",
      description:"Translation and editing support."
    })});
    const opportunity=await f.request("/api/hub/posts","member",{method:"POST",body:JSON.stringify({
      kind:"opportunity",title:"Community scholarship",category:"education",deadline:"2027-02-01T23:59:00Z",
      contact:"scholarships@example.org",url:"https://example.org/apply"
    })});
    for(const created of [event,service,opportunity]){assert.equal(created.status,201);assert.equal(created.body.status,"pending");}
    assert.equal((await f.request("/api/hub/admin/moderation","member")).status,403);
    assert.equal((await f.request("/api/hub/posts/"+event.body.id,"other",{method:"PATCH",body:JSON.stringify({
      kind:"event",title:"Hijacked event",description:"",category:"community",location:"Jimma",venue:"Hall",startsAt:"2027-01-20T09:00:00Z"
    })})).status,404);
    assert.equal((await f.request("/api/hub/admin/moderation","admin")).body.posts.length,3);

    const approve=await f.request("/api/hub/admin/posts/"+event.body.id+"/moderation","admin",{method:"PATCH",body:JSON.stringify({action:"approve",reason:"Event details reviewed."})});
    assert.equal(approve.status,200);assert.equal(approve.body.status,"approved");
    const publicEvents=await f.request("/api/hub/posts?kind=event");
    assert.equal(publicEvents.status,200);assert.equal(publicEvents.body.posts.length,1);
    const anonymousEvents=await f.request("/api/hub/posts?kind=event",null);
    assert.equal(anonymousEvents.status,200);
    assert.equal(anonymousEvents.body.posts.length,1);

    assert.equal((await f.request("/api/hub/posts/"+event.body.id+"/rsvp","other",{method:"POST",body:JSON.stringify({response:"going"})})).status,200);
    const attendees=await f.request("/api/hub/events/"+event.body.id+"/attendees","member");
    assert.equal(attendees.status,200);assert.equal(attendees.body.attendees.length,1);
    assert.equal((await f.request("/api/hub/events/"+event.body.id+"/attendees","other")).status,403);

    const report=await f.request("/api/hub/posts/"+event.body.id+"/report","other",{method:"POST",body:JSON.stringify({reason:"misleading",details:"Please verify the venue."})});
    assert.equal(report.status,201);
    assert.equal((await f.request("/api/hub/posts/"+event.body.id+"/report","other",{method:"POST",body:JSON.stringify({reason:"spam"})})).status,409);
    const queue=await f.request("/api/hub/admin/moderation","admin");
    assert.equal(queue.body.reports.length,1);
    const resolved=await f.request("/api/hub/admin/reports/"+queue.body.reports[0].id,"admin",{method:"PATCH",body:JSON.stringify({action:"resolve",note:"Checked with the event host."})});
    assert.equal(resolved.status,200);assert.equal(resolved.body.status,"resolved");

    const edited=await f.request("/api/hub/posts/"+service.body.id,"member",{method:"PATCH",body:JSON.stringify({
      kind:"service",title:"Updated translation service",category:"language",contact:"new-contact@example.org",
      description:"Updated details."
    })});
    assert.equal(edited.status,200);assert.equal(edited.body.status,"pending");
    assert.equal((await f.request("/api/hub/posts?kind=service")).body.posts.length,0);
    assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM hub_moderation_events").get().n,2);
  }finally{await f.close();}
});

test("type-specific fields, HTTPS links and event dates are validated",async()=>{
  const f=await fixture();
  try{
    assert.equal((await f.request("/api/hub/posts","member",{method:"POST",body:JSON.stringify({kind:"event",title:"Event without a date"})})).status,400);
    assert.equal((await f.request("/api/hub/posts","member",{method:"POST",body:JSON.stringify({kind:"service",title:"Service without contact"})})).status,400);
    assert.equal((await f.request("/api/hub/posts","member",{method:"POST",body:JSON.stringify({kind:"opportunity",title:"Opportunity without deadline",contact:"apply@example.org"})})).status,400);
    assert.equal((await f.request("/api/hub/posts","member",{method:"POST",body:JSON.stringify({kind:"service",title:"Unsafe link",url:"javascript:alert(1)"})})).status,400);
    assert.equal((await f.request("/api/hub/posts","member",{method:"POST",body:JSON.stringify({kind:"event",title:"Invalid end date",startsAt:"2027-01-20T09:00:00Z",endsAt:"2027-01-19T09:00:00Z",venue:"Hall"})})).status,400);
  }finally{await f.close();}
});


test("public Hub discovery filters by category and location without exposing unapproved listings",async()=>{
  const f=await fixture();
  try{
    const make=async(kind,title,category,location)=>f.request("/api/hub/posts","member",{method:"POST",body:JSON.stringify({
      kind,title,category,location,description:"Filterable public listing",
      ...(kind==="event"?{startsAt:"2027-03-01T10:00:00Z",venue:"Community hall"}:
        kind==="service"?{contact:"service@example.org"}:
        {deadline:"2027-03-15T23:59:00Z",url:"https://example.org/apply"})
    })});
    const event=await make("event","Jimma Health Forum","health","Jimma");
    const service=await make("service","Oromo Translation","language","Asella");
    for(const item of [event,service]) await f.request("/api/hub/admin/posts/"+item.body.id+"/moderation","admin",{method:"PATCH",body:JSON.stringify({action:"approve"})});
    const byCategory=await f.request("/api/hub/posts?category=health");
    assert.equal(byCategory.status,200);assert.equal(byCategory.body.posts.length,1);assert.equal(byCategory.body.posts[0].title,"Jimma Health Forum");
    const byLocation=await f.request("/api/hub/posts?location=asella");
    assert.equal(byLocation.status,200);assert.equal(byLocation.body.posts.length,1);assert.equal(byLocation.body.posts[0].title,"Oromo Translation");
    assert.equal((await f.request("/api/hub/posts?category="+ "x".repeat(81))).status,400);
  }finally{await f.close();}
});
