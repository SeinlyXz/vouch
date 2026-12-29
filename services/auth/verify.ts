import { importJWK, jwtVerify } from "jose";
import { demoToken, verificationKey } from "./demo";

const key = importJWK(verificationKey, "ES256");

export async function authorized(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (token !== demoToken) return false;
  try {
    await jwtVerify(token, await key, {
      algorithms: ["ES256"], issuer: "handover-demo", audience: "handover",
      subject: "front-desk", requiredClaims: ["exp"],
    });
    return true;
  } catch {
    return false;
  }
}
