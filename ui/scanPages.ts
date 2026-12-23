// Page numbering can be the only selectable text on an image. Keep this
// review hint separate from the persisted reader's empty-page list.
export function onlyPagination(text:string) {
  const label=text.trim()
  return label.length>0 && label.length<=64 &&
    /^(?:(?:pág(?:ina)?\.?|pag(?:ina)?\.?|fls?\.?|page)\s*[:.-]?\s*\d{1,4}(?:\s*(?:de|of|\/)\s*\d{1,4})?|\d{1,4}\s*(?:de|of|\/)\s*\d{1,4})$/iu.test(label)
}

// A scanner footer alone is not the content of the page. Do not discard
// the native layer or match a watermark embedded in substantive text.
export function onlyScannerMark(text:string) {
  return text.length<=96 && /^scanned\s+by\s+camscanner$/iu.test(text.trim())
}
