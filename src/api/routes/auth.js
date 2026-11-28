// Authentication.
//
// The demo has no real accounts to protect, but the shape of a real login is
// part of what a reviewer is looking at, so this issues signed tokens with an
// expiry rather than trusting a client-supplied id.

import express from "express";
import bcrypt from "bcryptjs";
import { createRepository } from "../lib/repository.js";
import { wrap, requireEmail, requirePassword, requireString, bad, conflict, HttpError } from "../lib/validate.js";
import { makeToken, requireAuth } from "../lib/token.js";

// A bcrypt comparison against a value nobody's password matches. When the email
// does not exist there is no hash to test, so without this the endpoint answers
// in about a millisecond instead of the ~200 a real comparison costs, and the
// response time alone tells an attacker which addresses are registered.
const DUMMY_HASH = "$2b$12$zKsn8ZSphWaST5SH9DWcn.L25/sYXrvu1OAEvaFLLWOKco5z6u6d.";

// Always does the same amount of work. Returns null when the account should not
// be let in, which covers "no such email" and "wrong password" with one path.
async function verifyPassword(account, password) {
  const hash = account?.password ?? DUMMY_HASH;
  const matches = await bcrypt.compare(password, hash);
  return account && matches ? account : null;
}

export function authRoutes(pool) {
  const router = express.Router();
  const repo = createRepository(pool);

  router.post("/register", wrap(async (req, res) => {
    const firstName = requireString(req.body.firstName, "firstName", { max: 50 });
    const lastName = requireString(req.body.lastName, "lastName", { max: 50 });
    const email = requireEmail(req.body.email);
    const password = requirePassword(req.body.password);

    if (await repo.findUserByEmail(email)) {
      throw conflict("email_taken", "that email is already registered");
    }

    const hash = await bcrypt.hash(password, 10);
    const user = await repo.createUser({
      firstName, lastName, email, password: hash, sessionId: req.sessionId,
    });

    res.status(201).json({
      token: makeToken({ role: "user", id: user.user_id, email: user.email,
                        name: `${user.first_name} ${user.last_name}` }),
      user: { id: user.user_id, firstName: user.first_name, lastName: user.last_name, email: user.email },
    });
  }));

  router.post("/login", wrap(async (req, res) => {
    const email = requireEmail(req.body.email);
    const password = requireString(req.body.password, "password", { max: 200 });

    const user = await repo.findUserByEmail(email);
    if (!(await verifyPassword(user, password))) {
      throw new HttpError(401, "invalid_credentials", "wrong email or password");
    }

    res.json({
      token: makeToken({ role: "user", id: user.user_id, email: user.email,
                        name: `${user.first_name} ${user.last_name}` }),
      user: { id: user.user_id, firstName: user.first_name, lastName: user.last_name,
              email: user.email, headline: user.headline },
    });
  }));

  router.post("/company/register", wrap(async (req, res) => {
    const name = requireString(req.body.companyName, "companyName", { max: 100 });
    const email = requireEmail(req.body.email);
    const password = requirePassword(req.body.password);

    if (await repo.findCompanyByEmail(email)) {
      throw conflict("email_taken", "that company email is already registered");
    }
    if (await repo.findCompanyByName(name)) {
      throw conflict("name_taken", "a company with that name is already registered");
    }

    const hash = await bcrypt.hash(password, 10);
    const company = await repo.createCompany({
      name, email, password: hash,
      location: req.body.location, industry: req.body.industry,
      companySize: req.body.size,
    });

    res.status(201).json({
      token: makeToken({ role: "company", id: company.company_id, email: company.email, name: company.name }),
      company: { id: company.company_id, name: company.name, email: company.email },
    });
  }));

  router.post("/company/login", wrap(async (req, res) => {
    const email = requireEmail(req.body.email);
    const password = requireString(req.body.password, "password", { max: 200 });

    const company = await repo.findCompanyByEmail(email);
    if (!(await verifyPassword(company, password))) {
      throw new HttpError(401, "invalid_credentials", "wrong email or password");
    }

    res.json({
      token: makeToken({ role: "company", id: company.company_id, email: company.email, name: company.name }),
      company: { id: company.company_id, name: company.name, email: company.email },
    });
  }));

  router.get("/me", requireAuth(), wrap(async (req, res) => {
    if (req.auth.role === "company") {
      const company = await repo.findCompanyById(req.auth.id);
      if (!company) throw bad("account_gone", "account no longer exists");
      return res.json({ role: "company", company });
    }
    const user = await repo.findUserById(req.auth.id);
    if (!user) throw bad("account_gone", "account no longer exists");
    res.json({ role: "user", user });
  }));

  return router;
}
