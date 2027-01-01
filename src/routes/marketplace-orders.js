"use strict";
const express=require("express");
const rateLimit=require("express-rate-limit");
const {verifyAccessToken:defaultVerifyAccessToken}=require("../security/access-token");
const STATUSES=new Set(["pending","accepted","ready_for_collection","completed","declined","cancelled"]);
function fail(status,message,code){return Object.assign(new Error(message),{status,code});}
function id(value){const s=String(value??"");if(!/^[1-9][0-9]{0,14}$/.test(s))return null;const n=Number(s);return Number.isSafeInteger(n)?n:null;}
function createMarketplaceOrdersRouter(options={}){
 const db=options.db||require("../db"),verify=options.verifyAccessToken||defaultVerifyAccessToken,secret=options.jwtSecret||process.env.JWT_SECRET;
 if(!db||typeof db.prepare!=="function")throw new TypeError("A SQLite database is required.");
 const tables=new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(x=>x.name));
 const missing=["marketplace_orders","marketplace_order_events","marketplace_listings"].filter(x=>!tables.has(x));
 if(missing.length)throw new Error("Marketplace orders schema is not applied: "+missing.join(", "));
 const router=express.Router();
 const readLimit=(options.rateLimitImpl||rateLimit)({windowMs:60000,limit:60,standardHeaders:"draft-7",legacyHeaders:false});
 const writeLimit=(options.rateLimitImpl||rateLimit)({windowMs:3600000,limit:20,standardHeaders:"draft-7",legacyHeaders:false});
 function auth(req,res,next){
  if(typeof secret!=="string"||secret.length<32)return res.status(503).json({error:"Marketplace authentication is not configured."});
  const [scheme,token]=String(req.headers.authorization||"").split(" ");
  if(scheme!=="Bearer"||!token)return res.status(401).json({error:"Login required."});
  try{req.auth=verify(token,secret,db,{issuer:"waltajjii",audience:"waltajjii-users"});if(!id(req.auth?.userId))return res.status(401).json({error:"Invalid or expired login token."});next();}
  catch{return res.status(401).json({error:"Invalid or expired login token."});}
 }
 const handle=fn=>(req,res)=>{try{return fn(req,res);}catch(e){if(Number.isInteger(e.status))return res.status(e.status).json({error:e.message,code:e.code});if(String(e.code||"").startsWith("SQLITE_CONSTRAINT"))return res.status(409).json({error:"This order conflicts with an existing order or listing state.",code:"ORDER_CONFLICT"});console.error("Marketplace order request failed:",e.message);return res.status(500).json({error:"Could not complete the order request."});}};
 function event(orderId,actor,from,to,note=""){db.prepare("INSERT INTO marketplace_order_events(order_id,actor_id,from_status,to_status,note) VALUES(?,?,?,?,?)").run(orderId,actor,from,to,note);}
 function orderDetails(row){
  const events=db.prepare("SELECT id,actor_id,from_status,to_status,note,created_at AS createdAt FROM marketplace_order_events WHERE order_id=? ORDER BY id").all(row.id);
  return {id:String(row.id),listingId:String(row.listing_id),listingTitle:row.listing_title, buyerId:String(row.buyer_id),buyerUsername:row.buyer_username,sellerId:String(row.seller_id),sellerUsername:row.seller_username,quantity:1,unitPriceMinor:row.unit_price_minor===null?null:Number(row.unit_price_minor),currencyCode:row.currency_code,priceType:row.price_type,buyerNote:row.buyer_note,status:row.status,createdAt:row.created_at,updatedAt:row.updated_at,completedAt:row.completed_at,history:events.map(e=>({id:String(e.id),actorId:e.actor_id===null?null:String(e.actor_id),fromStatus:e.from_status,toStatus:e.to_status,note:e.note,createdAt:e.createdAt}))};
 }
 const select=`SELECT o.*,b.username AS buyer_username,s.username AS seller_username FROM marketplace_orders o JOIN users b ON b.id=o.buyer_id JOIN users s ON s.id=o.seller_id`;
 router.get("/orders",auth,readLimit,handle((req,res)=>{
  const role=req.query.role==="seller"?"seller":req.query.role==="buyer"||req.query.role==null?"buyer":null;
  if(!role)throw fail(400,"Choose buyer or seller orders.");
  const limit=req.query.limit==null?30:Number(req.query.limit),offset=req.query.offset==null?0:Number(req.query.offset);
  if(!Number.isSafeInteger(limit)||limit<1||limit>50||!Number.isSafeInteger(offset)||offset<0||offset>5000)throw fail(400,"Invalid order pagination.");
  const column=role==="buyer"?"buyer_id":"seller_id";
  const rows=db.prepare(select+` WHERE o.${column}=? ORDER BY o.updated_at DESC,o.id DESC LIMIT ? OFFSET ?`).all(req.auth.userId,limit,offset);
  return res.json({orders:rows.map(orderDetails),pagination:{limit,offset}});
 }));
 router.post("/orders",auth,writeLimit,handle((req,res)=>{
  if(!req.body||typeof req.body!=="object"||Array.isArray(req.body)||Object.keys(req.body).some(k=>!["listingId","buyerNote"].includes(k)))throw fail(400,"Provide a listing ID and optional buyer note.");
  const listingId=id(req.body.listingId);if(!listingId)throw fail(400,"Choose a valid listing.");
  const note=typeof req.body.buyerNote==="string"?req.body.buyerNote.normalize("NFKC").trim():"";
  if(note.length>500)throw fail(400,"Order note must be 500 characters or fewer.");
  const listing=db.prepare("SELECT id,seller_id,title,price_type,price_minor,currency_code,status,moderation_state,deleted_at FROM marketplace_listings WHERE id=?").get(listingId);
  if(!listing||listing.status!=="active"||listing.moderation_state!=="approved"||listing.deleted_at)throw fail(404,"This approved listing is no longer available.");
  if(Number(listing.seller_id)===Number(req.auth.userId))throw fail(403,"You cannot place an order on your own listing.");
  if(!["fixed","free"].includes(listing.price_type))throw fail(409,"This listing requires contacting the seller or agreeing a price first; online order requests are not enabled for it.");
  const create=db.transaction(()=>{
   const result=db.prepare("INSERT INTO marketplace_orders(listing_id,buyer_id,seller_id,listing_title,unit_price_minor,currency_code,price_type,buyer_note) VALUES(?,?,?,?,?,?,?,?)").run(listing.id,req.auth.userId,listing.seller_id,listing.title,listing.price_minor,listing.currency_code,listing.price_type,note);
   event(result.lastInsertRowid,req.auth.userId,null,"pending");
   return result.lastInsertRowid;
  });
  const orderId=create();const row=db.prepare(select+" WHERE o.id=?").get(orderId);
  return res.status(201).json({order:orderDetails(row),message:"Order request sent to the seller. No payment has been collected."});
 }));
 router.post("/orders/:id/status",auth,writeLimit,handle((req,res)=>{
  const orderId=id(req.params.id);if(!orderId)throw fail(404,"Order not found.");
  if(!req.body||typeof req.body!=="object"||Array.isArray(req.body)||Object.keys(req.body).some(k=>!["status","note"].includes(k)))throw fail(400,"Provide a valid order status and optional note.");
  const next=req.body.status,note=typeof req.body.note==="string"?req.body.note.normalize("NFKC").trim():"";
  if(!STATUSES.has(next)||note.length>500)throw fail(400,"Choose a valid status and a note up to 500 characters.");
  const row=db.prepare("SELECT * FROM marketplace_orders WHERE id=?").get(orderId);if(!row)throw fail(404,"Order not found.");
  const actor=Number(req.auth.userId),buyer=Number(row.buyer_id)===actor,seller=Number(row.seller_id)===actor;
  if(!buyer&&!seller)throw fail(404,"Order not found.");
  const allowed=buyer?({pending:["cancelled"],accepted:["cancelled"]}):({pending:["accepted","declined","cancelled"],accepted:["ready_for_collection","cancelled"],ready_for_collection:["completed","cancelled"]});
  if(!(allowed[row.status]||[]).includes(next))throw fail(409,"That status change is not allowed for your role or the current order state.", "INVALID_ORDER_TRANSITION");
  const update=db.transaction(()=>{
   const result=db.prepare("UPDATE marketplace_orders SET status=?,updated_at=CURRENT_TIMESTAMP,completed_at=CASE WHEN ?='completed' THEN CURRENT_TIMESTAMP WHEN ?='completed' THEN completed_at ELSE NULL END WHERE id=? AND status=?").run(next,next,row.status,orderId,row.status);
   if(result.changes!==1)throw fail(409,"The order changed; refresh and try again.");
   event(orderId,actor,row.status,next,note);
  });
  update();return res.json({order:orderDetails(db.prepare(select+" WHERE o.id=?").get(orderId)),message:"Order status updated. This does not record or collect payment."});
 }));
 return router;
}
module.exports={createMarketplaceOrdersRouter,SCHEMA_TABLES:["marketplace_orders","marketplace_order_events"]};
