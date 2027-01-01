"use strict";
const express=require("express");
const rateLimit=require("express-rate-limit");
const {verifyAccessToken:defaultVerifyAccessToken}=require("../security/access-token");
const RANGES=new Set(["7d","30d","90d"]);
function fail(status,message){return Object.assign(new Error(message),{status});}
function createMarketplaceInsightsRouter(options={}){
 const db=options.db||require("../db"),verify=options.verifyAccessToken||defaultVerifyAccessToken,secret=options.jwtSecret||process.env.JWT_SECRET;
 const tables=new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(x=>x.name));
 if(!tables.has("marketplace_orders"))throw new Error("Marketplace insights require the Phase 236 orders schema.");
 const router=express.Router(),limit=(options.rateLimitImpl||rateLimit)({windowMs:60000,limit:30,standardHeaders:"draft-7",legacyHeaders:false});
 function auth(req,res,next){
  if(typeof secret!=="string"||secret.length<32)return res.status(503).json({error:"Marketplace authentication is not configured."});
  const [scheme,token]=String(req.headers.authorization||"").split(" ");
  if(scheme!=="Bearer"||!token)return res.status(401).json({error:"Login required."});
  try{req.auth=verify(token,secret,db,{issuer:"waltajjii",audience:"waltajjii-users"});if(!Number.isSafeInteger(Number(req.auth?.userId))||Number(req.auth.userId)<1)return res.status(401).json({error:"Invalid or expired login token."});next();}
  catch{return res.status(401).json({error:"Invalid or expired login token."});}
 }
 const handle=fn=>(req,res)=>{try{return fn(req,res);}catch(e){if(Number.isInteger(e.status))return res.status(e.status).json({error:e.message});console.error("Marketplace insights failed:",e.message);return res.status(500).json({error:"Could not load business insights."});}};
 router.get("/insights",auth,limit,handle((req,res)=>{
  const range=RANGES.has(req.query.range)?req.query.range:"30d";
  if(req.query.range&&!RANGES.has(req.query.range))throw fail(400,"Choose a 7d, 30d or 90d reporting period.");
  const modifier="-"+Number(range.slice(0,-1))+" days",seller=Number(req.auth.userId);
  const base=" WHERE seller_id=? AND created_at >= datetime('now', ?)";
  const totals=db.prepare("SELECT COUNT(*) AS orders, SUM(CASE WHEN status IN ('pending','accepted','ready_for_collection') THEN 1 ELSE 0 END) AS open_orders, SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) AS completed_orders, SUM(CASE WHEN status='declined' THEN 1 ELSE 0 END) AS declined_orders, SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END) AS cancelled_orders FROM marketplace_orders"+base).get(seller,modifier);
  const values=db.prepare("SELECT currency_code AS currency, SUM(CASE WHEN status='completed' THEN COALESCE(unit_price_minor,0)*quantity ELSE 0 END) AS completed_value_minor, COUNT(CASE WHEN status='completed' THEN 1 END) AS completed_count FROM marketplace_orders"+base+" GROUP BY currency_code ORDER BY currency_code").all(seller,modifier);
  const daily=db.prepare("SELECT date(created_at) AS day,COUNT(*) AS orders,SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) AS completed FROM marketplace_orders"+base+" GROUP BY date(created_at) ORDER BY day").all(seller,modifier);
  const top=db.prepare("SELECT listing_id AS listingId,listing_title AS title,COUNT(*) AS orders,SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) AS completed_orders FROM marketplace_orders"+base+" GROUP BY listing_id,listing_title ORDER BY orders DESC,completed_orders DESC,title COLLATE NOCASE LIMIT 5").all(seller,modifier);
  const count=Number(totals.orders||0),completed=Number(totals.completed_orders||0);
  return res.json({range,generatedAt:new Date().toISOString(),summary:{orders:count,openOrders:Number(totals.open_orders||0),completedOrders:completed,declinedOrders:Number(totals.declined_orders||0),cancelledOrders:Number(totals.cancelled_orders||0),completionRate:count?Math.round(completed/count*100):0},completedOrderValue:values.map(v=>({currency:v.currency,minorUnits:Number(v.completed_value_minor||0),completedOrders:Number(v.completed_count||0),label:"Completed order value — not verified payments"})),daily:daily.map(d=>({day:d.day,orders:Number(d.orders),completed:Number(d.completed)})),topListings:top.map(x=>({listingId:String(x.listingId),title:x.title,orders:Number(x.orders),completedOrders:Number(x.completed_orders)})),disclaimer:"Order records are operational records only. Completed order value is not proof of payment, collected revenue, profit, or settlement."});
 }));
 return router;
}
module.exports={createMarketplaceInsightsRouter};
