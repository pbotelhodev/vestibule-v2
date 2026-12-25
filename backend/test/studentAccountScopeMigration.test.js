const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {randomBytes}=require("node:crypto");
const {Client}=require("pg");
// Explicit opt-in: use only a test PostgreSQL connection. Isolated schema and all DDL/DML roll back.
const url=process.env.VESTIBULE_SCOPE_TEST_DATABASE_URL;
test("legacy scope migration preserves original individual identity, school evidence and billing in an isolated rollback",{skip:!url},async()=>{
 const db=new Client({connectionString:url});
 await db.connect();
 const schema="vest_scope_test_"+randomBytes(8).toString("hex");
 try{
  await db.query("BEGIN");
  await db.query('CREATE SCHEMA "'+schema+'"; SET LOCAL search_path TO "'+schema+'"');
  await db.query(`
CREATE TABLE "Student" (id text primary key,name text not null,nickname text,email text not null,
 "passwordHash" text,role text not null,status text not null,"statusReason" text,"deletedAt" timestamp,
 "statusBeforeDeletion" text,"googleId" text,"studentType" text not null,"institutionCode" text,"authProvider" text not null,
 phone text,"emailVerifiedAt" timestamp,"planActive" text not null default 'FREE',"planStartedAt" timestamp,
 "planExpiresAt" timestamp,"planPaidCents" int,"createdAt" timestamp not null default now(),"updatedAt" timestamp not null default now());
CREATE UNIQUE INDEX "Student_email_key" ON "Student"(email);
CREATE TABLE "StaffAccess"("studentId" text);
CREATE TABLE "Attempt"(id text primary key,"studentId" text,"institutionId" text);
CREATE TABLE "AttemptAnswer"(id text primary key,"attemptId" text references "Attempt"(id));
CREATE TABLE "BillingInvoice"(id text primary key,"accountId" text references "Student"(id));
CREATE TABLE "CouponRedemption"(id text primary key,"buyerId" text references "Student"(id));
CREATE TABLE "InstitutionMembershipRequest"(id text primary key,"studentId" text references "Student"(id),"institutionId" text references "Student"(id),status text,"createdAt" timestamp default now());
CREATE TABLE "AttemptRemovalRequest"(id text primary key,"attemptId" text,"studentId" text);
CREATE TABLE "InstitutionPasswordReset"(id text primary key,"studentId" text references "Student"(id),"institutionId" text,"expiresAt" timestamp);
CREATE TABLE "EmailChangeRequest"(id text primary key,"studentId" text references "Student"(id),"expiresAt" timestamp,"completedAt" timestamp);
CREATE TABLE "StudentSession"(id text primary key,"studentId" text references "Student"(id));
CREATE TABLE "StaffAudit"(id text primary key,"actorStudentId" text,action text,"targetType" text,"targetId" text,details jsonb,"createdAt" timestamp);
INSERT INTO "Student"(id,name,email,"passwordHash",role,status,"studentType","institutionCode","authProvider","planActive") VALUES
 ('school-a','A','a@invalid.test',NULL,'INSTITUTION','ACTIVE','INSTITUTIONAL','alpha','LOCAL','FREE'),
 ('school-b','B','b@invalid.test',NULL,'INSTITUTION','ACTIVE','INSTITUTIONAL','beta','LOCAL','FREE'),
 ('paid','P','paid@invalid.test','hash','STUDENT','ACTIVE','INSTITUTIONAL','alpha','LOCAL','PREMIUM'),
 ('mixed','M','mixed@invalid.test','hash','STUDENT','ACTIVE','INSTITUTIONAL','beta','LOCAL','FREE'),
 ('school-only','S','school@invalid.test','hash','STUDENT','ACTIVE','INSTITUTIONAL','alpha','LOCAL','FREE'),
 ('pending','W','waiting@invalid.test','hash','STUDENT','ACTIVE','INDIVIDUAL',NULL,'LOCAL','FREE');
INSERT INTO "BillingInvoice" VALUES ('invoice','paid');
INSERT INTO "CouponRedemption" VALUES ('coupon','paid');
INSERT INTO "Attempt" VALUES ('personal-attempt','mixed',NULL),('school-attempt','mixed','school-b');
INSERT INTO "AttemptAnswer" VALUES ('answer','school-attempt');
INSERT INTO "AttemptRemovalRequest" VALUES ('removal','school-attempt','mixed');
INSERT INTO "StudentSession" VALUES ('session','paid'),('session2','mixed'),('session3','school-only');
INSERT INTO "InstitutionPasswordReset" VALUES ('reset','mixed','school-b',NOW()+INTERVAL '1 day');
INSERT INTO "EmailChangeRequest" VALUES ('email-change','paid',NOW()+INTERVAL '1 day',NULL);
INSERT INTO "InstitutionMembershipRequest"(id,"studentId","institutionId",status) VALUES
 ('paid-link','paid','school-a','APPROVED'),('mixed-link','mixed','school-b','APPROVED'),('school-only-link','school-only','school-a','APPROVED'),
 ('pending-a','pending','school-a','PENDING'),('pending-b','pending','school-b','PENDING');
`);
  const file=path.join(__dirname,"../prisma/migrations/20261225190000_student_account_scopes/migration.sql");
  const sql=fs.readFileSync(file,"utf8").replace(/^BEGIN;\s*/,"").replace(/COMMIT;\s*$/,"");
  await db.query(sql);
  const {rows}=await db.query('SELECT id,email,"accountScope","planActive" FROM "Student" ORDER BY email,"accountScope"');
  const accounts=email=>rows.filter(row=>row.email===email+"@invalid.test");
  const [paid,paidSchool]=accounts("paid"),[mixed,mixedSchool]=accounts("mixed");
  assert.deepEqual([paid.id,paid.accountScope,paid.planActive],["paid","PERSONAL","PREMIUM"]);
  assert.equal(paidSchool.accountScope,"SCHOOL:school-a");assert.equal(paidSchool.planActive,"FREE");
  assert.equal(mixed.id,"mixed");assert.equal(mixedSchool.accountScope,"SCHOOL:school-b");
  assert.equal(accounts("school").length,1);assert.equal(accounts("school")[0].id,"school-only");
  assert.deepEqual(accounts("waiting").map(r=>r.accountScope),["PERSONAL","SCHOOL:school-a","SCHOOL:school-b"]);
  assert.equal((await db.query('SELECT "accountId" FROM "BillingInvoice"')).rows[0].accountId,"paid");
  assert.equal((await db.query('SELECT "buyerId" FROM "CouponRedemption"')).rows[0].buyerId,"paid");
  assert.deepEqual((await db.query('SELECT id,"studentId" FROM "Attempt" ORDER BY id')).rows,[{id:"personal-attempt",studentId:"mixed"},{id:"school-attempt",studentId:mixedSchool.id}]);
  assert.equal((await db.query('SELECT "attemptId" FROM "AttemptAnswer"')).rows[0].attemptId,"school-attempt");
  assert.equal((await db.query('SELECT "studentId" FROM "AttemptRemovalRequest"')).rows[0].studentId,mixedSchool.id);
  assert.equal((await db.query('SELECT "studentId" FROM "InstitutionMembershipRequest" WHERE id=\'mixed-link\'')).rows[0].studentId,mixedSchool.id);
  assert.equal((await db.query('SELECT "studentId" FROM "InstitutionPasswordReset" WHERE "expiresAt"<=NOW()')).rows[0].studentId,mixedSchool.id);
  assert.equal((await db.query('SELECT COUNT(*)::int AS n FROM "EmailChangeRequest" WHERE "expiresAt"<=NOW()')).rows[0].n,1);
  assert.deepEqual((await db.query('SELECT id FROM "StudentSession"')).rows,[{id:"session3"}]);
  assert.equal((await db.query('SELECT COUNT(*)::int AS n FROM "StaffAudit"')).rows[0].n,2);
  await db.query("SAVEPOINT duplicate_check");
  await assert.rejects(db.query('INSERT INTO "Student"(id,name,email,role,status,"studentType","authProvider","accountScope") VALUES (\'duplicate\',\'D\',\'PAID@invalid.test\',\'STUDENT\',\'ACTIVE\',\'INDIVIDUAL\',\'LOCAL\',\'PERSONAL\')'),{code:"23505"});
  await db.query("ROLLBACK TO SAVEPOINT duplicate_check");
 }finally{await db.query("ROLLBACK");await db.end();}
});
