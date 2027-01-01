"use strict";
const express=require("express");
const {verifyAccessToken}=require("../security/access-token");
const {LEARNING_TRANSLATIONS,LEARNING_LANGUAGE_OPTIONS}=require("../data/learning-translations");
const COURSES=[
{id:"digital-foundations",title:"Digital Foundations",summary:"Build confidence with everyday digital tools, online information, and practical learning habits.",category:"Digital skills",level:"Beginner",language:"English",minutes:30,lessons:[
["getting-started","Getting started with digital learning",8,"Digital learning means using connected devices and trusted online resources to build knowledge and skills.\n\nStart with one clear goal. Choose a topic, identify what you want to be able to do, and break it into small steps.\n\nPractice: write down one digital skill you want to improve this week."],
["finding-information","Finding useful information",10,"Use specific search terms. Compare reliable sources, check who published the information, and look for a publication date.\n\nBe cautious when a page makes dramatic claims without evidence or asks you to share private information.\n\nPractice: find two sources about a topic and note who published each one."],
["learning-routine","Create a learning routine",12,"Short, regular practice is often easier to maintain than one long session. Choose a realistic time, keep notes, and revisit difficult ideas.\n\nAt the end of each session, summarize what you learned and choose one next step.\n\nPractice: plan three short learning sessions for the coming week."]]},
{id:"online-safety",title:"Online Safety and Privacy",summary:"Learn practical steps for protecting accounts, recognizing suspicious messages, and sharing responsibly.",category:"Privacy & safety",level:"Beginner",language:"English",minutes:35,lessons:[
["protect-account","Protect your account",12,"Use a unique, strong password for every important account. A password manager can help.\n\nEnable multi-factor authentication when available. Never share one-time codes, recovery codes, or passwords with someone who contacts you unexpectedly.\n\nPractice: review the security settings on an account you own."],
["spot-scams","Recognize suspicious messages",11,"Be careful with unexpected messages that create urgency, promise prizes, request money, or ask you to open an unfamiliar link.\n\nCheck the sender using a separate trusted channel. Do not rely only on a display name or logo.\n\nPractice: identify the sender, request, and link destination before acting."],
["share-safely","Share information thoughtfully",12,"Before posting, consider whether information identifies you or someone else, whether you have permission to share it, and who can see it.\n\nAvoid posting passwords, verification codes, private documents, or another person's contact details without permission.\n\nPractice: review the audience and privacy settings before publishing."]]},
{id:"afaan-oromo-digital",title:"Afaan Oromo in Digital Spaces",summary:"Explore clear, respectful communication and practical language habits for digital conversations.",category:"Language & communication",level:"Beginner",language:"English",minutes:25,lessons:[
["digital-language","Language in digital spaces",8,"Digital communication can include text, voice, images, and video. Choose the format that makes your message clear and accessible.\n\nWhen writing Afaan Oromo, use consistent Qubee spelling and review names and borrowed words carefully. Avoid assuming every reader uses the same device or keyboard.\n\nPractice: write a short, clear message and review it before sending."],
["respectful-messages","Write clear and respectful messages",8,"A useful message explains its purpose, includes the details the reader needs, and uses a respectful tone.\n\nUse paragraphs for longer messages. Avoid sharing a private conversation outside its intended audience without permission.\n\nPractice: rewrite a long message as three short, clear sentences."],
["language-practice","Build a language practice habit",9,"Keep a personal list of words and expressions you want to learn. Record the context in which each expression is used and check uncertain meanings with trusted speakers or references.\n\nMachine translation can help with a first draft, but it may miss nuance. Review important translations before relying on them.\n\nPractice: collect five useful expressions and note an example for each."]]}];
const COURSE_DETAILS={
"digital-foundations":{
audience:"Learners who want practical confidence using everyday digital tools.",
prerequisites:"No prior technical experience is required. A phone, tablet, or computer is enough.",
objectives:["Identify a practical digital learning goal and break it into manageable steps.","Find and compare information from trustworthy online sources.","Create a realistic routine for continued independent learning."],
outcomes:["A personal digital-skills goal.","A simple checklist for evaluating online information.","A one-week learning routine."]
},
"online-safety":{
audience:"Anyone who uses messaging, social media, email, or online services.",
prerequisites:"No specialist knowledge is required. Bring an account you own for the optional settings review.",
objectives:["Strengthen account protection with unique passwords and multi-factor authentication.","Recognize common warning signs in suspicious messages.","Make safer decisions about personal information and audience settings."],
outcomes:["An account-security review checklist.","A practical method for checking suspicious messages.","A personal safe-sharing checklist."]
},
"afaan-oromo-digital":{
audience:"People who communicate in Afaan Oromo online and want clearer, more respectful digital conversations.",
prerequisites:"Basic reading and writing ability in Afaan Oromo is helpful. No specialist software is needed.",
objectives:["Choose suitable formats for clear digital communication.","Write concise, respectful messages for different audiences.","Build a practical habit for learning and reviewing Afaan Oromo expressions."],
outcomes:["A clear short digital message.","A respectful-message review checklist.","A personal vocabulary and expression practice list."]
}
};
const OROMO_CONTENT={
"digital-foundations":{
title:"Bu’uura Dandeettii Dijitaalaa",
summary:"Meeshaalee dijitaalaa guyyaa guyyaan fayyadamnu, odeeffannoo interneetii fi mala barachuu irratti ofitti amanamummaa horadhu.",
category:"Dandeettii dijitaalaa",language:"Afaan Oromoo",
audience:"Namoota bilbila harkaa, kompiitara ykn meeshaalee dijitaalaa biroo fayyadamuudhaan beekumsa isaanii cimsachuu barbaadaniif.",
prerequisites:"Muuxannoo teeknooloojii duraanii qabaachuun hin barbaachisu. Bilbila harkaa, taableetii ykn kompiitara qabaachuun ni gaha.",
objectives:["Kaayyoo barachuu tokko ifa ta’e kaa’uu fi hojii xixiqqaatti qooduu.","Maddoota odeeffannoo amanamoo barbaaduu, madaaluu fi walbira qabuu.","Sagantaa shaakala salphaa fi itti fufiinsa qabu qopheessuu."],
outcomes:["Kaayyoo dandeettii dijitaalaa dhuunfaa.","Tarree gabaabaa maddoota odeeffannoo madaaluuf gargaaru.","Sagantaa barnootaa torban tokkoo."],
lessons:{
"getting-started":{title:"Barnoota dijitaalaa jalqabuu",content:"Barnoonni dijitaalaa meeshaalee walqunnamtii qabu fi maddoota interneetii amanamoo fayyadamuun beekumsaa fi dandeettii horachuudha.\n\nJalqaba kaayyoo tokko ifa ta’e filadhu. Mata duree barachuu barbaaddu adda baasi; maal gochuu akka dandeessu barachuu barbaaddu ibsi; achiis hojii xixiqqaatti qoodi.\n\nShaakala: dandeettii dijitaalaa torban kana fooyyessuu barbaaddu tokko barreessi."},
"finding-information":{title:"Odeeffannoo barbaachisaa argachuu",content:"Jechoota barbaachaa ifoo fi adda ta’an fayyadami. Maddoota amanamoo walbira qabi; odeeffannoon sun eenyuun akka maxxanfameefi yoom akka maxxanfame ilaali.\n\nOdeeffannoo ragaan hin deeggaramne dhugaa guddaa fakkeessanii dhiyeessan ykn odeeffannoo dhuunfaa kee gaafatan irraa of eeggadhu.\n\nShaakala: waa’ee mata duree tokkoo maddoota lama barbaadi; eenyutu akka maxxanse galmeessi."},
"learning-routine":{title:"Aadaa barachuu uumuu",content:"Yeroo gabaabaa keessatti yeroo yeroon shaakaluun, yeroo dheeraa yeroo tokko qofa barachuu caalaa, itti fufuun salphaa ta’uu danda’a. Yeroo siif mijatu filadhu; yaadannoo qabadhu; yaada siif ulfaate irra deebi’i.\n\nBarnoota tokko booda waan baratte gabaabsee barreessi; tarkaanfii itti aanu murteessi.\n\nShaakala: torban dhufu keessatti yeroo sadii barachuuf sagantaa qopheessi."}
}},
"online-safety":{
title:"Nageenya fi Iccitii Interneetii",
summary:"Akkaawuntii kee eeguuf, ergaawwan shakkisiisoo adda baasuuf, akkasumas odeeffannoo of eeggannoodhaan qooduuf mala qabatamaa baradhu.",
category:"Iccitii fi nageenya",language:"Afaan Oromoo",
audience:"Namoota ergaa gabaabaa, miidiyaa hawaasaa, imeelii ykn tajaajila interneetii biroo fayyadaman hundaaf.",
prerequisites:"Beekumsi addaa hin barbaachisu. Shaakala filannoo kana keessatti qindaa’ina nageenyaa akkaawuntii kee ilaali.",
objectives:["Jecha darbii cimaa fi adda ta’e, akkasumas mirkaneessa sadarkaa lamaa fayyadamuudhaan akkaawuntii eegu.","Mallattoolee ergaa gowwoomsaa ykn shakkisiisoo beekuu.","Odeeffannoo dhuunfaa fi namoota arguu danda’an irratti murtii nageenya qabu kennuu."],
outcomes:["Tarree sakatta’iinsa nageenya akkaawuntii.","Mala ergaa shakkisiisaa qorachuu.","Tarree odeeffannoo nageenyaan qooduuf gargaaru."],
lessons:{
"protect-account":{title:"Akkaawuntii kee eegi",content:"Akkaawuntii barbaachisaa hundaaf jecha darbii cimaa fi adda ta’e fayyadami. Sagantaan jechoota darbii kuusu (password manager) si gargaaruu danda’a.\n\nYeroo danda’ametti mirkaneessa sadarkaa lamaa (multi-factor authentication) hojii irra oolchi. Koodii yeroo tokkoof kennamu, koodii akkaawuntii deebisanii argachuuf gargaaru ykn jecha darbii nama si qunname kamiifiyyuu hin kennin.\n\nShaakala: qindaa’ina nageenya akkaawuntii ati dhuunfaatti qabdu sakatta’i."},
"spot-scams":{title:"Ergaawwan gowwoomsaa adda baasi",content:"Ergaawwan hin eegamne ariifachiisan, badhaasa waadaa galan, maallaqa gaafatan ykn liinkii hin beekamne akka banu si gaafatan irraa of eeggadhu.\n\nErgaa sana irraa adda ta’een, karaa amanamaa biraatiin eenyummaa nama ergaa sana erge mirkaneessi. Maqaa mul’atu ykn mallattoo dhaabbataa qofa hin amaniin.\n\nShaakala: tarkaanfii fudhachuu dura eenyu akka erge, maal akka gaafate, fi liinkiin eessa akka geessu adda baasi."},
"share-safely":{title:"Odeeffannoo of eeggannoodhaan qoodi",content:"Odeeffannoo tokko maxxansuu dura, inni si ykn nama biraa adda baasuu danda’uu isaa, hayyama qooduu qabaachuu kee, akkasumas eenyutu arguu akka danda’u yaadi.\n\nJecha darbii, koodii mirkaneessaa, galmee dhuunfaa ykn odeeffannoo quunnamtii nama biraa hayyama malee hin qoodin.\n\nShaakala: odeeffannoo maxxansuu dura namoonni eenyu akka argan fi qindaa’ina iccitii sakatta’i."}
}},
"afaan-oromo-digital":{
title:"Afaan Oromoo Addunyaa Dijitaalaa Keessatti",
summary:"Walqunnamtii dijitaalaa keessatti ifatti fi kabajaan barreessuu, akkasumas Afaan Oromoo sirriitti fayyadamuuf shaakala qabatamaa.",
category:"Afaanii fi qunnamtii",language:"Afaan Oromoo",
audience:"Namoota Afaan Oromoo interneetii irratti fayyadaman, barreessuu fi walqunnamtii isaanii fooyyessuu barbaadaniif.",
prerequisites:"Dubbisuu fi barreessuu Afaan Oromoo bu’uuraa beekuun ni gargaara. Sagantaa addaa hin barbaachisu.",
objectives:["Ergaa ifa ta’e dabarsuuf bifa qunnamtii mijataa filachuu.","Ergaa gabaabaa, ifaa fi kabajamaa barreessuu.","Jechootaa fi himoota Afaan Oromoo barachuuf shaakala itti fufiinsa qabu uumuu."],
outcomes:["Ergaa dijitaalaa gabaabaa fi ifa ta’e.","Tarree ergaa kabajamaa ta’uu isaa sakatta’uuf gargaaru.","Tarree jechootaa fi himoota dhuunfaa barachuuf gargaaru."],
lessons:{
"digital-language":{title:"Afaan addunyaa dijitaalaa keessatti",content:"Qunnamtiin dijitaalaa barreeffama, sagalee, suuraa fi viidiyoo fayyadamuu danda’a. Ergaa kee ifatti dabarsuuf bifa dubbistootaaf mijatu filadhu.\n\nAfaan Oromoo yeroo barreessitu, sirna qubee Qubee walfakkaataa fayyadami; maqaa namootaa fi jechoota ergifamoo sirriitti ilaali. Dubbistoonni hundi meeshaa ykn kiiboordii tokko fayyadamu jedhanii hin yaadin.\n\nShaakala: ergaa gabaabaa barreessi; erguu dura irra deebi’ii dubbisi."},
"respectful-messages":{title:"Ergaa ifaa fi kabajamaa barreessi",content:"Ergaan gaariin kaayyoo isaa ibsa, odeeffannoo dubbistaan barbaadu dabarsa, akkasumas haala kabajamaa ta’een barreeffama.\n\nErgaa dheeraa keeyyata xixiqqaatti qoodi. Hayyama malee haasawa dhuunfaa nama biraatti hin qoodin.\n\nShaakala: ergaa dheeraa tokko himoota gabaabaa sadiitti jijjiiri."},
"language-practice":{title:"Shaakala afaanii itti fufi",content:"Jechootaa fi himoota barachuu barbaaddu tarree dhuunfaa keessatti kuusi. Jechi tokko haala akkamii keessatti akka fayyadamu galmeessi; hiika isaa yoo shakkite nama afaanicha sirriitti beeku ykn madda amanamaa gaafadhu.\n\nHiikkaan ofumaan hojjetamu (machine translation) jalqabaaf si gargaaruu danda’a; garuu hiika gadi fagoo ykn haala jechoonni itti fayyadaman sirriitti dabarsuu dhiisuu danda’a. Hiikkaa barbaachisaa ta’e osoo hin fayyadamin dura nama afaanicha sirriitti beeku akka ilaalu godhi.\n\nShaakala: jechoota ykn himoota faayidaa qaban shan walitti qabi; tokkoon tokkoon isaanii fakkeenya hima keessatti itti fayyadami."}
}}
};
function ensureLearningSchema(db){
db.exec("CREATE TABLE IF NOT EXISTS learning_courses(id TEXT PRIMARY KEY,title TEXT NOT NULL,summary TEXT NOT NULL,category TEXT NOT NULL,level TEXT NOT NULL,language TEXT NOT NULL,estimated_minutes INTEGER NOT NULL CHECK(estimated_minutes>0),is_published INTEGER NOT NULL DEFAULT 1 CHECK(is_published IN (0,1)),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);"+
"CREATE TABLE IF NOT EXISTS learning_lessons(id TEXT PRIMARY KEY,course_id TEXT NOT NULL,title TEXT NOT NULL,content TEXT NOT NULL,sort_order INTEGER NOT NULL,estimated_minutes INTEGER NOT NULL CHECK(estimated_minutes>0),FOREIGN KEY(course_id) REFERENCES learning_courses(id) ON DELETE CASCADE);"+
"CREATE INDEX IF NOT EXISTS idx_learning_lessons_course ON learning_lessons(course_id,sort_order);"+
"CREATE TABLE IF NOT EXISTS learning_enrollments(user_id INTEGER NOT NULL,course_id TEXT NOT NULL,enrolled_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,completed_at TEXT,PRIMARY KEY(user_id,course_id),FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,FOREIGN KEY(course_id) REFERENCES learning_courses(id) ON DELETE CASCADE);"+
"CREATE TABLE IF NOT EXISTS learning_lesson_progress(user_id INTEGER NOT NULL,lesson_id TEXT NOT NULL,completed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(user_id,lesson_id),FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,FOREIGN KEY(lesson_id) REFERENCES learning_lessons(id) ON DELETE CASCADE);");
const ci=db.prepare("INSERT OR IGNORE INTO learning_courses(id,title,summary,category,level,language,estimated_minutes,is_published) VALUES(?,?,?,?,?,?,?,1)"),li=db.prepare("INSERT OR IGNORE INTO learning_lessons(id,course_id,title,content,sort_order,estimated_minutes) VALUES(?,?,?,?,?,?)");
db.transaction(()=>{for(const c of COURSES){ci.run(c.id,c.title,c.summary,c.category,c.level,c.language,c.minutes);c.lessons.forEach((l,i)=>li.run(l[0],c.id,l[1],l[3],i+1,l[2]));}})();
}
function createLearningRouter({db,jwtSecret}={}){
if(!db||typeof db.prepare!=="function")throw new TypeError("A SQLite database is required.");ensureLearningSchema(db);const router=express.Router(),valid=v=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(v||""))&&String(v).length<=80;
router.use((req,res,next)=>{if(typeof jwtSecret!=="string"||jwtSecret.length<32)return res.status(503).json({error:"Learning authentication is not configured."});const [scheme,t]=String(req.headers.authorization||"").split(" ");if(scheme!=="Bearer"||!t)return res.status(401).json({error:"Login required."});try{req.auth=verifyAccessToken(t,jwtSecret,db,{issuer:"waltajjii",audience:"waltajjii-users"});if(!req.auth?.userId)return res.status(401).json({error:"Invalid or expired login token."});return next();}catch{return res.status(401).json({error:"Invalid or expired login token."});}});
const handle=fn=>(req,res)=>{try{return fn(req,res);}catch(e){console.error("Learning request failed:",e?.message||"Unknown error");return res.status(500).json({error:"The Learning service could not complete this request."});}};
router.get("/courses",handle((req,res)=>{const q=typeof req.query.q==="string"?req.query.q.trim():"",cat=typeof req.query.category==="string"?req.query.category.trim():"";if(q.length>80||cat.length>60)return res.status(400).json({error:"Learning search filters are too long."});const rows=db.prepare("SELECT c.id,c.title,c.summary,c.category,c.level,c.language,c.estimated_minutes AS estimatedMinutes,(SELECT COUNT(*) FROM learning_lessons l WHERE l.course_id=c.id) AS lessonCount,CASE WHEN e.user_id IS NULL THEN 0 ELSE 1 END AS enrolled,(SELECT COUNT(*) FROM learning_lessons l JOIN learning_lesson_progress p ON p.lesson_id=l.id AND p.user_id=? WHERE l.course_id=c.id) AS completedLessons,e.completed_at AS completedAt FROM learning_courses c LEFT JOIN learning_enrollments e ON e.course_id=c.id AND e.user_id=? WHERE c.is_published=1 AND (?='' OR instr(lower(c.title),lower(?))>0 OR instr(lower(c.summary),lower(?))>0) AND (?='' OR c.category=?) ORDER BY c.category COLLATE NOCASE,c.title COLLATE NOCASE LIMIT 50").all(req.auth.userId,req.auth.userId,q,q,q,cat,cat);res.set("Cache-Control","no-store");return res.json({courses:rows.map(r=>{const n=Number(r.lessonCount),done=Number(r.completedLessons),oromo=OROMO_CONTENT[r.id]||{};return{id:r.id,title:r.title,summary:r.summary,category:r.category,level:r.level,language:r.language,estimatedMinutes:Number(r.estimatedMinutes),lessonCount:n,enrolled:Boolean(r.enrolled),completedLessons:done,progressPercent:n?Math.round(done/n*100):0,completedAt:r.completedAt||null,oromo:{title:oromo.title||r.title,summary:oromo.summary||r.summary,category:oromo.category||r.category,language:oromo.language||"Afaan Oromoo"},translations:Object.fromEntries(LEARNING_LANGUAGE_OPTIONS.filter(x=>x.code!=="en").map(({code})=>{const t=LEARNING_TRANSLATIONS[code]?.[r.id];return[code,t?{title:t.title,summary:t.summary,category:t.category,language:t.language}:null];}).filter(([,v])=>v))};})});}));
router.get("/courses/:courseId",handle((req,res)=>{
if(!valid(req.params.courseId))return res.status(404).json({error:"Course not found."});
const course=db.prepare("SELECT id,title,summary,category,level,language,estimated_minutes AS estimatedMinutes FROM learning_courses WHERE id=? AND is_published=1").get(req.params.courseId);
if(!course)return res.status(404).json({error:"Course not found."});
const enrollment=db.prepare("SELECT completed_at AS completedAt FROM learning_enrollments WHERE user_id=? AND course_id=?").get(req.auth.userId,course.id);
const lessons=db.prepare("SELECT l.id,l.title,l.content,l.sort_order AS sortOrder,l.estimated_minutes AS estimatedMinutes,p.completed_at AS completedAt FROM learning_lessons l LEFT JOIN learning_lesson_progress p ON p.lesson_id=l.id AND p.user_id=? WHERE l.course_id=? ORDER BY l.sort_order").all(req.auth.userId,course.id);
const oromo=OROMO_CONTENT[course.id]||{};
res.set("Cache-Control","no-store");
return res.json({
course:{
...course,
...(COURSE_DETAILS[course.id]||{}),
estimatedMinutes:Number(course.estimatedMinutes),
enrolled:Boolean(enrollment),
completedAt:enrollment?.completedAt||null,
oromo:{
title:oromo.title||course.title,
summary:oromo.summary||course.summary,
category:oromo.category||course.category,
audience:oromo.audience||"",
prerequisites:oromo.prerequisites||"",
objectives:oromo.objectives||[],
outcomes:oromo.outcomes||[]
},
translations:Object.fromEntries(LEARNING_LANGUAGE_OPTIONS.filter(x=>x.code!=="en").map(({code})=>{const t=LEARNING_TRANSLATIONS[code]?.[course.id];return[code,t||null];}).filter(([,v])=>v))
},
lessons:lessons.map(lesson=>({
...lesson,
sortOrder:Number(lesson.sortOrder),
estimatedMinutes:Number(lesson.estimatedMinutes),
completed:Boolean(lesson.completedAt),
oromo:(oromo.lessons||{})[lesson.id]||{title:lesson.title,content:lesson.content},
translations:Object.fromEntries(LEARNING_LANGUAGE_OPTIONS.filter(x=>x.code!=="en").map(({code})=>{const t=LEARNING_TRANSLATIONS[code]?.[course.id]?.lessons?.[lesson.id];return[code,t||null];}).filter(([,v])=>v))
}))
});
}));

