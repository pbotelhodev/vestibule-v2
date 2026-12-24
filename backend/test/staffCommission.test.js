const {test}=require("node:test");
const assert=require("node:assert/strict");
const service=require("../src/services/StaffCommissionService");
const purchase={paymentRef:"sandbox:verified-payment-1",buyerId:"buyer",sellerId:"seller",promoCode:" vendedor_1 ",plan:"premium",billing:"monthly",paidCents:4265,paymentMethod:"card"};

test("calculates commission from actual paid cents using integer basis points",()=>{
  assert.equal(service.calculateCommissionCents(4265,1000),427);
  assert.equal(service.calculateCommissionCents(4265,1250),533);
  assert.equal(service.calculateCommissionCents(4265,0),0);
  assert.equal(service.calculateCommissionCents(4265,10000),4265);
  for(const [paid,bps] of [[-1,1000],[0,1000],[1,10001],[1,2.5],[1,"200"],[2147483648,1]])assert.throws(()=>service.calculateCommissionCents(paid,bps),{status:400});
});

function mockLedger(){
  const rows=new Map(), invoices=new Map();
  let commissionBps=1000, creates=0, linkedStudentId=null;
  const tx={
    couponRedemption:{
      findUnique:async({where})=>rows.get(where.paymentRef)||null,
      findFirst:async({where})=>[...rows.values()].find(row=>row.buyerId===where.buyerId&&row.billing===where.billing&&(typeof where.paymentMethod==="string"?row.paymentMethod===where.paymentMethod:where.paymentMethod.in.includes(row.paymentMethod)))||null,
      create:async({data})=>{creates++;const row={...data,id:"record",createdAt:new Date()};rows.set(data.paymentRef,row);return row;},
      updateMany:async({where,data})=>{const row=rows.get(where.paymentRef);if(!row||row.status!==where.status)return {count:0};rows.set(row.paymentRef,{...row,...data});return {count:1};}
    },
    billingInvoice:{findUnique:async({where})=>invoices.get(where.paymentRef)||null,create:async({data})=>{invoices.set(data.paymentRef,data);return data},update:async({where,data})=>{const row={...invoices.get(where.paymentRef),...data};invoices.set(where.paymentRef,row);return row}},
    staffAccess:{findUnique:async({where})=>where.studentId==="seller"?{studentId:"seller",commissionBps,linkedStudentId}:null},
    student:{findUnique:async({where})=>where.id==="buyer"?{id:"buyer",role:"STUDENT"}:null}
  };
  return {...tx,$transaction:async(fn,options)=>{assert.equal(options.isolationLevel,"Serializable");return fn(tx);},
    setCommission:v=>{commissionBps=v;},setLinkedStudent:v=>{linkedStudentId=v;},getCreates:()=>creates,rows};
}

test("first confirmed event snapshots rate, later notifications do not duplicate or change it",async()=>{
  const db=mockLedger();
  const first=await service.recordConfirmedRedemption(db,purchase);
  assert.equal(first.commissionCents,427);
  assert.equal(first.commissionBps,1000);
  assert.equal(first.status,"CONFIRMED");
  assert.equal(first.promoCode,"VENDEDOR_1");
  assert.equal(first.plan,"PREMIUM");
  db.setCommission(2000);
  assert.deepEqual(await service.recordConfirmedRedemption(db,purchase),first);
  assert.equal(db.getCreates(),1);
  await assert.rejects(service.recordConfirmedRedemption(db,{...purchase,paidCents:5000}),{status:409});
  await assert.rejects(service.recordConfirmedRedemption(db,{...purchase,sellerId:"someone-else"}),{status:409});
  const later=await service.recordConfirmedRedemption(db,{...purchase,paymentRef:"sandbox:verified-payment-2"});
  assert.equal(later.commissionBps,2000);
  assert.equal(later.commissionCents,853);
});
test("rejects invalid or unverified attribution shape and self-referral before storage",async()=>{
  const db=mockLedger();
  for(const patch of [{paymentRef:""},{buyerId:"seller"},{plan:"free"},{billing:"weekly"},{paidCents:0},{paidCents:5.5},{promoCode:"[]"}])await assert.rejects(service.recordConfirmedRedemption(db,{...purchase,...patch}),{status:400});
  await assert.rejects(service.recordConfirmedRedemption(db,{...purchase,sellerId:"missing"}),{status:404});
  assert.equal(db.getCreates(),0);
});
test("verified full refund is idempotent, and late duplicate payment does not restore it",async()=>{
  const db=mockLedger();
  await service.recordConfirmedRedemption(db,purchase);
  assert.deepEqual(await service.markRefundedRedemption(db,purchase.paymentRef),{refunded:true});
  assert.deepEqual(await service.markRefundedRedemption(db,purchase.paymentRef),{refunded:false});
  assert.equal((await service.recordConfirmedRedemption(db,purchase)).status,"REFUNDED");
  assert.equal(db.getCreates(),1);
});
test("concurrent provider event with duplicate unique reference returns existing record",async()=>{
  const row={...purchase,promoCode:"VENDEDOR_1",plan:"PREMIUM",commissionBps:1234,commissionCents:526,status:"CONFIRMED"};
  const db={couponRedemption:{findUnique:async()=>row},$transaction:async()=>{throw Object.assign(new Error("duplicate"),{code:"P2002"});}};
  assert.deepEqual(await service.recordConfirmedRedemption(db,purchase),row);
  await assert.rejects(service.recordConfirmedRedemption(db,{...purchase,paidCents:1}),{status:409});
});
const entry={id:"one",promoCode:"VENDEDOR_1",plan:"PREMIUM",billing:"monthly",paidCents:4265,commissionBps:1000,commissionCents:427,createdAt:"2026-01-01",paymentRef:"DO-NOT-EXPOSE",
  buyer:{name:"Pessoa Teste",email:"pessoa@example.invalid"},
  seller:{studentId:"seller",username:"vendedor",student:{name:"Vendedor"}}};
