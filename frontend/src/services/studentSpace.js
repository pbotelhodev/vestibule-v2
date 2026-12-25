const key="vestibule.student-personal-space";
export const personalSpaceEnabled=()=>sessionStorage.getItem(key)==="true";
export const enterPersonalSpace=()=>sessionStorage.setItem(key,"true");
export const clearPersonalSpace=()=>sessionStorage.removeItem(key);
export const hasInstitutionLink=student=>Boolean(student?.institutionCode&&student?.studentType==="INSTITUTIONAL"&&student?.institutionMembership?.status==="APPROVED");
