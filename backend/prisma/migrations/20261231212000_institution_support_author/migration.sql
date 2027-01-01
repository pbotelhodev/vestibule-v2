-- Additive: existing messages keep their author classification.
ALTER TYPE "SupportMessageAuthor" ADD VALUE IF NOT EXISTS 'INSTITUTION';
