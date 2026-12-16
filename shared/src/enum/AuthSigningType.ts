/**
 * How a JWT is signed; the values are the `alg` names of the JWT header, which JwtSigner of
 * shared-native matches exactly.
 */
export enum AuthSigningType {
  HMAC = 'HS256',
  HMAC512 = 'HS512',
}
