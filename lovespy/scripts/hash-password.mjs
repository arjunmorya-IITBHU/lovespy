// Usage: npm run hash-password -- "your-strong-password"
// Prints a bcrypt hash to put in ADMIN_PASSWORD_HASH.
import bcrypt from "bcryptjs";

const password = process.argv[2];
if (!password || password.length < 12) {
  console.error("Please pass a password of at least 12 characters:\n  npm run hash-password -- \"my-long-secret-password\"");
  process.exit(1);
}
const hash = bcrypt.hashSync(password, 12);
console.log("\nADMIN_PASSWORD_HASH=" + hash.replace(/\$/g, "\\$"));
console.log("\n(The backslashes before $ are needed in .env files. In the Vercel dashboard paste it without them:)");
console.log(hash + "\n");
