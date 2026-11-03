-- Adiciona o novo campo com 120 segundos por questão
ALTER TABLE "Simulation"
ADD COLUMN "timePerQuestionsSecond" INTEGER NOT NULL DEFAULT 120;

-- Remove o campo antigo
ALTER TABLE "Simulation"
DROP COLUMN "durationMinutes";

-- Remove o valor padrão para futuros cadastros
ALTER TABLE "Simulation"
ALTER COLUMN "timePerQuestionsSecond" DROP DEFAULT;