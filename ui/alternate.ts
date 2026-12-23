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

// A nearest-neighbour rotation can erase the thin stroke closing a digit.
// Interpolate the four surrounding samples, treating off-page pixels as white.
export function sampleInk(ink:Uint8ClampedArray,w:number,h:number,x:number,y:number) {
  const left=Math.floor(x), top=Math.floor(y)
  if (left < -1 || left >= w || top < -1 || top >= h) return 255
  const dx=x-left, dy=y-top, i=top*w+left
  const a=top>=0 && left>=0 ? ink[i] : 255
  const b=top>=0 && left+1<w ? ink[i+1] : 255
  const c=top+1<h && left>=0 ? ink[i+w] : 255
  const d=top+1<h && left+1<w ? ink[i+w+1] : 255
  return (1-dy)*(a+(b-a)*dx)+dy*(c+(d-c)*dx)
}

// Count mid-dark areas rather than black print. A bright region must
// coexist with them so an evenly gray page does not trigger this branch.
export function unevenLight(dark:number, light:number, pixels:number) {
  return dark > pixels*.30 && light > pixels*.05
}

// A faint narrow trail below a darker dot can resemble a comma.
// Keep strong tails and wide strokes. Only inspect the second OCR raster.
export function clearTrails(ink:Uint8ClampedArray,gray:Uint8ClampedArray,w:number,h:number,relaxed=false) {
  for(let y=13;y<h-10;y++) for(let x=8;x<w-8;x++) {
    const i=y*w+x
    if(ink[i]>=220 || gray[i]<(relaxed ? 70 : 85)) continue
    let above=0, across=0
    for(let dx=-4;dx<=4;dx++) {
      if(ink[i+dx]<180) across++
      if(gray[i-5*w+dx]<(relaxed ? 110 : 95)) above++
    }
    if(above<(relaxed ? 2 : 3) || across>(relaxed ? 7 : 5)) continue
    // Exclude tall glyphs and strokes that continue beyond a small mark.
    let isolated=true
    for(let dx=-8;dx<=8 && isolated;dx++) {
      if(ink[i-13*w+dx]<200 || ink[i+10*w+dx]<200) isolated=false
    }
    if(isolated) ink[i]=255
  }
}

