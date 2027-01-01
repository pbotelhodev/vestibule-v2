// Edition, not the calendar year: keep the newest released official ENEM in Premium
// until the next edition is published and its access policy is reviewed.
const NEWEST_ENEM_EDITION = 2026;
function officialEnemRequiredPlan(year){
 if(!Number.isInteger(year)||year<2000||year>NEWEST_ENEM_EDITION)throw new Error("Edição ENEM ainda não homologada para a política de acesso.");
 return year===NEWEST_ENEM_EDITION?"PREMIUM":"PRO";
}
module.exports={NEWEST_ENEM_EDITION,officialEnemRequiredPlan};
