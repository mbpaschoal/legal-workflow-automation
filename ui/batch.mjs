// The calling process supplies one bounded PDF on stdin. No paths or URLs.
import { readFileSync } from "node:fs"
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs"
import { extract } from "./evidence.ts"
import { pageText } from "./pageText.ts"

try {
  const bytes = readFileSync(0)
  if (bytes.length > 10 * 1024 * 1024 || !bytes.subarray(0,1024).includes("%PDF-")) throw Error("format")
  const task = getDocument({data:new Uint8Array(bytes), verbosity:0, useSystemFonts:false})
  try {
    const pdf = await task.promise
    const result = extract(await pageText(pdf))
    process.stdout.write(JSON.stringify({...result, pages:pdf.numPages}))
  } finally {
    await task.destroy()
  }
} catch (error) {
  const reason = error.name === "PasswordException" ? "password" : error.message === "pages" ? "pages" : "invalid"
  process.stdout.write(JSON.stringify({error:reason}))
  process.exitCode = 1
}
