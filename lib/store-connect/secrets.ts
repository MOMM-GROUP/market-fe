import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"

function encryptionKey(): Buffer {
  const key = Buffer.from(process.env.STORE_CONNECT_ENCRYPTION_KEY ?? "", "base64")
  if (key.length !== 32) throw new Error("STORE_CONNECT_ENCRYPTION_KEY must be 32 bytes in base64")
  return key
}

/** The connection id is bound in, so a sealed value copied to another row will not open. */
export function seal(value: string, connectionId: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv)
  cipher.setAAD(Buffer.from(connectionId))
  const sealed = Buffer.concat([cipher.update(value, "utf8"), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), sealed]).toString("base64")
}

export function open(value: string, connectionId: string): string {
  const data = Buffer.from(value, "base64")
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), data.subarray(0, 12), { authTagLength: 16 })
  decipher.setAAD(Buffer.from(connectionId))
  decipher.setAuthTag(data.subarray(12, 28))
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString("utf8")
}

export const newState = () => randomBytes(32).toString("base64url")
export const hashState = (state: string) => createHash("sha256").update(state).digest("hex")
