const test=require('node:test');
const assert=require('node:assert/strict');
const {buildPosentReel}=require('../js/posent-reel');
const motion=require('../js/reel-motion');
const brief={id:'a'.repeat(24),type:'posent.reel.v1',name:'Funda',topic:'Cómo elegir',script:['Una funda','Mira los detalles','Confirma disponibilidad']};
test('POSENT produce tres escenas compatibles con el motor editorial',()=>{
  const reel=motion.prepare(buildPosentReel({...brief,themeUrl:'unused'}));
  assert.equal(reel.scenes.length,3);
  assert.ok(reel.scenes.every(motion.supports));
  assert.equal(reel.themeUrl,undefined);
  assert.deepEqual(reel.scenes.map(s=>s.script),brief.script);
});
test('rechaza estructura incompleta y etiquetas',()=>{
  assert.throws(()=>buildPosentReel({...brief,script:['hola']}));
  assert.throws(()=>buildPosentReel({...brief,name:'<b>producto</b>'}));
});
test('la cámara continúa en el mismo punto entre las tres escenas',()=>{
  for(let i=0;i<2;i++){
    assert.equal(motion.pan(i,1,3),motion.pan(i+1,0,3));
  }
  assert.ok(motion.pan(0,.8,3)>motion.pan(0,.1,3));
  assert.equal(motion.pan(2,1,3),58);
});
