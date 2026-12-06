#!/bin/bash
# Lê a configuração do SSM Parameter Store (pela role da EC2) e inicia o servidor. Nada de segredo em arquivo.
set -euo pipefail
source /etc/ucl-immortals.env
export AWS_REGION AWS_DEFAULT_REGION="$AWS_REGION"
DATABASE_URL="$(aws ssm get-parameter --name /ucl-immortals/database-url --with-decryption --query Parameter.Value --output text)"
export DATABASE_URL
export PGSSL=1 DB_AUTO_MIGRATE=1 HOST=127.0.0.1 PORT=8787 ALLOW_INSECURE_COOKIES=1 CRON_IN_PROCESS=0 AWS_SQL_DIR=/opt/ucl/sql AWS_MIGRATIONS_DIR=/opt/ucl/migrations
export LAMBDA_ACHIEVEMENTS BACKUP_BUCKET
# O estado de uma competição completa (36 times, simulações) é grande: eleva o limite de heap do Node (t3.small tem 2 GB).
export NODE_OPTIONS="--max-old-space-size=1400"
exec /usr/bin/node /opt/ucl/main.mjs
