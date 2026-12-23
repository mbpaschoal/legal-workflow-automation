// Page numbering can be the only selectable text on an image. Keep this
// review hint separate from the persisted reader's empty-page list.
export function onlyPagination(text:string) {
  const label=text.trim()
  return label.length>0 && label.length<=64 &&
    /^(?:(?:pág(?:ina)?\.?|pag(?:ina)?\.?|fls?\.?|page)\s*[:.-]?\s*\d{1,4}(?:\s*(?:de|of|\/)\s*\d{1,4})?|\d{1,4}\s*(?:de|of|\/)\s*\d{1,4})$/iu.test(label)
}
