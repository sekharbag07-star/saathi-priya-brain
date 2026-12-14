# SAATHI PRIYA — Windows CMD Setup (Final package ke saath use karein)

## 1. Safety first
- Existing `Saathi-Priya-Brain` folder ko overwrite mat karein.
- Final ZIP ko alag folder mein extract karein, jaise `C:\Saathi-Priya-Brain-New`.
- Purane project aur SQLite database ka backup safe rakhein.
- `.env` ko kisi ko share nahi karna.

## 2. Runtime
- Node.js 22.13+ required. Recommended: Node.js 22 LTS.
- CMD mein project folder kholkar:

```cmd
node --version
npm.cmd --version
npm.cmd ci
npm.cmd test
npm.cmd run check
npm.cmd audit
```

## 3. Environment
- `.env.example` ki copy `.env` naam se banayein (`copy .env.example .env`).
- Temporary bootstrap API key ke liye `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` run karke output ko `.env` mein `BRAIN_API_KEY` ke saamne rakhein. Is key ko chat mein share nahi karna.
- Apna strong Malik password hash generate karein: `node src\security\setup_malik_password.js`. Password terminal mein hidden rahega; plaintext password ya hash chat mein paste/share na karein.
- AI provider use karna ho tabhi `AI_PROVIDER`, `AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY` set karein. Remote provider URL HTTPS hona chahiye.
- Legacy `BRAIN_API_KEY` transition ke liye hai. Per-app keys Malik session se issue karein; raw key ek hi baar dikhayi jayegi.

## 4. Start locally
```cmd
npm.cmd start
```

Health endpoint: `http://localhost:4000/health` (local development only).
Production mode mein HTTPS required hai. Direct public HTTP par server requests reject karega.

## 5. Reverse proxy / TLS
- Server `127.0.0.1` par bind hota hai by default. Same-machine reverse proxy ke liye ye safe default hai; remote proxy ke liye sirf private network interface par `HOST` set karein aur firewall se access restrict karein.
- Production server ko trusted HTTPS reverse proxy ke peeche rakhein.
- Proxy se `X-Forwarded-Proto: https` forward ho.
- Production `.env` mein `NODE_ENV=production`, valid `MALIK_PASSWORD_HASH`, `ALLOWED_ORIGINS`, private `HOST` aur actual proxy ke mutabik `TRUST_PROXY_HOPS=1` ya `2` set karein.
- `TRUST_PROXY_HOPS` ko sirf actual trusted proxy hops ke mutabik set karein; internet client ke forwarded headers par trust na karein.
- TLS certificate, renewal, firewall, DNS, proxy header sanitization aur external scan target Windows/server par operator verify kare.

## 6. Database / backups
- Windows par database directory ko sirf service account aur administrators tak restrict karein (NTFS Security/ACL).
- `BACKUP_ENCRYPTION_KEY` ke liye 32-byte random base64 key generate karein: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. Ise password manager mein rakhein; backup ke saath store na karein.
- Encrypted backup: `node scripts/backup-db.js backups\saathi-backup.spa`
- Restore hamesha naye destination par: `node scripts/restore-db.js backups\saathi-backup.spa backups\restore-test.sqlite`
- Backup aur restore ko production DB par pehli baar run na karein; pehle copy/staging database par test karein.
- Running SQLite DB ke `-wal` / `-shm` files ko manually delete na karein.

## 7. What is not automatic
- Real AI account credentials, OAuth grants, microphone/device permissions, Android/iOS builds, production TLS, Windows ACLs and production backup restore require your machine/accounts and explicit setup.
- Tool execution is not a general-purpose shell. Device control stays disabled unless a reviewed OS-specific agent is implemented and authorized.
