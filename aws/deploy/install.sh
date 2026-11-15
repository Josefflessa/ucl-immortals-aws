#!/bin/bash
# Roda na EC2 (como root) depois de baixar o pacote: configura Nginx e systemd e reinicia os serviços.
set -euo pipefail
source /etc/ucl-immortals.env
# Swap de 2 GB: rede de segurança contra falta de memória em picos (competições grandes).
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q /swapfile /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
id ucl >/dev/null 2>&1 || useradd --system --home /opt/ucl --shell /sbin/nologin ucl
chmod +x /opt/ucl/start.sh
cp /opt/ucl/ucl-immortals.service /etc/systemd/system/ucl-immortals.service
PREFIXES=$(paste -sd'|' /opt/ucl/image-prefixes.txt)
BUCKET_URL="https://${BUCKET}.s3.amazonaws.com/assets"
mkdir -p /var/cache/nginx/s3
chown -R nginx:nginx /var/cache/nginx
sed -e "s#__BUCKET_HOST__#${BUCKET}.s3.amazonaws.com#" /opt/ucl/ucl-s3-proxy.conf.template > /etc/nginx/ucl-s3-proxy.conf
sed -e "s#__BUCKET_URL__#${BUCKET_URL}#" -e "s#__IMAGE_PREFIXES__#${PREFIXES}#" /opt/ucl/nginx.conf.template > /etc/nginx/conf.d/ucl-immortals.conf
rm -f /etc/nginx/conf.d/default.conf
nginx -t
systemctl daemon-reload
systemctl enable ucl-immortals nginx
systemctl restart ucl-immortals
systemctl restart nginx
