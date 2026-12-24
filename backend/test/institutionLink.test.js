const test = require("node:test");
const assert = require("node:assert/strict");
const { linkStudentInstitution } = require("../src/services/institutionLink");

const setup = ({ matches = [{ institutionCode: "SCHOOL-2027" }], count = 1 } = {}) => {
  const queries = [];
  const tx = {
    student: {
      findMany: async args => { queries.push(args); return matches; },
      updateMany: async args => { queries.push(args); return { count }; },
    },
  };
  return { db: { $transaction: work => work(tx) }, queries };
};

test("valid institution code links only the authenticated student without changing plan", async () => {
  const {db,queries} = setup();
  await linkStudentInstitution(db,"owner"," school-2027 ");
  assert.deepEqual(queries[0].where, {
    role:"INSTITUTION", status:"ACTIVE", institutionCode:{equals:"SCHOOL-2027",mode:"insensitive"},
  });
  assert.equal(queries[1].where.id,"owner");
  assert.equal(queries[1].where.role,"STUDENT");
  assert.deepEqual(queries[1].where.OR,[{institutionCode:null},{institutionCode:"SCHOOL-2027"}]);
  assert.deepEqual(queries[1].data,{institutionCode:"SCHOOL-2027",studentType:"INSTITUTIONAL"});
});

test("invalid, inactive, missing or ambiguous codes never update membership", async () => {
  for (const matches of [[],[{institutionCode:"CODE"},{institutionCode:"CODE"}]]) {
    const {db,queries} = setup({matches});
    await assert.rejects(linkStudentInstitution(db,"owner","CODE"),{statusCode:404});
    assert.equal(queries.length,1);
  }
  const {db,queries} = setup();
  await assert.rejects(linkStudentInstitution(db,"owner","!"),{statusCode:400});
  assert.equal(queries.length,0);
});

test("existing membership cannot be replaced", async () => {
  const {db} = setup({count:0});
  await assert.rejects(linkStudentInstitution(db,"owner","CODE"),{statusCode:409});
});
