# shared
Gradido Shared Code, Low-Level Shared Code, without dependencies on other modules

## Bun-Compatibility
Full bun compatible

## Enums
All enums used across more than one module

## Schemas
All schemas for data validation used across more than one module
Tests written for bun

## JWT
`src/jwt` holds two independent implementations:

- `JWT.ts`: asymmetric tokens for the communication between community servers (federation), built on jose.
- `AuthContext` and `JwtSigner` from shared-native, with `verifyTokens.jwt.ts`: HMAC signed tokens
  (HS256 or HS512), created and verified natively with libsodium and arnm.

One `AuthContext` per purpose a token is created for, built once at startup from urls the config has
checked. Its constructor checks what it keeps and throws a `TypeError` otherwise:

```ts
const authContext = new AuthContext({
  issuer: CONFIG.COMMUNITY_URL,
  audience: ensureUrlEndsWithSlash(CONFIG.COMMUNITY_URL),
  durationSeconds: Number(Duration.fromString(CONFIG.JWT_EXPIRES_IN).seconds), // "10m", "2h", "1d"
  signer: new JwtSigner(CONFIG.JWT_SECRET, AuthSigningType.HMAC),
})

const token = authContext.createUserToken(gradidoID)
const verified = verifyUserToken(token, authContext) // Result: subject, or AuthenticationFailed
const renewed = renewUserToken(token, authContext) // the same, and a fresh token in one native call
```

In use: the session token of a logged-in user (`backend/src/auth/JWT.ts`) and the handshake token for the GMS (`backend/src/apis/gms/GmsClient.ts`). Both are signed with the same secret for the same user; their audience (and signing type) keeps them apart, so a new purpose needs an audience of its own.

The payload follows `jwtPayloadSchema`: `iss`, `sub` (uuid v4, or `dlt-connector` for the dlt-connector), `aud` and `exp` are mandatory, `iat` is written into every created token. A token is accepted up to `JWT_LEEWAY_SECONDS` (3 minutes, exported by shared-native) after its `exp`. Issuer and audience are at most 271 bytes: a `COMMUNITY_URL` of 255 (`urlSchema`) and a path appended to it, such as `/hook/gms/`. Verification returns a failed `Result` for every invalid token and logs the reason, an expired token as debug, everything else as warning; it does not throw.
