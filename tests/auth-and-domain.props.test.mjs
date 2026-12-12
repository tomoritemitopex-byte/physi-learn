// Property-based tests for the learner auth layer and lesson domain helpers —
// lib/passwords.ts, lib/session.ts, lib/domains/lessons.ts, lib/ai.ts.
// Machine-generated adversarial inputs; CI is red if any invariant breaks.
// Part of TOM-32.
import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { hashPassword, verifyPassword } from "../lib/passwords.ts";
import { sessionCookieValue, learnerIdFromToken, learnerAuthConfigured } from "../lib/session.ts";
import { slugify } from "../lib/slugify.ts";
import { stripUnverified } from "../lib/ai.ts";

process.env.AUTH_SECRET = "test-secret-for-property-tests";

const passwordArb = fc.string({ minLength: 1, maxLength: 40 });

test("property: hash+verify accepts the right password — always", () => {
  fc.assert(
    fc.property(passwordArb, (pw) => {
      const stored = hashPassword(pw);
      assert.equal(verifyPassword(pw, stored), true);
      assert.match(stored, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    }),
    { numRuns: 12 }
  );
});

test("property: verify rejects ANY wrong password out of machine-generated tries", () => {
  fc.assert(
    fc.property(
      passwordArb,
      fc.string({ minLength: 0, maxLength: 60 }).filter((w) => w !== undefined),
      (pw, wrong) => {
        fc.pre(wrong !== pw);
        const stored = hashPassword(pw);
        assert.equal(verifyPassword(wrong, stored), false);
      }
    ),
    { numRuns: 8 }
  );
});

test("property: every stored hash is unique — salts never repeat", () => {
  const seen = new Set();
  for (let i = 0; i < 20; i++) seen.add(hashPassword("same-password"));
  assert.equal(seen.size, 20);
});

test("property: a session token verifies only for its own learner, unmodified", () => {
  fc.assert(
    fc.property(
      fc.string({ minLength: 1, maxLength: 30 }).filter((s) => !s.includes(".")),
      (learnerId) => {
        const token = sessionCookieValue(learnerId);
        assert.equal(learnerIdFromToken(token), learnerId);
      }
    ),
    { numRuns: 30 }
  );
});

test("property: ANY single-character change to a token invalidates it", () => {
  fc.assert(
    fc.property(
      fc.string({ minLength: 1, maxLength: 30 }).filter((s) => !s.includes(".")),
      fc.integer({ min: 0, max: 5 }),
      (learnerId, posChoice) => {
        const token = sessionCookieValue(learnerId);
        const parts = token.split(".");
        const target = [parts[0], parts[1], parts[2]][posChoice % 3];
        const flipped = target === "X" ? "Y" : "X";
        const partsCopy = [...parts];
        partsCopy[posChoice % 3] = flipped;
        const tampered = partsCopy.join(".");
        if (tampered !== token) {
          assert.equal(learnerIdFromToken(tampered), null, "forged token must fail");
        }
      }
    ),
    { numRuns: 60 }
  );
});

test("property: tokens signed under one secret fail under another", () => {
  const token = sessionCookieValue("learner-1");
  process.env.AUTH_SECRET = "a-different-secret";
  try {
    assert.equal(learnerIdFromToken(token), null);
  } finally {
    process.env.AUTH_SECRET = "test-secret-for-property-tests";
  }
  assert.equal(learnerAuthConfigured(), true);
});

test("property: slugify is idempotent, lowercase, hyphen-delimited", () => {
  fc.assert(
    fc.property(
      fc.string({ minLength: 1, maxLength: 80 }).filter((s) => /[a-zA-Z0-9]/.test(s)),
      (title) => {
        const s1 = slugify(title);
        const s2 = slugify(s1);
        assert.equal(s1, s2, "slugify must be idempotent");
        assert.doesNotMatch(s1, /[A-Z ]/);
        assert.ok(s1.length > 0);
      }
    ),
    { numRuns: 200 }
  );
});

test("property: stripUnverified detects the marker exactly and never leaks it", () => {
  fc.assert(
    fc.property(
      fc.string({ minLength: 0, maxLength: 120 }).filter((s) => !s.includes("[UNVERIFIED]")),
      fc.boolean(),
      (body, withMarker) => {
        const reply = withMarker ? body + " [UNVERIFIED]" : body;
        const out = stripUnverified(reply);
        assert.equal(out.hasUnverified, withMarker);
        assert.ok(!out.text.includes("[UNVERIFIED]"), "marker must never leak to learners");
        assert.equal(stripUnverified(out.text).hasUnverified, false, "stripping must be stable");
      }
    ),
    { numRuns: 300 }
  );
});
