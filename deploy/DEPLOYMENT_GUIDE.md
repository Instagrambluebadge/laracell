# LARACELL Production Deployment Guide (Ubuntu 24.04 VPS)

## 1. Initial Server Hardening
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git ufw fail2ban unattended-upgrades nginx postgresql postgresql-contrib redis-server openssl

# Enable automatic security updates
sudo dpkg-reconfigure -plow unattended-upgrades

# Create dedicated non-root app user
sudo adduser --disabled-password --gecos "" laracell
sudo mkdir -p /var/www/laracell /var/log/laracell /var/backups/laracell
sudo chown -R laracell:laracell /var/www/laracell /var/log/laracell /var/backups/laracell
sudo chmod 700 /var/backups/laracell

# Configure UFW Firewall (only SSH, HTTP, HTTPS open)
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable

# Enable Fail2ban for SSH & Nginx abuse protection
sudo systemctl enable --now fail2ban
```

### SSH Hardening
Edit `/etc/ssh/sshd_config`:
- `PermitRootLogin no`
- `PasswordAuthentication no`
- `PubkeyAuthentication yes`
- `MaxAuthTries 4`
Reload: `sudo systemctl reload ssh`.

## 2. Node.js 22 & PM2 Setup
```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
```

## 3. PostgreSQL Least-Privilege User & Database
```bash
sudo -u postgres psql
```
Inside `psql`:
```sql
CREATE USER laracell_app WITH PASSWORD 'REPLACE_WITH_STRONG_PASSWORD';
CREATE DATABASE laracell_prod OWNER laracell_app;
\c laracell_prod
GRANT ALL PRIVILEGES ON DATABASE laracell_prod TO laracell_app;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO laracell_app;
\q
```
Ensure PostgreSQL listens strictly on `127.0.0.1` (`listen_addresses = 'localhost'` in `postgresql.conf`).

## 4. Deploy Application & Build
```bash
sudo -u laracell bash -c '
  cd /var/www/laracell
  # Copy/clone repository files here
  cp .env.example .env
  chmod 600 .env
  npm ci
  npm run build
'
```
Generate strong secrets and add them to `/var/www/laracell/.env`:
```bash
openssl rand -hex 32   # Use for SESSION_SECRET
openssl rand -hex 32   # Use for CREDENTIALS_ENCRYPTION_KEY
openssl rand -hex 32   # Use for BACKUP_ENCRYPTION_KEY (store an offline copy!)
```
Populate `DATABASE_URL`, `APP_URL`, `CORS_ALLOWED_ORIGINS`, `SMTP_*`, `FIMIPAY_SECRET_KEY`, `FIMIPAY_WEBHOOK_SECRET`, and optional `REDIS_URL` / `CAPTCHA_SECRET_KEY`.

## 5. Run Database Migration & Production Seed
```bash
sudo -u laracell bash -c '
  cd /var/www/laracell
  set -a && source .env && set +a
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f prisma/migrations/20261222000000_init/migration.sql
  npm run db:seed
'
```

## 6. Start with PM2 & Persist Across Reboots
```bash
sudo -u laracell pm2 start /var/www/laracell/deploy/ecosystem.config.cjs --env production
sudo -u laracell pm2 save
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u laracell --hp /home/laracell
```

## 7. Nginx + HTTPS (Certbot)
```bash
sudo cp /var/www/laracell/deploy/nginx/laracell.conf /etc/nginx/sites-available/laracell.conf
# Edit server_name values to match your real domain
sudo ln -s /etc/nginx/sites-available/laracell.conf /etc/nginx/sites-enabled/laracell.conf
sudo rm -f /etc/nginx/sites-enabled/default
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d app.yourdomain.com -d yourdomain.com
sudo nginx -t && sudo systemctl reload nginx
```

## 8. Daily Encrypted Backups & Log Rotation
```bash
sudo chmod +x /var/www/laracell/deploy/scripts/backup-postgres.sh /var/www/laracell/deploy/scripts/restore-postgres.sh
sudo cp /var/www/laracell/deploy/logrotate/laracell /etc/logrotate.d/laracell

# Schedule encrypted backup daily at 02:30 UTC
(sudo -u laracell crontab -l 2>/dev/null; echo "30 2 * * * /var/www/laracell/deploy/scripts/backup-postgres.sh >> /var/log/laracell/backup.log 2>&1") | sudo -u laracell crontab -
```
**Always test restore on a staging database:**
```bash
/var/www/laracell/deploy/scripts/restore-postgres.sh /var/backups/laracell/laracell_<timestamp>.sql.gz.enc
```
Configure off-site backup replication (e.g., `rclone` or S3-compatible bucket) so backups survive VPS failure.

## 9. First-Run Super Administrator Onboarding
1. Visit `https://app.yourdomain.com/#/login`.
2. Because the database starts with zero users, the **Initial Admin Setup** form appears once.
3. Create your Super Administrator account with a strong unique password. The bootstrap endpoint permanently locks immediately after creation.
4. Enroll **TOTP Two-Factor Authentication** and save your 8 one-time recovery codes in a password manager.
5. Configure live SMS provider API keys in `/admin/providers` (encrypted at rest with AES-256-GCM).
6. Register `https://app.yourdomain.com/api/v1/webhooks/fimipay` inside your FimiPay merchant dashboard using the exact same `FIMIPAY_WEBHOOK_SECRET`.
