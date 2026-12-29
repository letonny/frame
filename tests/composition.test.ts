import test from "node:test";
import assert from "node:assert/strict";
import { analyzeComposition, compositionAdvice } from "../src/lib/composition.ts";

function image(width: number, height: number, fn: (x: number,y:number) => number) {
  const data = new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++) for(let x=0;x<width;x++){
    const i=(y*width+x)*4;
    data[i]=data[i+1]=data[i+2]=fn(x,y); data[i+3]=255;
  }
  return {width,height,data};
}
test("flat image does not invent a detail center", () => {
  const result=analyzeComposition(image(64,64,()=>128));
  assert.equal(result.contrastCenter,null);
  assert.equal(result.leftDetail,null);
  assert.equal(compositionAdvice(result).length,3);
});
test("asymmetric detail is located on left",()=>{
  const result=analyzeComposition(image(96,96,(x,y)=> x<36&&y<48&&(x+y)%8<4?230:25));
  assert.ok(result.contrastCenter && result.contrastCenter.x<0.4);
  assert.ok(result.leftDetail && result.leftDetail>0.7);
});
test("solid dark and bright pixels counted",()=>{
  const result=analyzeComposition(image(32,32,(x)=>x<16?0:255));
  assert.equal(result.lowTone,.5);assert.equal(result.highTone,.5);
});
test("invalid dimensions rejected",()=>{
  assert.throws(()=>analyzeComposition({width:2,height:2,data:[]}));
});
test("transparent pixels are not treated as hidden detail",()=>{
  const i=image(32,32,(x)=>x%2?0:255);
  for(let p=3;p<i.data.length;p+=4)i.data[p]=0;
  assert.equal(analyzeComposition(i).contrastCenter,null);
});
