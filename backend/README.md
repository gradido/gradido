# backend

## Project setup

## Seed DB

```bash
turbo seed
```

Deletes all data in database. Then seeds data in database. This is size XS: the users below,
100 random members and a few creations and links. The e2e tests run on it.

### Size S

```bash
turbo seed:s
```

XS, and on top of it 100 000 members over ten years with creations, transfers, transaction
links, contribution messages, creation groups, events and a year of chat: about 8 million rows,
1 million bookings, 2 GB, in roughly a quarter of an hour. The ratios come from production
(`database/src/seeds/scaled/profile.ts`, which names the assumed ones); the same run gives the
same shape (seeded random).

- `SEED_MEMBERS=20000 turbo seed:s` makes a smaller S; everything else scales with it.
- `SEED_DLT=true turbo seed:s` writes `dlt_transactions` as well, unverified and without a Hiero
  transaction id.
- On top come members of one other community, which does not exist and answers nobody.
- Only the admins, the moderators, every 50th member and those a guarantor vouches for can sign
  in, with `Aa12345_`: a password derivation takes about 200 ms. Their addresses:
  `SELECT c.email FROM users u JOIN user_contacts c ON c.id = u.email_id WHERE u.password <> 0`.

## Load test

`loadtest/` holds load tests on a database seeded with size S. turbo starts the backend for the test
and stops it afterwards, so its port has to be free. Port and database come from the `.env`; the
accounts are the members of that database who can sign in. Options go behind `--`:
`turbo loadtest:login -- --concurrency 1,4`.

### Login rate

```bash
turbo loadtest:login
```

One round per concurrency level (`--concurrency 1,4,8,16,32`, `--seconds 20` each): logins a
second, logins the hashing queue refused ("Server is full"), other failures, and the latency.
Every login is one argon2id derivation, so the hashing threads set the limit, not the database.

### Transfers (TRANSACTIONS_LOCK)

```bash
turbo loadtest:send
```

Books real transfers: on a seeded test database only. The senders (64 members with more
than 100 transfers' worth) sign in once and pay each other 1 GDD in a ring (`--amount`). Every booking takes the
one mutex `TRANSACTIONS_LOCK`, so transfers a second stop growing with the concurrency; what
grows is the wait.

## Seeded Users

| email                  | password   | admin   | email checked | deleted |
|------------------------|------------|---------|---------------|---------|
| peter@lustig.de        | `Aa12345_` | `true`  | `true`        | `false` |
| bibi@bloxberg.de       | `Aa12345_` | `false` | `true`        | `false` |
| raeuber@hotzenplotz.de | `Aa12345_` | `false` | `true`        | `false` |
| bob@baumeister.de      | `Aa12345_` | `false` | `true`        | `false` |
| garrick@ollivander.com |            | `false` | `false`       | `false` |
| stephen@hawking.uk     | `Aa12345_` | `false` | `true`        | `true`  |

