"""Motion quality gates for the actual canvas and all interruptible cue pairs."""

import json
from pathlib import Path

from playwright.sync_api import sync_playwright

src = Path(__file__).resolve().parent.parent / "src"
CHECK = r"""() => {
 const {Animator,names,targets}=Dragon
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=152
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 const issues=[],changed={},crops=[],pairs=[],maxJump={value:0}
 let samples=0
 function image(tag,t) {
   const w=canvas.width, a=ctx.getImageData(0,0,w,w).data
   let area=0,edge=0,hash=0
   for(let i=3;i<a.length;i+=4){
      let p=i>>2
      if(a[i]>62){
        if(p<w||p>=w*(w-1)||p%w==0||p%w==w-1)edge++
        area++
      }
      hash=(hash*31+a[i]+a[i-1])|0
   }
   if(area<1500)issues.push(['empty',tag,t])
   if(edge>0)crops.push([tag,t,edge])
   samples++
   return hash
 }
 for(let name of names){
    let scene=new Animator(name),hashes=new Set()
    for(let n=0;n<128;++n){
      let t=n*.08
      scene.draw(canvas,t)
      hashes.add(image(name,t))
    }
    changed[name]=hashes.size
    if(hashes.size<105)issues.push(['static',name])
 }
 let delta=(a,b)=>Math.max(...Object.keys(a).map(k=>Math.abs(a[k]-b[k])))
 for(let from of names)for(let to of names)if(from!==to){
    const scene=new Animator(from)
    let v=scene.pose(2.12)
    scene.cue(to,2.12)
    if(delta(v,scene.pose(2.12))>.00001)issues.push(['cut',from,to])
    for(let j=0;j<=48;j++){
       const t=2.12+j/30
       const p=scene.pose(t)
       if(!Object.values(p).every(Number.isFinite))issues.push(['invalid',from,to,j])
       let dist=Math.max(...['lx','ly','rx','ry','x','y','tilt'].map(k=>Math.abs(p[k]-v[k])))
       if(dist>maxJump.value)Object.assign(maxJump,{value:dist,from,to,j})
       v=p
       if(j%8===3){scene.draw(canvas,t);image(from+'-'+to,t)}
    }
    if(delta(v,targets(to,3.72,1.6))>.0001)issues.push(['target',from,to])
    scene.cue(from,4.01)
    const midway=scene.pose(4.29)
    scene.cue(to,4.29)
    if(delta(midway,scene.pose(4.29))>.0001)issues.push(['interrupt',from,to])
    pairs.push([from,to])
 }
 // Force exactly the same head transform through a blink and a sleeping state.
 // The portrait must be identical unless the optional eyelid switch is enabled.
 const face=document.createElement('canvas')
 face.width=face.height=512
 function eyeSample(t,blink,asleep){
   Dragon.blink=blink
   const pose={...targets('stand',0,0),x:0,tilt:0,y:0,asleep}
   Dragon.draw(face,pose,t)
   // The lids span both irises. Exclude the outer translucent hair strands
   // where background locks can move under the portrait.
   return face.getContext('2d').getImageData(209,161,89,37).data
 }
 function same(a,b){return a.every((v,i)=>v===b[i])}
 const eyeSampleOpen=eyeSample(1,false,0)
 if(!same(eyeSampleOpen,eyeSample(1.42,false,0))||!same(eyeSampleOpen,eyeSample(1.42,false,1)))issues.push('portrait drift')
 if(same(eyeSampleOpen,eyeSample(1.42,true,0))||same(eyeSampleOpen,eyeSample(1,true,1)))issues.push('eyelid opt-in')
 Dragon.blink=false
 let closed=targets('stand',1.42,1.42)
 if(closed.left!==0||closed.right!==0||targets('stand',1.9,1.9).left!==1)issues.push('blink')
 let t1=targets('type',.08,.08),t2=targets('type',.24,.24)
 if(!(t1.ly>t2.ly+15&&t2.ry>t1.ry+15))issues.push('typing')
 for(const k of ['nap','curl','flop']){
   let a=targets(k,1.1,1.1),b=targets(k,3.3,3.3)
   if(a.left||b.right||Math.abs(a.breathe-b.breathe)<11)issues.push(['sleep',k])
 }
 return {samples,pairs:pairs.length,changed,maxJump,clipped:crops.length,crops:crops.slice(0,12),issues:issues.slice(0,10)}
}"""


def run():
    with sync_playwright() as pw:
        b = pw.chromium.launch(headless=True)
        page = b.new_page()
        page.set_content("<!doctype html><title>Motion QA</title>")
        page.add_script_tag(path=src / "motion.js")
        from base64 import b64encode

        page.evaluate(
            "url=>Dragon.load(url)",
            "data:image/png;base64," + b64encode((src / "companion.png").read_bytes()).decode("ascii"),
        )
        results = page.evaluate(CHECK)
        print(json.dumps(results))
        assert not results["issues"] and not results["clipped"]
        assert results["pairs"] == 240 and len(results["changed"]) == 16
        b.close()


if __name__ == "__main__":
    run()
