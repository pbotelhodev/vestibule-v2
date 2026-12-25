UPDATE "InstitutionTeamMember" SET "name" = 'Conta master', "updatedAt" = CURRENT_TIMESTAMP WHERE "isMaster" = true AND "name" <> 'Conta master';
