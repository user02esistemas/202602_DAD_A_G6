import dotenv from "dotenv";

dotenv.config();

export const PORT = Number(process.env.PORT ?? 4010);
export const JWT_SECRET = (() => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET must be set in farmacore-api/.env");
  if (secret.length < 32 || secret === "replace-with-a-random-secret-at-least-32-characters") {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET must be a unique random value of at least 32 characters in production.");
    }
    console.warn("JWT_SECRET is weak for production; configure a unique random value of at least 32 characters.");
  }
  return secret;
})();