# Web deployment

The frontend is a static Vite app. Build it from this directory after setting the PocketBase origin:

```powershell
Copy-Item .env.production.example .env.production
npm run build
```

Upload the contents of `dist/` to the web document root for the chosen frontend domain. Configure the web server to serve `index.html` for unknown paths so React Router routes such as `/transactions` work after refresh.

PocketBase runs on the server at `http://localhost:8091`. The frontend uses `https://budget-api.bookingru.ru`; keep its Cloudflare Tunnel route pointed to `http://localhost:8091`. Preserve the persistent PocketBase data directory.

The server's current LAN address is `192.168.1.5` (previously `192.168.0.5`). See `../SERVER_STRUCTURE.md` for SSH access, the actual web root, backups, and the safe publication sequence. The LAN address is not the frontend's PocketBase URL.
