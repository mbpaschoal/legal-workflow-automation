// A bounded horizontal projection search. Points come from dark, local strokes.
function tilt(xs:Int32Array, ys:Int32Array, count:number, width:number, height:number) {
  if (count < 120) return 0
  const bins = new Int32Array(height + 2*width + 2)
  function score(degrees:number) {
    bins.fill(0)
    const slope = Math.tan(degrees*Math.PI/180)
    let energy = 0
    for (let i=0; i<count; i++) {
      const index = Math.round((ys[i]-slope*xs[i]+width)/3)
      energy += 2*bins[index]++ + 1
    }
    return energy
  }
  const initial = score(0)
  let best = initial, angle = 0
  for (let a=-9; a<=9; a+=.5) {
    const value = score(a)
    if (value>best) { angle=a; best=value }
  }
  const coarse = angle
  for (let i=-4; i<=4; i++) {
    const a = coarse + i/10
    const value = score(a)
    if (value>best) { angle=a; best=value }
  }
  return best > initial*1.14 && Math.abs(angle)>=.5 ? angle : 0
}

export function alternate({data,width:w,height:h}:ImageData) {
  if (w<1 || h<1 || w>3400 || h>3400 || w*h>5_000_000) throw Error("size")
  const gray = new Uint8ClampedArray(w*h)
  const ink = new Uint8ClampedArray(w*h)
  const limit = 40000
  const xs = new Int32Array(limit), ys = new Int32Array(limit)
  let count = 0, color = 0, edges = 0, sharp = 0
  for (let i=0; i<gray.length; i++) {
    const r=data[4*i], g=data[4*i+1], b=data[4*i+2]
    const max=Math.max(r,g,b)
    // Only the second reading suppresses saturated ink. Never infer covered letters.
    if (max-Math.min(r,g,b)>32) { gray[i]=255; color++ }
    else gray[i]=max
    if (i%w) {
      const delta=Math.abs(gray[i]-gray[i-1])
      if (delta>18) edges++
      if (delta>130) sharp++
    }
  }
  // Preserve the first pass contrast on crisp pages. A softer gain retains
  // interior gaps in blurred glyphs. Dark backgrounds need stronger gain.
  const crisp = sharp > edges*.08
  const radius = Math.max(8,Math.round(w/70))
  const columns = new Int32Array(w)
  for (let y=0; y<h; y++) {
    const top=Math.max(0,y-radius), bottom=Math.min(h,y+radius+1)
    for (let row=y===0?0:y+radius; row<bottom; row++)
      for (let x=0; x<w; x++) columns[x]+=gray[row*w+x]
    if (y>radius) for (let x=0; x<w; x++) columns[x]-=gray[(top-1)*w+x]
    let sum=0
    for (let x=0; x<w; x++) {
      const left=Math.max(0,x-radius), right=Math.min(w,x+radius+1)
      for (let col=x===0?0:x+radius; col<right; col++) sum+=columns[col]
      if (x>radius) sum-=columns[left-1]
      const i=y*w+x
      const mean=sum/((right-left)*(bottom-top))
      ink[i]=255+(crisp || color>20 || mean<155 ? 5 : 3.35)*(gray[i]-mean)
      if (ink[i]<145 && (x+y)%3===0) {
        // Deterministic reservoir avoids giving the top of a dense page priority.
        const slot=count<limit ? count : (Math.imul(i+1,2654435761)>>>0)%(count+1)
        if (slot<limit) { xs[slot]=x; ys[slot]=y }
        count++
      }
    }
  }
  const angle=tilt(xs,ys,Math.min(count,limit),w,h)
  const a=angle*Math.PI/180, c=Math.cos(a), s=Math.sin(a)
  // Inverse sampling with a uniform fit keeps corners inside the original budget.
  const scale=c+Math.abs(s)*Math.max(w/h,h/w)
  const image=new ImageData(w,h)
  for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
    const u=(x-w/2)*scale, v=(y-h/2)*scale
    const px=Math.round(c*u-s*v+w/2), py=Math.round(s*u+c*v+h/2)
    const value=px>=0 && px<w && py>=0 && py<h ? ink[py*w+px] : 255
    const i=4*(y*w+x)
    image.data[i]=image.data[i+1]=image.data[i+2]=value
    image.data[i+3]=255
  }
  return {image,angle,color:color>20}
}
