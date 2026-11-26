# Production deployment (VPS)

This guide targets Ubuntu 24.04 with 2+ vCPU, 4 GB RAM and 40 GB SSD, using Nginx, PM2 and Cloudflare.

## 1. Server packages
```bash
sudo apt update && sudo apt install -y nginx postgresql-16 git curl build-essential
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
sudo npm i -g pm2
sudo timedatectl set-timezone Asia/Dhaka
```

## 2. PostgreSQL
```bash
sudo -u postgres psql <<'SQL'
CREATE USER ysb WITH PASSWORD 'STRONG_PASSWORD';
CREATE DATABASE ysb OWNER ysb;
\c ysb
CREATE EXTENSION IF NOT EXISTS pg_trgm;
SQL
```
Keep PostgreSQL bound to `localhost` (the default) and allow only ports 22, 80 and 443 through the firewall:
```bash
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
```

## 3. Application
```bash
sudo mkdir -p /opt/ysb /var/lib/ysb/storage && sudo chown -R $USER /opt/ysb /var/lib/ysb
git clone <your repository> /opt/ysb && cd /opt/ysb
cp .env.example .env && nano .env          # DATABASE_URL, APP_URL, ADMIN_URL, ENCRYPTION_KEY, SMTP_*, S3_*
ln -sf ../../.env apps/web/.env && ln -sf ../../.env apps/admin/.env
npm ci
npm run db:generate
npm run db:migrate                         # or: npx prisma migrate deploy
SEED_ADMIN_EMAIL=you@org.bd npm run db:seed   # prints a one-time Super Admin password
npm run build
pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup   # follow the printed command
```
**Never run `db:seed:demo` in production.**

## 4. Cloudflare DNS & TLS
1. Add A records for `@`, `www`, `admin` and `api` pointing at the VPS IP, with the proxy (orange cloud) on.
2. Set SSL/TLS mode to **Full (strict)**. Create an **Origin Certificate** (Cloudflare → SSL/TLS → Origin Server) and save it as `/etc/ssl/cloudflare/origin.pem` and `/etc/ssl/cloudflare/origin.key`.
3. Turn on Always Use HTTPS and HSTS. Optionally put `admin.<domain>` behind **Cloudflare Access** for an extra layer in front of the Admin Panel.

## 5. Nginx
```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/ysb   # replace youthstartupbd.org with your domain
sudo tee /etc/nginx/snippets/ysb-proxy.conf >/dev/null <<'EOF2'
proxy_http_version 1.1; proxy_set_header Connection "";
proxy_set_header Host $host; proxy_set_header X-Forwarded-For $real_client;
proxy_set_header X-Forwarded-Proto https; proxy_set_header X-Real-IP $real_client;
proxy_read_timeout 60s;
EOF2
sudo ln -s /etc/nginx/sites-available/ysb /etc/nginx/sites-enabled/ && sudo nginx -t && sudo systemctl reload nginx
```

## 6. Email & storage
* **SMTP:** any provider works (Amazon SES, Mailgun, Postmark, Brevo, Zoho). Set `SMTP_*` and `EMAIL_FROM`, and configure SPF, DKIM and DMARC for the sending domain. **Admin → Settings → Integrations** shows whether email is configured.
* **S3/R2:** create two buckets. The *public* bucket holds images and needs public read on a custom domain (`S3_PUBLIC_BASE_URL`). The *private* bucket holds verification documents and must have **no public access**. Without S3, files go to `STORAGE_LOCAL_DIR`, which must be included in backups.

## 7. Backups
```bash
sudo cp deploy/backup.sh /opt/ysb/deploy/backup.sh
( crontab -l; echo "15 2 * * * /opt/ysb/deploy/backup.sh >> /var/log/ysb-backup.log 2>&1" ) | crontab -
( crontab -l; echo "30 3 * * * cd /opt/ysb && npx tsx packages/db/scripts/admin-tools.ts purge-documents >> /var/log/ysb-retention.log 2>&1" ) | crontab -
```
Copy backups off-site (rclone to R2 or S3; see the comment in `backup.sh`) and **test a restore** at least quarterly:
`pg_restore --clean --no-owner -d ysb_restore db-YYYYMMDD-HHMM.dump`.

## 8. Logging & monitoring
* App logs: `pm2 logs`. Install log rotation with `pm2 install pm2-logrotate`.
* Nginx logs: `/var/log/nginx/`.
* Uptime: monitor `https://<domain>/api/v1/health` (it returns 503 if the database is down), for example with UptimeRobot or Better Stack.
* Security and operations history: Admin → Audit log (exportable).

## 9. Updating
```bash
cd /opt/ysb && git pull && npm ci && npm run db:generate && npm run db:migrate && npm run build && pm2 reload all
```
Rolling back: check out the previous tag, rebuild and `pm2 reload all`. Migrations are forward-only, so take a backup before applying new ones.

## 10. Operational CLI
```bash
npx tsx packages/db/scripts/admin-tools.ts reset-2fa admin@org.bd     # lost authenticator device
npx tsx packages/db/scripts/admin-tools.ts grant someone@org.bd super_admin
```