const seller={studentId:"seller",active:true,role:"AFFILIATE"};
const admin={studentId:"admin",active:true,role:"ADMIN"};
function mockReport(expectedWhere,rows=[entry]){
  return {staffAccess:{findUnique:async({where})=>{assert.deepEqual(where,{studentId:"seller"});return {...seller,promoCode:"AGORA",commissionBps:500,student:{status:"ACTIVE"}};}},
    couponRedemption:{findMany:async q=>{assert.deepEqual(q.where,expectedWhere);assert.equal(q.select.paymentRef,undefined);assert.equal(q.select.buyer.select.passwordHash,undefined);assert.equal(q.select.seller.select.passwordHash,undefined);return rows;},
    aggregate:async q=>{assert.deepEqual(q.where,expectedWhere);return rows.length?{_count:{_all:3},_sum:{paidCents:10000,commissionCents:1000}}:{_count:{_all:0},_sum:{paidCents:null,commissionCents:null}};}},
    $transaction:async(ops,opts)=>{assert.equal(opts.isolationLevel,"RepeatableRead");return Promise.all(ops);}};
}
test("reports only confirmed own purchases, masked email and exact paginated totals",async()=>{
  const db=mockReport({status:"CONFIRMED",sellerId:"seller"});
  const report=await service.listCommissions(db,seller,{page:"2",pageSize:"10"},true);
  assert.equal(report.items[0].buyer.name,"Pessoa Teste");
  assert.notEqual(report.items[0].buyer.email,entry.buyer.email);
  assert.equal(report.items[0].paymentRef,undefined);
  assert.equal(report.total,3);assert.equal(report.page,2);assert.equal(report.pageSize,10);
  assert.deepEqual(report.totals,{confirmedCount:3,paidCents:10000,commissionCents:1000});
  assert.deepEqual(report.coupon,{code:"AGORA",commissionBps:500,active:true});
});
test("admin report can filter seller, affiliate does not access other seller or admin report",async()=>{
  const report=await service.listCommissions(mockReport({status:"CONFIRMED",sellerId:"seller"}),admin,{sellerId:"seller"},false);
  assert.equal(report.items[0].buyer.email,entry.buyer.email);
  assert.equal(report.coupon,null);
  await assert.rejects(service.listCommissions({},seller,{sellerId:"other"},true),{status:403});
  await assert.rejects(service.listCommissions({},seller,{},false),{status:403});
  await assert.rejects(service.listCommissions({},{...seller,role:"CONTENT"},{},true),{status:403}); await assert.rejects(service.listCommissions({},{...seller,role:"SALES"},{},true),{status:403});
  await assert.rejects(service.listCommissions({},{...admin,active:false},{},false),{status:403});
  await assert.rejects(service.listCommissions({},admin,{pageSize:101},false),{status:400});
});
test("empty confirmed report never invents revenue; affiliate search excludes hidden email",async()=>{
  const search={contains:"foo",mode:"insensitive"};
  const where={status:"CONFIRMED",sellerId:"seller",OR:[{promoCode:search},{buyer:{is:{name:search}}}]};
  const report=await service.listCommissions(mockReport(where,[]),seller,{search:"foo"},true);
  assert.deepEqual(report.totals,{confirmedCount:0,paidCents:0,commissionCents:0});
  assert.deepEqual(report.items,[]);
});
test("commission and payout routes enforce actual role middleware for every role",async()=>{
  const router=require("../src/routes/StaffCommissionRoute");
  assert.equal(router.stack.filter(l=>l.route).length,8);
  for(const layer of router.stack.filter(l=>l.route)){
    const allowed=layer.route.path.startsWith("/commissions/me")?["AFFILIATE"]:["ADMIN"];
    assert.ok(layer.route.methods.get||layer.route.methods.post);
    const gate=layer.route.stack[0].handle;
    for(const role of ["ADMIN","SALES","AFFILIATE","CONTENT",null]){
      for(const active of [true,false]){
        let passed=false,status;
        const res={status(n){status=n;return this;},json(){return this;}};
        await gate({staff:role?{role,active}:null},res,()=>{passed=true;});
        assert.equal(passed,active&&allowed.includes(role));
        if(!passed)assert.equal(status,403);
      }
    }
  }
});

