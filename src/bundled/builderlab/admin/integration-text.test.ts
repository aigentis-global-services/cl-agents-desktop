import { expect, it } from "vitest";
import { integrationFailureText, odooOrigin } from "./integration-text";

it.each([
  ["https://acme.odoo.com", "https://acme.odoo.com"],
  ["https://acme.odoo.com/", "https://acme.odoo.com"],
  ["https://acme-main-1.dev.odoo.com", "https://acme-main-1.dev.odoo.com"],
  ["  https://ACME.odoo.com  ", "https://acme.odoo.com"],
  ["https://odoo.aigentis.com.mx", "https://odoo.aigentis.com.mx"],
  ["https://odoo.aigentis.com.mx/odoo", "https://odoo.aigentis.com.mx"],
  [
    "https://odoo.aigentis.com.mx/odoo/contacts",
    "https://odoo.aigentis.com.mx",
  ],
  ["https://erp.example.com/web/login", "https://erp.example.com"],
  ["https://erp.example.com:443/", "https://erp.example.com"],
])("takes %s as the Odoo origin %s", (given, origin) => {
  expect(odooOrigin(given)).toBe(origin);
});

it.each([
  "",
  "odoo.aigentis.com.mx",
  "http://odoo.aigentis.com.mx",
  "https://odoo.aigentis.com.mx:8443",
  "https://odoo.aigentis.com.mx/erp",
  "https://odoo.aigentis.com.mx/odoo?debug=1",
  "https://odoo.aigentis.com.mx/web#action=1",
  "https://user:pw@odoo.aigentis.com.mx",
  "https://10.0.0.1",
  "https://[::1]",
  "https://localhost",
  "https://odoo",
  "https://odoo.local",
  "https://metadata.google.internal",
  "https://www.odoo.com",
  "https://a.b.odoo.com",
  "https://odoo.aigentis.com.mx.",
])("refuses %s as an Odoo address", (given) => {
  expect(odooOrigin(given)).toBeUndefined();
});

it.each([
  ["not_odoo", /doesn’t answer like Odoo/i],
  ["odoo_blocked", /firewall.*\/json\/2\//i],
])("explains %s", (code, words) => {
  expect(integrationFailureText(code)).toMatch(words);
});
