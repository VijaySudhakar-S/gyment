# Gyment — Docker la deploy panradhu

Server la odura 3 containers:

| Container | Velai |
|---|---|
| `db` | PostgreSQL: ellaa gym data um inga dhaan |
| `app` | Gyment app (port 3000, Nginx vazhiya mattum dhaan reach panna mudiyum) |
| `jobs` | Dhinamum 00:30 ku subscription expiry, 02:00 ku database backup (`./backups`) |

> ⚠️ `app` ah **oru container mattum** dhaan run pannanum. Live dashboard, login limit and PIN lock app memory la irukku.

---

## 1. Server ready pannunga (oru thadava)

Ubuntu 24.04, **2 GB RAM** minimum.

```bash
# Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER      # logout panni thirumba login pannunga

# Nginx + HTTPS
sudo apt install -y nginx certbot python3-certbot-nginx git
```

Domain DNS la: `A  app  →  <server IP>`

## 2. Code + settings

```bash
sudo mkdir -p /var/www && sudo chown $USER /var/www
git clone <unga repo> /var/www/gyment && cd /var/www/gyment

cp .env.docker.example .env
nano .env            # ellaa values um fill pannunga (secrets ku: openssl rand -hex 20)
```

**JWT keys: puthusa create pannunga** (local keys venaam):
```bash
mkdir -p config
openssl genrsa -out config/adminPrivate.key 2048
openssl rsa -in config/adminPrivate.key -pubout -out config/adminPublic.key
chmod 644 config/*.key
```

## 3. Start

```bash
docker compose up -d --build       # mudhal thadava 5–10 min aagum
docker compose logs -f app         # "Starting Gyment" vandha ready (Ctrl+C la veliya varalaam)
docker compose exec app npm run seed   # super admin create (oru thadava mattum)
```

## 4. Nginx + HTTPS

`sudo nano /etc/nginx/sites-available/gyment`:
```nginx
server {
  server_name app.yourdomain.in;
  client_max_body_size 5m;
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_buffering off;          # live dashboard (SSE)
    proxy_read_timeout 1h;
  }
}
```
```bash
sudo ln -s /etc/nginx/sites-available/gyment /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d app.yourdomain.in
```

## 5. Daily use

| Enna pannanum | Command |
|---|---|
| Code update | `git pull && docker compose up -d --build` |
| App logs | `docker compose logs -f app` |
| Jobs / backup logs | `docker compose logs jobs` |
| Restart | `docker compose restart app` |
| Ippove backup | `docker compose exec jobs /usr/local/bin/backup.sh` |
| Backups list | `ls -lh backups/` |

**Backup la irundhu restore** (⚠️ ippo irukka data replace aagum):
```bash
docker compose stop app
docker compose exec -T db pg_restore -U gyment -d gyment --clean --if-exists < backups/gyment-YYYY-MM-DD_0200.dump
docker compose start app
```

## ⚠️ Pannave koodaadhu
- `docker compose down -v`: **`-v` ellaa data vaiyum delete pannidum.** `down` mattum podhum.
- `.env`, `config/*.key`: GitHub la push panna koodaadhu.
- `backups/` folder server la mattum irukku. Server poyiducha backup um poyidum. Vaaram oru thadava download pannunga, illa S3 setup pannalaam.
