// Called inside the same serializable transaction as the staff access change.
async function reopenAssignedTickets(tx, actor, assigneeId, reason) {
  const where = { assigneeId, status: "IN_PROGRESS" };
  const tickets = await tx.supportTicket.findMany({
    where,
    select: { id: true, subjectId: true },
  });
  if(tx.publicContact){
    const contacts=await tx.publicContact.findMany({where,select:{id:true}});
    if(contacts.length){await tx.publicContact.updateMany({where,data:{status:"OPEN",assigneeId:null,assigneeName:null}});
      for(const contact of contacts)await tx.staffAudit.create({data:{actorStudentId:actor,action:"REOPEN_PUBLIC_CONTACT",targetType:"PUBLIC_CONTACT",targetId:contact.id,details:{reason,previousAssigneeId:assigneeId}}});}
  }
  if (!tickets.length) return 0;
  await tx.supportTicket.updateMany({
    where,
    data: {
      status: "OPEN",
      assigneeId: null,
      assignedAt: null,
      assigneeNameSnapshot: null,
      reopenedAt: new Date(),
      reopenedReason: reason,
      updatedBy: actor,
    },
  });
  for (const ticket of tickets)
    await tx.staffAudit.create({
      data: {
        actorStudentId: actor,
        action: "REOPEN_SUPPORT_TICKET",
        targetType: "SUPPORT_TICKET",
        targetId: ticket.id,
        details: {
          subjectId: ticket.subjectId,
          previousAssigneeId: assigneeId,
          reason,
        },
      },
    });
  return tickets.length;
}
module.exports = { reopenAssignedTickets };
