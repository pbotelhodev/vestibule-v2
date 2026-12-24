import { test } from "node:test";
import assert from "node:assert/strict";
import { digitsOnly, formatCnpj, formatPhone } from "./formatters.js";

test("CNPJ mask handles partial and pasted digits", () => {
  assert.equal(formatCnpj(""), "");
  assert.equal(formatCnpj("123"), "12.3");
  assert.equal(formatCnpj("12a345678000190"), "12.345.678/0001-90");
  assert.equal(formatCnpj("12.345.678/0001-90"), "12.345.678/0001-90");
  assert.equal(formatCnpj("12345678000190111"), "12.345.678/0001-90");
});

test("Brazilian phone mask supports fixed and mobile numbers", () => {
  assert.equal(formatPhone("319"), "(31) 9");
  assert.equal(formatPhone("3133334444"), "(31) 3333-4444");
  assert.equal(formatPhone("31987654321"), "(31) 98765-4321");
  assert.equal(formatPhone("(55) 98765-4321"), "(55) 98765-4321");
  assert.equal(formatPhone(null), "");
});

test("country code supported without conflating DDD 55", () => {
  assert.equal(formatPhone("+"), "+");
  assert.equal(formatPhone("+55"), "+55");
  assert.equal(formatPhone("+553198"), "+55 (31) 98");
  assert.equal(formatPhone("5531987654321"), "+55 (31) 98765-4321");
  assert.equal(formatPhone("+55 31 3333-4444"), "+55 (31) 3333-4444");
  assert.equal(digitsOnly("+55 (31) 98765-4321"), "5531987654321");
  assert.equal(formatPhone("442012345678"), "442012345678");
});
