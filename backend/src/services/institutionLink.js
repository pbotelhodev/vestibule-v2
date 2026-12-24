const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

async function linkStudentInstitution(db, studentId, rawCode) {
  const code = typeof rawCode === "string" ? rawCode.trim().toUpperCase() : "";
  if (!/^[A-Z0-9_-]{4,64}$/.test(code)) throw fail("Informe um código de instituição válido.");

  return db.$transaction(async tx => {
    // Only codes assigned to an active institutional account are valid.
    const matches = await tx.student.findMany({
      where: { role: "INSTITUTION", status: "ACTIVE", institutionCode: { equals: code, mode: "insensitive" } },
      select: { institutionCode: true },
      take: 2,
    });
    if (matches.length !== 1) throw fail("Código não encontrado ou indisponível. Confira com sua instituição.", 404);
    const canonical = matches[0].institutionCode;
    const result = await tx.student.updateMany({
      where: { id: studentId, role: "STUDENT", status: "ACTIVE", OR: [{ institutionCode: null }, { institutionCode: canonical }] },
      data: { institutionCode: canonical, studentType: "INSTITUTIONAL" },
    });
    if (!result.count) throw fail("Não foi possível vincular a instituição. Se já possui vínculo, entre em contato com a escola.", 409);
  });
}

module.exports = { linkStudentInstitution };
