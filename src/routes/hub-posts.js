"use strict";
const express = require("express");
const rateLimit = require("express-rate-limit");
const { verifyAccessToken: defaultVerifyAccessToken } = require("../security/access-token");

const SCHEMA_TABLES = ["hub_posts","hub_post_rsvps","hub_post_reports","hub_moderation_events"];
const KINDS = new Set(["event","service","opportunity"]);
const REPORT_REASONS = new Set(["spam","misleading","unsafe","harassment","other"]);
function fail(status,message,code){ return Object.assign(new Error(message),{status,code}); }
function clean(value,max,required=false){
  if(value===undefined||value===null) return required?null:"";
  if(typeof value!=="string") return null;
  const result=value.normalize("NFKC").trim();
  return result.length>max||(required&&!result)?null:result;
}
function id(value){ const s=String(value??""); if(!/^[1-9][0-9]{0,14}$/.test(s)) return null; const n=Number(s); return Number.isSafeInteger(n)?n:null; }
function date(value){
  if(value===undefined||value===null||value==="") return null;
  if(typeof value!=="string"||!/^(\d{4}-\d{2}-\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(value)) return undefined;
  const parsed=Date.parse(value);
  return Number.isFinite(parsed)?new Date(parsed).toISOString():undefined;
}
function safeUrl(value){
  if(value===undefined||value===null||value==="") return null;
  if(typeof value!=="string"||value.length>500) return undefined;
  try { const u=new URL(value); return u.protocol==="https:"?u.toString():undefined; } catch { return undefined; }
}
function createHubRouter(options={}){
  const db=options.db||require("../db"), verify=options.verifyAccessToken||defaultVerifyAccessToken;
  const secret=options.jwtSecret||process.env.JWT_SECRET, limiter=options.rateLimitImpl||rateLimit;
  if(!db||typeof db.prepare!=="function") throw new TypeError("A SQLite database is required.");
  const tables=new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r=>r.name));
  const missing=SCHEMA_TABLES.filter(t=>!tables.has(t));
  if(missing.length) throw new Error("Waltajjii Hub schema is not applied: "+missing.join(", "));
  const router=express.Router();
  router.use((req,res,next)=>{res.set("Cache-Control","no-store");res.set("Pragma","no-cache");next();});
  const browse=limiter({windowMs:60000,limit:60,standardHeaders:"draft-7",legacyHeaders:false});
  const write=limiter({windowMs:3600000,limit:12,standardHeaders:"draft-7",legacyHeaders:false});
  const reportLimit=limiter({windowMs:3600000,limit:5,standardHeaders:"draft-7",legacyHeaders:false});
  const moderate=limiter({windowMs:3600000,limit:60,standardHeaders:"draft-7",legacyHeaders:false});
  function auth(req,res,next){
    if(typeof secret!=="string"||secret.length<32) return res.status(503).json({error:"Hub authentication is not configured."});
    const [scheme,token]=String(req.headers.authorization||"").split(" ");
    if(scheme!=="Bearer"||!token) return res.status(401).json({error:"Login required."});
    try { req.auth=verify(token,secret,db,{issuer:"waltajjii",audience:"waltajjii-users"}); if(!id(req.auth?.userId)) throw new Error("invalid"); next(); }
    catch { return res.status(401).json({error:"Invalid or expired login token."}); }
  }
  function admin(req,res,next){
    const actor=db.prepare("SELECT id,role FROM users WHERE id=?").get(req.auth.userId);
    if(!actor||actor.role!=="admin") return res.status(403).json({error:"Administrator access is required."});
    req.admin=actor; next();
  }
  const handle=fn=>(req,res)=>{try{return fn(req,res);}catch(e){if(Number.isInteger(e.status))return res.status(e.status).json({error:e.message,...(e.code?{code:e.code}:{})}); if(String(e.code||"").startsWith("SQLITE_CONSTRAINT"))return res.status(409).json({error:"This Hub action conflicts with the current content state."}); console.error("Waltajjii Hub API failed:",e.message);return res.status(500).json({error:"Could not complete the Hub request."});}};
  router.get("/me",auth,browse,handle((req,res)=>{
    const member=db.prepare("SELECT role FROM users WHERE id=?").get(req.auth.userId);
    if(!member) throw fail(401,"Login required.");
    res.json({role:member.role==="admin"?"admin":"member"});
  }));
  const baseSelect=`SELECT p.*, COALESCE(NULLIF(u.full_name,''),u.username,'Waltajjii member') AS author_name FROM hub_posts p JOIN users u ON u.id=p.author_id`;
  function publicPost(row){
    const counts=db.prepare("SELECT SUM(response='going') AS going,SUM(response='interested') AS interested FROM hub_post_rsvps WHERE post_id=?").get(row.id);
    return {id:String(row.id),kind:row.kind,title:row.title,description:row.description,category:row.category,location:row.location,venue:row.venue,startsAt:row.starts_at,endsAt:row.ends_at,deadline:row.deadline,contact:row.contact_text,url:row.external_url,author:row.author_name,publishedAt:row.published_at,rsvp:{going:Number(counts.going||0),interested:Number(counts.interested||0)}};
  }
  function validate(body){
    if(!body||typeof body!=="object"||Array.isArray(body)) throw fail(400,"A Hub listing is required.");
    const allowed=new Set(["kind","title","description","category","location","venue","startsAt","endsAt","deadline","contact","url"]);
    if(Object.keys(body).some(k=>!allowed.has(k))) throw fail(400,"Unsupported Hub listing fields.");
    const kind=clean(body.kind,20,true), title=clean(body.title,140,true), description=clean(body.description??"",6000);
    const category=clean(body.category||"general",80,true);
    const location=clean(body.location,160), venue=clean(body.venue,160), contact=clean(body.contact,240);
    const startsAt=date(body.startsAt), endsAt=date(body.endsAt), deadline=date(body.deadline), url=safeUrl(body.url);
    if(!KINDS.has(kind)||!title||title.length<3||description===null||category===null||location===null||venue===null||contact===null||startsAt===undefined||endsAt===undefined||deadline===undefined||url===undefined) throw fail(400,"Check the title, category, dates and HTTPS link fields.");
    if(startsAt&&endsAt&&Date.parse(endsAt)<Date.parse(startsAt)) throw fail(400,"End date must not be before the start date.");
    if(kind==="event"&&(!startsAt||(!venue&&!location&&!url))) throw fail(400,"Events require a start date and a venue, location or online link.");
    if(kind==="service"&&(!contact&&!url)) throw fail(400,"Services must include public contact information or an HTTPS service link.");
    if(kind==="opportunity"&&(!deadline||(!url&&!contact))) throw fail(400,"Opportunities require an application deadline and public application or contact details.");
    return {kind,title,description,category,location:location||null,venue:venue||null,startsAt,endsAt,deadline,contact:contact||null,url};
  }
  router.get("/posts",browse,handle((req,res)=>{
    const kind=req.query.kind==null?null:clean(req.query.kind,20,true), q=clean(typeof req.query.q==="string"?req.query.q:"",80);
    const category=clean(typeof req.query.category==="string"?req.query.category:"",80);
    const location=clean(typeof req.query.location==="string"?req.query.location:"",160);
    if(kind&&!KINDS.has(kind)) throw fail(400,"Choose Events, Services or Opportunities.");
    if(q===null||category===null||location===null) throw fail(400,"Search filters exceed their allowed length.");
    const limit=req.query.limit==null?20:Number(req.query.limit),offset=req.query.offset==null?0:Number(req.query.offset);
    if(!Number.isSafeInteger(limit)||limit<1||limit>30||!Number.isSafeInteger(offset)||offset<0||offset>5000) throw fail(400,"Invalid pagination.");
    const clauses=["p.status='approved'"],params=[];
    if(kind){clauses.push("p.kind=?");params.push(kind);}
    if(category){clauses.push("p.category LIKE ? ESCAPE '\\' COLLATE NOCASE");params.push("%"+category.replace(/[\\%_]/g,"\\    if(kind){clauses.push("p.kind=?");params.push(kind);}
    if(q){const like="%"+q.replace(/[\\%_]/g,"\\$&")+"%";clauses.push("(p.title LIKE ? ESCAPE '\\' COLLATE NOCASE OR p.description LIKE ? ESCAPE '\\' COLLATE NOCASE OR p.category LIKE ? ESCAPE '\\' COLLATE NOCASE)");params.push(like,like,like);}")+"%");}
    if(location){clauses.push("(p.location LIKE ? ESCAPE '\\' COLLATE NOCASE OR p.venue LIKE ? ESCAPE '\\' COLLATE NOCASE)");const like="%"+location.replace(/[\\%_]/g,"\\    if(kind){clauses.push("p.kind=?");params.push(kind);}
    if(q){const like="%"+q.replace(/[\\%_]/g,"\\$&")+"%";clauses.push("(p.title LIKE ? ESCAPE '\\' COLLATE NOCASE OR p.description LIKE ? ESCAPE '\\' COLLATE NOCASE OR p.category LIKE ? ESCAPE '\\' COLLATE NOCASE)");params.push(like,like,like);}")+"%";params.push(like,like);}
    if(q){const like="%"+q.replace(/[\\%_]/g,"\\    if(kind){clauses.push("p.kind=?");params.push(kind);}
    if(q){const like="%"+q.replace(/[\\%_]/g,"\\$&")+"%";clauses.push("(p.title LIKE ? ESCAPE '\\' COLLATE NOCASE OR p.description LIKE ? ESCAPE '\\' COLLATE NOCASE OR p.category LIKE ? ESCAPE '\\' COLLATE NOCASE)");params.push(like,like,like);}")+"%";clauses.push("(p.title LIKE ? ESCAPE '\\' COLLATE NOCASE OR p.description LIKE ? ESCAPE '\\' COLLATE NOCASE OR p.category LIKE ? ESCAPE '\\' COLLATE NOCASE)");params.push(like,like,like);}
    const where=clauses.join(" AND "), total=db.prepare("SELECT COUNT(*) AS total FROM hub_posts p WHERE "+where).get(...params).total;
    const rows=db.prepare(baseSelect+" WHERE "+where+" ORDER BY p.published_at DESC,p.id DESC LIMIT ? OFFSET ?").all(...params,limit,offset);
    res.json({posts:rows.map(publicPost),pagination:{total,limit,offset,hasMore:offset+rows.length<total}});
  }));
  router.get("/mine",auth,browse,handle((req,res)=>{
    const rows=db.prepare(baseSelect+" WHERE p.author_id=? AND p.status!='deleted' ORDER BY p.updated_at DESC,p.id DESC LIMIT 100").all(req.auth.userId);
    res.json({posts:rows.map(r=>({...publicPost(r),status:r.status,moderationNote:r.moderation_note,createdAt:r.created_at,updatedAt:r.updated_at}))});
  }));
  router.post("/posts",auth,write,handle((req,res)=>{
    const v=validate(req.body), result=db.prepare(`INSERT INTO hub_posts(author_id,kind,title,description,category,location,venue,starts_at,ends_at,deadline,contact_text,external_url,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?, 'pending')`)
      .run(req.auth.userId,v.kind,v.title,v.description,v.category,v.location,v.venue,v.startsAt,v.endsAt,v.deadline,v.contact,v.url);
    res.status(201).json({id:String(result.lastInsertRowid),status:"pending",message:"Submitted for administrator review."});
  }));
  router.patch("/posts/:id",auth,write,handle((req,res)=>{
    const postId=id(req.params.id);if(!postId)throw fail(404,"Hub listing not found.");
    const row=db.prepare("SELECT * FROM hub_posts WHERE id=? AND author_id=? AND status!='deleted'").get(postId,req.auth.userId);
    if(!row)throw fail(404,"Your Hub listing was not found.");
    const v=validate(req.body);
    db.prepare(`UPDATE hub_posts SET kind=?,title=?,description=?,category=?,location=?,venue=?,starts_at=?,ends_at=?,deadline=?,contact_text=?,external_url=?,status='pending',moderator_id=NULL,moderation_note=NULL,published_at=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=? AND author_id=?`).run(v.kind,v.title,v.description,v.category,v.location,v.venue,v.startsAt,v.endsAt,v.deadline,v.contact,v.url,postId,req.auth.userId);
    res.json({id:String(postId),status:"pending",message:"Updated listing submitted for review."});
  }));
  router.delete("/posts/:id",auth,write,handle((req,res)=>{
    const postId=id(req.params.id);if(!postId)throw fail(404,"Hub listing not found.");
    const result=db.prepare("UPDATE hub_posts SET status='deleted',updated_at=CURRENT_TIMESTAMP WHERE id=? AND author_id=? AND status!='deleted'").run(postId,req.auth.userId);
    if(!result.changes)throw fail(404,"Your Hub listing was not found.");
    res.json({deleted:true});
  }));
  router.post("/posts/:id/report",auth,reportLimit,handle((req,res)=>{
    const postId=id(req.params.id),reason=clean(req.body?.reason,30,true),details=clean(req.body?.details??"",1500);
    if(!postId||!REPORT_REASONS.has(reason)||details===null)throw fail(400,"Choose a valid report reason and optional details.");
    const post=db.prepare("SELECT id,author_id,status FROM hub_posts WHERE id=?").get(postId);
    if(!post||post.status!=="approved")throw fail(404,"Hub listing not found.");
    if(String(post.author_id)===String(req.auth.userId))throw fail(400,"You cannot report your own listing.");
    db.prepare("INSERT INTO hub_post_reports(post_id,reporter_id,reason,details) VALUES(?,?,?,?)").run(postId,req.auth.userId,reason,details);
    res.status(201).json({reported:true});
  }));
  router.post("/posts/:id/rsvp",auth,write,handle((req,res)=>{
    const postId=id(req.params.id),response=clean(req.body?.response,20,true);
    if(!postId||!["going","interested","not_going"].includes(response))throw fail(400,"Choose a valid RSVP response.");
    const post=db.prepare("SELECT kind,status FROM hub_posts WHERE id=?").get(postId);
    if(!post||post.kind!=="event"||post.status!=="approved")throw fail(404,"Approved event not found.");
    db.prepare(`INSERT INTO hub_post_rsvps(post_id,user_id,response) VALUES(?,?,?) ON CONFLICT(post_id,user_id) DO UPDATE SET response=excluded.response,updated_at=CURRENT_TIMESTAMP`).run(postId,req.auth.userId,response);
    res.json({rsvp:response});
  }));
  router.get("/events/:id/attendees",auth,browse,handle((req,res)=>{
    const postId=id(req.params.id);if(!postId)throw fail(404,"Event not found.");
    const post=db.prepare("SELECT author_id FROM hub_posts WHERE id=? AND kind='event' AND status='approved'").get(postId);
    if(!post)throw fail(404,"Event not found.");
    if(String(post.author_id)!==String(req.auth.userId)&&db.prepare("SELECT role FROM users WHERE id=?").get(req.auth.userId)?.role!=="admin")throw fail(403,"Only the event host or an administrator can view attendee details.");
    const attendees=db.prepare(`SELECT r.response,COALESCE(NULLIF(u.full_name,''),u.username,'Waltajjii member') AS name FROM hub_post_rsvps r JOIN users u ON u.id=r.user_id WHERE r.post_id=? AND r.response IN ('going','interested') ORDER BY r.created_at`).all(postId);
    res.json({attendees});
  }));
  router.get("/admin/moderation",auth,admin,moderate,handle((req,res)=>{
    const posts=db.prepare(baseSelect+" WHERE p.status='pending' ORDER BY p.created_at,p.id LIMIT 100").all().map(r=>({...publicPost(r),status:r.status,createdAt:r.created_at}));
    const reports=db.prepare(`SELECT r.id,r.post_id,r.reason,r.details,r.created_at,p.title,p.kind FROM hub_post_reports r JOIN hub_posts p ON p.id=r.post_id WHERE r.status='open' ORDER BY r.created_at,r.id LIMIT 100`).all();
    res.json({posts,reports});
  }));
  router.patch("/admin/posts/:id/moderation",auth,admin,moderate,handle((req,res)=>{
    const postId=id(req.params.id),action=clean(req.body?.action,20,true),reason=clean(req.body?.reason??"",1000);
    if(!postId||!["approve","reject","hide","restore"].includes(action)||reason===null)throw fail(400,"Choose a valid moderation action.");
    const row=db.prepare("SELECT id,status FROM hub_posts WHERE id=? AND status!='deleted'").get(postId);
    if(!row)throw fail(404,"Hub listing not found.");
    const status={approve:"approved",reject:"rejected",hide:"hidden",restore:"approved"}[action];
    db.transaction(()=>{
      db.prepare("UPDATE hub_posts SET status=?,moderator_id=?,moderation_note=?,published_at=CASE WHEN ?='approved' THEN COALESCE(published_at,CURRENT_TIMESTAMP) ELSE NULL END,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(status,req.admin.id,reason,status,postId);
      db.prepare("INSERT INTO hub_moderation_events(actor_id,post_id,action,reason) VALUES(?,?,?,?)").run(req.admin.id,postId,action,reason);
    })();
    res.json({id:String(postId),status});
  }));
  router.patch("/admin/reports/:id",auth,admin,moderate,handle((req,res)=>{
    const reportId=id(req.params.id),action=clean(req.body?.action,20,true),note=clean(req.body?.note??"",1000);
    if(!reportId||!["resolve","dismiss"].includes(action)||note===null)throw fail(400,"Choose resolve or dismiss and a valid note.");
    const report=db.prepare("SELECT id,post_id,status FROM hub_post_reports WHERE id=?").get(reportId);
    if(!report)throw fail(404,"Report not found.");
    const status=action==="resolve"?"resolved":"dismissed";
    db.transaction(()=>{
      db.prepare("UPDATE hub_post_reports SET status=?,moderator_id=?,moderator_note=?,resolved_at=CURRENT_TIMESTAMP WHERE id=?").run(status,req.admin.id,note,reportId);
      db.prepare("INSERT INTO hub_moderation_events(actor_id,post_id,action,reason) VALUES(?,?,?,?)").run(req.admin.id,report.post_id,action==="resolve"?"resolve_report":"dismiss_report",note);
    })();
    res.json({id:String(reportId),status});
  }));
  return router;
}
module.exports={createHubRouter,SCHEMA_TABLES};
