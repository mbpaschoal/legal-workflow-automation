// Only the low-level API used by the local OCR worker.
export function createOCREngine(options: {wasmBinary:ArrayBuffer}): Promise<{
  loadModel(data:ArrayBuffer):void
  loadImage(data:ImageData):void
  getText():string
  destroy():void
}>
