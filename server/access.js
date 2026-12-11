export function recordAccess(actor, student) {
  if (!actor || actor.deactivated_at || !student) return "none";
  if (actor.role === "student" && actor.user_id === student.user_id)
    return "edit";
  if (actor.role === "sv_academic" && actor.user_id === student.academic_sv_id)
    return "read";
  if (
    actor.role === "sv_internship" &&
    actor.user_id === student.internship_sv_id
  )
    return "read";
  return "none";
}
