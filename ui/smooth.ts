// Input is an enhanced grayscale copy in the worker. Read a fixed snapshot
// so the result is independent of traversal order. Preserve edges and alpha.
export function smoothCopy({width,height,data}:ImageData) {
  if(width*height>5_000_000 || width*height*4!==data.length) throw Error("dimensions")
  const src=data.slice()
  const stride=width*4
  for(let y=1;y<height-1;y++) for(let x=1;x<width-1;x++){
    const i=y*stride+4*x
    let sum=0
    for(let row=i-stride;row<=i+stride;row+=stride)
      sum+=src[row-4]+src[row]+src[row+4]
    data[i]=data[i+1]=data[i+2]=sum/9
  }
}
