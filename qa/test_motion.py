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
       scene.draw(canvas,t);image(from+'-'+to,t)
    }
    if(delta(v,targets(to,3.72,1.6))>.0001)issues.push(['target',from,to])
    scene.cue(from,4.01)
    const midway=scene.pose(4.29)
    scene.cue(to,4.29)
    if(delta(midway,scene.pose(4.29))>.0001)issues.push(['interrupt',from,to])
    pairs.push([from,to])
 }
 // Verify pixels on the original iris texture, gesture timing and the eye/head/shoulder sequence.
 const face=document.createElement('canvas');face.width=face.height=512
 function sample(p,withBlink=true){
   Dragon.blink=withBlink
   Dragon.draw(face,p,1.45)
   return face.getContext('2d').getImageData(211,161,90,39).data
 }
 const diff=(a,b)=>a.reduce((n,v,i)=>n+(Math.abs(b[i]-v)>12),0)
 if(!Dragon.blink)issues.push('default blink')
 const neutral=targets('stand',0,0),closed=targets('stand',1.45,1.45)
 const open=sample(neutral)
 const shut=sample({...neutral,closure:closed.closure})
 const turned=sample({...neutral,gx:15,gy:5})
 if(diff(open,shut)<550||diff(open,turned)<240||diff(open,sample({...neutral,closure:1},false))>0)issues.push('lids or gaze pixels')
 Dragon.blink=true
 const g=Dragon.geometry
 if(Math.abs(g.level-Math.atan2(46,181))>1e-5||g.neck(neutral).roll!==0||neutral.yaw||neutral.pitch)issues.push('neutral alignment')
 const glanceAt=a=>targets('stand',a,a)
 if(glanceAt(2.9).yaw*glanceAt(26.7).yaw>=0)issues.push('idle variation')
 for(let j=0;j<2400;j++){
    const a=j/100
    if(g.blink('type',a)>.55){
       const {lk,rk}=g.keys(a)
       if(Math.max(lk,rk)>.12)issues.push('blink during key strike')
    }
 }
 const early=glanceAt(1.85),following=glanceAt(1.95),settled=glanceAt(2.66)
 if(!(early.gx<-6&&Math.abs(early.yaw)<1e-7&&following.yaw<-.01&&Math.abs(following.torsoX)<.00001&&settled.torsoX<-2))issues.push('eyes head torso order')
 const reading=targets('book',1.23,1.23),lowerLine=targets('book',1.7,1.7)
 if(!(reading.focusX>0&&lowerLine.focusX<0&&lowerLine.focusY>reading.focusY))issues.push('reading sweep')
 if(!(targets('type',.73,.73).pitch>.12&&targets('type',1.88,1.88).pitch>.2&&targets('tea',.1,.1).gy>4))issues.push('attention targets')
 const play=new Animator('stand')
 play.glance(.1,1)
 if(!(play.draw(face,.61).yaw>.1&&play.draw(face,2.4).yaw<0))issues.push('hover return')
 const sleeping=new Animator('curl')
 sleeping.glance(.1,1)
 if(sleeping.draw(face,.58).closure<.999||sleeping.greeting)issues.push('hover woke pet')
 for(const name of ['nap','flop','curl']){
   if(targets(name,2,2).closure<.999)issues.push('sleep blink')
 }
 for(let t=0;t<23.8;t+=.06)if(g.neck(glanceAt(t)).roll!==0)issues.push('resting roll')
 const once=targets('stand',1.45,1.45),back=targets('stand',1.89,1.89)
 if(once.left!==0||once.right!==0||back.left!==1)issues.push('blink')
 // Measure a full typing cycle. Fingertips actuate independently of the head.
 const {neck,keys,wingAngles,screen,hinge,tailPoints}=Dragon.geometry
 const range=a=>Math.max(...a)-Math.min(...a)
 let heads=[],wrists=[],rolls=[],strokes=0,idle=0,prev=0,wings=[],restWings=[],tip=[],restTip=[],lengths=[]
 for(let n=0;n<720;n++){
   const t=n/60,s=targets('type',t,t),h=neck(s),sleep=targets('curl',t,t)
   heads.push(h.x);rolls.push(h.roll);wrists.push(s.ly)
   const press=Math.max(...[s.l0,s.l1,s.l2,s.r0,s.r1,s.r2])
   if(press>.5&&prev<=.5)strokes++
   if(!press)idle++
   prev=press
   wings.push(wingAngles(s,t,1).tip)
   restWings.push(wingAngles(sleep,t,1).tip)
   const points=tailPoints(s,t)
   tip.push(points[32][1]);restTip.push(tailPoints(sleep,t)[32][1])
   lengths.push(points.slice(1).reduce((len,[x,y],i)=>len+Math.hypot(x-points[i][0],y-points[i][1]),0))
 }
 const measured={strokes,idle,headTravel:range(heads),rollDegrees:range(rolls)*180/Math.PI,wrist:range(wrists),
  wing:range(wings),sleepWing:range(restWings),tail:range(tip),sleepTail:range(restTip),extension:range(lengths)}
 if(!(strokes>=30&&strokes<=52&&idle>110&&range(wrists)<3.4&&range(wrists)>1.4))issues.push('typing')
 if(range(heads)>1.7||range(rolls)>.025||Math.abs(hinge.x-256)>.001)issues.push('head or laptop alignment')
 if(range(restWings)>.36*range(wings)||range(restTip)>.4*range(tip)||range(lengths)>.00001)issues.push('secondary motion')
 if(!(screen(0).width<screen(1).width&&screen(.46).height>screen(1).height))issues.push('hinge')
 for(const k of ['nap','curl','flop']){
   const y=Array.from({length:152},(_,j)=>targets(k,j/30,j/30).breathe)
   if(range(y)<9||range(y)>11)issues.push(['sleep',k])
 }
 return {samples,measured,pairs:pairs.length,changed,maxJump,clipped:crops.length,crops:crops.slice(0,12),issues:issues.slice(0,10)}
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