test("commission access honors a secondary affiliate role, revocation and authoritative empty role arrays",async()=>{
  const mixed={...seller,role:"CONTENT",roles:["AFFILIATE","CONTENT"]};
  const db=mockReport({status:"CONFIRMED",sellerId:"seller"});
  db.staffAccess.findUnique=async q=>{assert.equal(q.select.roles,true);assert.equal(q.select.removedAt,true);return {...mixed,promoCode:"A",commissionBps:500,student:{status:"ACTIVE"}};};
  assert.equal((await service.listCommissions(db,mixed,{},true)).total,3);
  await assert.rejects(service.listCommissions({}, {...mixed,removedAt:new Date()}, {}, true),{status:403});
  await assert.rejects(service.listCommissions({}, {...mixed,roles:[]}, {}, true),{status:403});
  db.staffAccess.findUnique=async()=>({...mixed,roles:["CONTENT"],student:{status:"ACTIVE"}});
  await assert.rejects(service.listCommissions(db,mixed,{},true),{status:403});
});

test("automatic Pix only earns acquisition commission once, including transaction replay and reactivation",async()=>{
  const db=mockLedger();
  const first={...purchase,paymentMethod:"pix_automatic"};
  assert.equal((await service.recordConfirmedRedemption(db,first)).commissionCents,427);
  assert.equal((await service.recordConfirmedRedemption(db,first)).commissionCents,427);
  for(const [i,paymentMethod] of ["pix_automatic","card","pix","pix_automatic"].entries()){
    const row=await service.recordConfirmedRedemption(db,{...first,paymentMethod,paymentRef:"new:"+i});
    assert.equal(row.commissionCents,0);
    assert.equal(row.commissionBps,0);
    assert.equal(row.status,"CONFIRMED");
  }
  await assert.rejects(service.recordConfirmedRedemption(db,{...first,paymentRef:"new:other",promoCode:"EXTRA"}),{status:409});
  await service.markRefundedRedemption(db,first.paymentRef);
  assert.equal((await service.recordConfirmedRedemption(db,{...first,paymentRef:"new:refund"})).commissionCents,0);
});
test("monthly card earns recurring commission until automatic Pix; subsequent payment never resets acquisition",async()=>{
  const db=mockLedger();
  assert.equal((await service.recordConfirmedRedemption(db,purchase)).commissionCents,427);
  assert.equal((await service.recordConfirmedRedemption(db,{...purchase,paymentRef:"card2"})).commissionCents,427);
  assert.equal((await service.recordConfirmedRedemption(db,{...purchase,paymentRef:"pix1",paymentMethod:"pix_automatic"})).commissionCents,0);
  assert.equal((await service.recordConfirmedRedemption(db,{...purchase,paymentRef:"card3"})).commissionCents,0);
  for(const paymentMethod of [undefined,"unknown"])await assert.rejects(service.recordConfirmedRedemption(db,{...purchase,paymentRef:"bad",paymentMethod}),{status:400});
});

test("linking buyer to seller preserves old ledger but grants no new self-commission",async()=>{
  const db=mockLedger();
  const historical=await service.recordConfirmedRedemption(db,purchase);
  db.setLinkedStudent("buyer");
  const later=await service.recordConfirmedRedemption(db,{...purchase,paymentRef:"sandbox:linked-verified-2"});
  assert.equal(later.commissionCents,0);
  assert.equal(later.commissionBps,0);
  assert.equal(later.status,"CONFIRMED");
  assert.equal(historical.commissionCents,427);
  assert.deepEqual(await service.recordConfirmedRedemption(db,purchase),historical);
});
