export type Context = {
  type:string; role:string; origin:string; event:string; folder:number
}
export function workflow({type,role,origin}:Context) {
  if (origin==="court" && (type==="decision" || type==="judgment")) return "ruling"
  if (origin!=="other") return "check"
  if (type==="initial" && role==="defendant") return "answer"
  if (type==="defense" && role==="plaintiff") return "reply"
  if (type==="appeal" && role==="appellee") return "response"
  return "check"
}