router.post("/courses/:courseId/enroll",handle((req,res)=>{if(!valid(req.params.courseId))return res.status(404).json({error:"Course not found."});const c=db.prepare("SELECT id FROM learning_courses WHERE id=? AND is_published=1").get(req.params.courseId);if(!c)return res.status(404).json({error:"Course not found."});const r=db.prepare("INSERT OR IGNORE INTO learning_enrollments(user_id,course_id) VALUES(?,?)").run(req.auth.userId,c.id);res.set("Cache-Control","no-store");return res.status(r.changes?201:200).json({enrolled:true,message:r.changes?"You are enrolled.":"You are already enrolled."});}));
router.put("/lessons/:lessonId/progress",handle((req,res)=>{if(!valid(req.params.lessonId))return res.status(404).json({error:"Lesson not found."});if(typeof req.body?.completed!=="boolean")return res.status(400).json({error:"completed must be true or false."});const l=db.prepare("SELECT id,course_id AS courseId FROM learning_lessons WHERE id=?").get(req.params.lessonId);if(!l)return res.status(404).json({error:"Lesson not found."});if(!db.prepare("SELECT 1 FROM learning_enrollments WHERE user_id=? AND course_id=?").get(req.auth.userId,l.courseId))return res.status(403).json({error:"Enroll in this course before updating lesson progress."});const p=db.transaction(()=>{if(req.body.completed)db.prepare("INSERT OR IGNORE INTO learning_lesson_progress(user_id,lesson_id) VALUES(?,?)").run(req.auth.userId,l.id);else db.prepare("DELETE FROM learning_lesson_progress WHERE user_id=? AND lesson_id=?").run(req.auth.userId,l.id);const c=db.prepare("SELECT COUNT(*) AS total,SUM(CASE WHEN p.lesson_id IS NULL THEN 0 ELSE 1 END) AS completed FROM learning_lessons x LEFT JOIN learning_lesson_progress p ON p.lesson_id=x.id AND p.user_id=? WHERE x.course_id=?").get(req.auth.userId,l.courseId),n=Number(c.total),done=Number(c.completed||0),at=n>0&&done===n?new Date().toISOString():null;db.prepare("UPDATE learning_enrollments SET completed_at=? WHERE user_id=? AND course_id=?").run(at,req.auth.userId,l.courseId);return{total:n,completed:done,progressPercent:n?Math.round(done/n*100):0,completedAt:at};})();res.set("Cache-Control","no-store");return res.json({lessonId:l.id,completed:req.body.completed,progress:p});}));
return router;
}
module.exports={createLearningRouter,ensureLearningSchema,COURSES};
