import { config } from "dotenv";
import fs from "fs";
import path from "path";

config();

const privateKeyPath = process.env.PRIVATE_KEY_PATH || "adminPrivate.key";
const publicKeyPath = process.env.PUBLIC_KEY_PATH || "adminPublic.key";

const resolvedPrivateKey = path.isAbsolute(privateKeyPath)
  ? privateKeyPath
  : path.join(process.cwd(), "config", path.basename(privateKeyPath));

const resolvedPublicKey = path.isAbsolute(publicKeyPath)
  ? publicKeyPath
  : path.join(process.cwd(), "config", path.basename(publicKeyPath));

/** A PEM key from an env var (raw PEM, "\n"-escaped PEM, or base64 of the PEM). */
const keyFromEnv = (raw?: string) => {
  if (!raw) return "";
  const v = raw.trim();
  if (v.includes("-----BEGIN")) return v.replace(/\\n/g, "\n");
  try {
    const decoded = Buffer.from(v, "base64").toString("utf8");
    return decoded.includes("-----BEGIN") ? decoded : "";
  } catch {
    return "";
  }
};

// Prefer env vars (hosting / CI), fall back to the git-ignored files in /config.
const adminPrivateKey =
  keyFromEnv(process.env.JWT_PRIVATE_KEY) ||
  (fs.existsSync(resolvedPrivateKey) ? fs.readFileSync(resolvedPrivateKey, "utf8") : "");

const adminPublicKey =
  keyFromEnv(process.env.JWT_PUBLIC_KEY) ||
  (fs.existsSync(resolvedPublicKey) ? fs.readFileSync(resolvedPublicKey, "utf8") : "");

export const appConfig = {
  host: process.env.HOST || "localhost",
  port: Number(process.env.PORT || 8000),
  environment: process.env.NODE_ENV || "development",
  server: {
    host: process.env.SERVER_HOST || "http://localhost:8000",
  },
  adminkeys: {
    public_key: adminPublicKey,
    private_key: adminPrivateKey,
  },
  storage: {
    driver: (process.env.STORAGE_DRIVER || "local").toLowerCase().trim(),
    uploadDir: process.env.UPLOAD_DIR || "uploads",
  },
  client: {
    webHost: process.env.CLIENT_WEB_HOST || "http://localhost:3000",
  },
  db: {
    url: process.env.DATABASE_URL?.split("?schema=")[0] || "",
    auto_migrate: process.env.AUTO_MIGRATE === "true",
  },
  auth: {
    salt: Number(process.env.SALTROUND || 12),
  },
};

export default appConfig;
