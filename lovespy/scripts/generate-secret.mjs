// Usage: npm run generate-secret  → a random value for JWT_SECRET
import crypto from "crypto";
console.log("JWT_SECRET=" + crypto.randomBytes(48).toString("hex"));
