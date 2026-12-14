"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {LEARNING_TRANSLATIONS,LEARNING_LANGUAGE_OPTIONS,getLearningTranslation}=require("../src/data/learning-translations");

const courseIds=["digital-foundations","online-safety","afaan-oromo-digital"];
const lessonIds={
  "digital-foundations":["getting-started","finding-information","learning-routine"],
  "online-safety":["protect-account","spot-scams","share-safely"],
  "afaan-oromo-digital":["digital-language","respectful-messages","language-practice"]
};

test("Learning exposes exactly the seven supported language choices",()=>{
  assert.deepEqual(LEARNING_LANGUAGE_OPTIONS.map(x=>x.code),["en","om","am","ar","so","fr","zh"]);
  assert.equal(LEARNING_LANGUAGE_OPTIONS.find(x=>x.code==="ar").direction,"rtl");
});

test("every published Learning course has complete translations in all six non-English languages",()=>{
  for(const language of ["om","am","ar","so","fr","zh"]){
    for(const courseId of courseIds){
      const course=LEARNING_TRANSLATIONS[language]?.[courseId];
      assert.ok(course,language+" missing "+courseId);
      for(const field of ["title","summary","category","language","audience","prerequisites"]){
        assert.equal(typeof course[field],"string",language+" "+courseId+" missing "+field);
        assert.ok(course[field].trim().length>0,language+" "+courseId+" empty "+field);
      }
      for(const field of ["objectives","outcomes"]){
        assert.equal(course[field].length,3,language+" "+courseId+" "+field);
        assert.ok(course[field].every(value=>typeof value==="string"&&value.trim()),language+" "+courseId+" invalid "+field);
      }
      for(const lessonId of lessonIds[courseId]){
        const lesson=course.lessons?.[lessonId];
        assert.ok(lesson,language+" missing lesson "+courseId+"/"+lessonId);
        assert.ok(lesson.title?.trim(),language+" missing lesson title "+lessonId);
        assert.ok(lesson.content?.trim(),language+" missing lesson content "+lessonId);
        assert.ok(lesson.content.split("\\n\\n").length>=2,language+" lesson should include explanation and exercise "+lessonId);
      }
    }
  }
});

test("English uses the source content fallback and unknown locales do not invent translations",()=>{
  assert.equal(getLearningTranslation("digital-foundations","en"),null);
  assert.equal(getLearningTranslation("digital-foundations","xx"),null);
});
