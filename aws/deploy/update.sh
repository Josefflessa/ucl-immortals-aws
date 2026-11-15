#!/bin/bash
# Atualização sem recriar a EC2: baixa o pacote novo do S3 e reinstala. Uso: sudo /opt/ucl/update.sh
set -euo pipefail
source /etc/ucl-immortals.env
export AWS_DEFAULT_REGION="$AWS_REGION"
cd /tmp
aws s3 cp "s3://${BUCKET}/deploy/server.tgz" server.tgz
aws s3 cp "s3://${BUCKET}/deploy/public.tgz" public.tgz
tar -xzf server.tgz -C /opt/ucl
rm -rf /var/www/ucl && mkdir -p /var/www/ucl && tar -xzf public.tgz -C /var/www/ucl
/opt/ucl/install.sh
