const {requestInstitution}=require("./InstitutionMembershipService");
// This legacy entry point now requests approval; it never sets an institution link.
module.exports={linkStudentInstitution:requestInstitution};
