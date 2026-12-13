#!/bin/sh
# Daily jobs (busybox crond, times in Asia/Kolkata):
#   00:30  expire gym subscriptions whose plan ended
#   02:00  back up the whole database to /backups (kept KEEP_DAYS days)
set -e
apk add --no-cache tzdata >/dev/null 2>&1 || true

cat > /usr/local/bin/expire.sh <<SH
#!/bin/sh
wget -q -O - --header="x-cron-secret: $CRON_SECRET" http://app:3000/api/v1/cron/expire-subscriptions && echo " expire job ok \$(date)"
SH

cat > /usr/local/bin/backup.sh <<SH
#!/bin/sh
f=/backups/gyment-\$(date +%Y-%m-%d_%H%M).dump
pg_dump -Fc -f "\$f" && echo "backup ok: \$f (\$(du -h "\$f" | cut -f1))" || { echo "BACKUP FAILED \$(date)"; rm -f "\$f"; }
find /backups -name 'gyment-*.dump' -mtime +$KEEP_DAYS -delete
SH
chmod +x /usr/local/bin/expire.sh /usr/local/bin/backup.sh

printf '30 0 * * * /usr/local/bin/expire.sh\n0 2 * * * /usr/local/bin/backup.sh\n' | crontab -
echo "jobs ready: expiry 00:30, backup 02:00 (keeping $KEEP_DAYS days)"
exec crond -f -l 8
