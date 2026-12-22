# Nexora ERP admin web

Start [the Nexora API](../cnc-vmc-api/README.md) on port 8001 first. From `cnc-vmc-angular`, run the web app on a separate port so Industry ERP can keep using 4200 and 8000.

```bash
NEXORA_API_TARGET=http://127.0.0.1:8001 npm start -- --host 127.0.0.1 --port 4201
```

Open [Nexora ERP](http://127.0.0.1:4201). The development proxy forwards same-origin `/api` requests to Nexora. The default proxy target is port 8000 if `NEXORA_API_TARGET` is unset. The local admin account is `admin@industryerp.local`. Use the password configured for that account.

Run `npm ci` on a fresh checkout using the Node.js version supported by this project's Angular dependencies. Run `npm run check` and `npm run build` for compiler and production build checks.