// An invalid BRL grouping can signal fused punctuation at high magnification.
// Choose another sampling scale, never substitute digits or separators in text.
export function alternate({data,width:w,height:h}:ImageData,first="",retry?:"contrast"|"scale"|"clause"|"shadow"|"standard") {
  if (w<1 || h<1 || w>3400 || h>3400 || w*h>5_000_000) throw Error("size")
  const gray = new Uint8ClampedArray(w*h)
  const ink = new Uint8ClampedArray(w*h)
  const limit = 40000
  const xs = new Int32Array(limit), ys = new Int32Array(limit)
  let dark = 0, light = 0, deep = 0
  let count = 0, color = 0, edges = 0, sharp = 0
  for (let i=0; i<gray.length; i++) {
    const r=data[4*i], g=data[4*i+1], b=data[4*i+2]
    const max=Math.max(r,g,b)
    // Only the second reading suppresses saturated ink. Never infer covered letters.
    if (max-Math.min(r,g,b)>32) { gray[i]=255; color++ }
    else gray[i]=max
    if (gray[i]>=45 && gray[i]<100) deep++
    if (gray[i]>=80 && gray[i]<145) dark++
    if (gray[i]>235) light++
    if (i%w) {
      const delta=Math.abs(gray[i]-gray[i-1])
      if (delta>18) edges++
      if (delta>130) sharp++
    }
  }
  // Preserve the first pass contrast on crisp pages. A softer gain retains
  // interior gaps in blurred glyphs. Dark backgrounds need stronger gain.
  const shadow = unevenLight(dark,light,gray.length)
  // Dark paper can fall below the original mid-tone window. Use the
  // stronger profile only on short scans with an incomplete field pair.
  const hasDate=/\b[0-3]\d\/[01]\d\/\d{4}\b/u.test(first)
  const hasAmount=/\bR\$[ \t]*\d[\d.]*,\d{2}\b/u.test(first)
  // Avoid amplifying noise into digits when the entire amount is absent.
  const numericTrace=/\d[.,]\d{1,3}\b/u.test(first)
  const deepScan=numericTrace && Math.min(w,h)>=1600 && first.length<=1600 &&
    deep>gray.length*.40 && light>gray.length*.05
  const weakCurrency=/\bR[S5][ \t]*\d/iu.test(first)
  const boost=deepScan && !retry && !(hasDate && (hasAmount || weakCurrency))
  const compactDate=/\b[0-3]\d[01]\d{5}\b/u.test(first)
  // Downsampling with stronger local contrast can separate fused date
  // slashes. Never insert punctuation into the transcription itself.
  const compactRetry=retry==="scale" && deep>gray.length*.40 && light>gray.length*.05 &&
    (compactDate || (!shadow && /^[ \t]*R[S5][ \t]*\d{1,3}(?:\.\d{3})+,\d{2}[ \t]*$/imu.test(first)))
  const deepRetry=deepScan && hasDate && retry==="scale"
  // Very dark, low-detail scans can fuse digits even when the first
  // transcription looks complete. Resample before trusting its format.
  const faded=deepScan && !retry && hasDate && hasAmount && !shadow && sharp<edges*.01
  const weakMark=retry==="scale" && shadow && deep>gray.length*.4 &&
    /\bR[S5][ \t]*\d+[ \t]+\d{4,}\b/iu.test(first)
  // A detached rule or stamp can turn into a fragment of capitals or
  // punctuation. Avoid changing the scale of otherwise clean forms.
  const debris=first.length<=1600 && first.split(/\r?\n/u).some(line=>
    /^(?:\p{Lu}{2,6}|.*[^\p{L}\p{N}\s]{3,}.*)$/u.test(line.trim()))
  const finePrint=debris && !retry && light>gray.length*.90 && Math.min(w,h)>=1600 && first.length<=1600 && sharp<edges*.10 &&
    /\bn[aã]o\b/iu.test(first) && /R\$[ \t]*\d{1,3}(?:,\d{3}){1,3},\d{2}\b/u.test(first)
  const profile=retry==="clause" || finePrint ? {gain:10,ratio:1}
    : retry==="shadow" ? {gain:12,ratio:.8}
    : compactRetry ? (shadow && weakCurrency ? {gain:15,ratio:.6} : {gain:12,ratio:.5})
    : weakMark ? (hasDate ? {gain:10,ratio:1} : {gain:12,ratio:.5}) : null
  const fixedGain=profile?.gain ?? (deepRetry ? 12 : boost ? (hasDate ? 10 : 12) : retry==="contrast" ? 8 : 0)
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
      // In shadow, normalize contrast relative to local illumination.
      // At mean 180 use gain 4. Cap it at 5 to avoid amplifying noise.
      const gain=fixedGain || (shadow ? 720/Math.max(144,mean) : (crisp || color>20 || mean<155 ? 5 : 3.35))
      ink[i]=255+gain*(gray[i]-mean)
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
  const resample = Math.min(w,h)>=1600 &&
    /R[ \t]*\$[ \t]*\d{1,3}(?:,\d{3}){1,3},\d{2}(?!\d)/iu.test(first)
  // Preserve the conventional retry for sharp glyphs and for marks
  // that remain ambiguous after a softer edge test on a blurred page.
  const blurredGroup=resample && (!retry || retry==="clause" || retry==="standard") && sharp<edges*.20
  if(resample) clearTrails(ink,gray,w,h,blurredGroup)
  // Retain more detail when the first pass may have fused the date slashes.
  // With little readable context, shrinking can erase an entire line.
  const datedAmount=hasDate &&
    /\bR[$S5][ \t]*\d/iu.test(first)
  const shadowScale=shadow && Math.min(w,h)>=1600 && (compactDate || datedAmount)
    ? (compactDate ? .75 : .48) : 1
  const ratio=profile?.ratio ?? (deepRetry ? .6 : boost ? (hasDate ? 1 : .7) : (retry || blurredGroup) ? .7 : resample ? .6 : shadowScale)
  const width=Math.floor(w*ratio)
  const height=Math.floor(h*ratio)
  const image=new ImageData(width,height)
  for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
    const u=(ratio!==1 ? (x+.5)*w/width-.5-w/2 : x-w/2)*scale
    const v=(ratio!==1 ? (y+.5)*h/height-.5-h/2 : y-h/2)*scale
    const value=angle===0 && ratio===1 ? ink[y*w+x] : sampleInk(ink,w,h,c*u-s*v+w/2,s*u+c*v+h/2)
    const i=4*(y*width+x)
    image.data[i]=image.data[i+1]=image.data[i+2]=value
    image.data[i+3]=255
  }
  return {image,angle,color:color>20,faded,finePrint}
}
