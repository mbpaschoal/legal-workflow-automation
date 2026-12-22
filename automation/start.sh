#!/bin/sh
# Run from the repository root. Each run has a clean n8n profile.
set -eu
N8N_USER_FOLDER="$(mktemp -d)"
export N8N_USER_FOLDER DB_TYPE=sqlite DB_SQLITE_DATABASE=database.sqlite EXECUTIONS_MODE=regular
export N8N_HOST=127.0.0.1 N8N_LISTEN_ADDRESS=127.0.0.1 N8N_PORT=15679
export N8N_RUNNERS_BROKER_LISTEN_ADDRESS=127.0.0.1 N8N_RUNNERS_BROKER_PORT=15681
export N8N_DIAGNOSTICS_ENABLED=false N8N_VERSION_NOTIFICATIONS_ENABLED=false
export N8N_TEMPLATES_ENABLED=false N8N_PERSONALIZATION_ENABLED=false
echo "Temporary profile: $N8N_USER_FOLDER"
n8n import:workflow --input=automation/intake.json
n8n publish:workflow --id=LegalFlowIntake1
if [ "${LEGALFLOW_WATCH:-0}" = 1 ]; then
  n8n import:workflow --input=automation/folder.json
  n8n publish:workflow --id=LegalFlowFolder1
fi
exec n8n start
