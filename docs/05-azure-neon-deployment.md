# 05 — Production Deployment Guide: Neon PostgreSQL + Microsoft Azure + Vercel

This guide walks through deploying **Allocat** end-to-end using:
- **Database**: [Neon Serverless PostgreSQL](https://neon.tech)
- **Backend API**: **Microsoft Azure Container Apps** *(recommended — auto-HTTPS, built-in load balancing, scale-to-zero or multi-replica)* or **Azure App Service for Containers**
- **Receipt Storage**: **Azure Blob Storage** (`RECEIPT_DISK=azure`) or **Cloudflare R2 / S3** (`RECEIPT_DISK=s3`)
- **Frontend PWA**: **Vercel** (`https://allocat-ph.vercel.app`)

---

## Step 1 — Set Up Neon Serverless PostgreSQL

1. Sign in to [console.neon.tech](https://console.neon.tech) and create a new project (choose a region close to your Azure region, e.g. **Singapore / Southeast Asia** or **US East**).
2. Open **Connection Details** and copy **both** PostgreSQL connection strings:
   - **Pooled connection** (hostname contains `-pooler`) → save as **`DB_URL`**
   - **Direct connection** (no `-pooler`) → save as **`DIRECT_DB_URL`**

> `backend/docker/start.sh` automatically runs `php artisan migrate --force` against `DIRECT_DB_URL` so PgBouncer transaction pooling never blocks migrations, while normal API traffic uses pooled `DB_URL`.

---

## Step 2 — Generate a Production Laravel `APP_KEY`

Run once locally (or copy a 32-byte base64 key):
```powershell
cd backend
php artisan key:generate --show
```
Save the output (starts with `base64:...`) for Step 3.

---

## Step 3 — Deploy Backend Container to Microsoft Azure

### Option A: Azure Container Apps (Recommended)

Run from the root of `Allocat` with [Azure CLI](https://learn.microsoft.com/cli/azure/) signed in (`az login`):

```powershell
$RG = "allocat-rg"
$LOC = "southeastasia"
$ACR = "allocatacr$((Get-Random -Maximum 9999))"
$ENV = "allocat-env"
$APP = "allocat-api"

# 1. Resource Group + Container Registry
az group create --name $RG --location $LOC
az acr create --resource-group $RG --name $ACR --sku Basic --admin-enabled true

# 2. Build & push the FrankenPHP Laravel 13 image directly in Azure (no local Docker required!)
az acr build --registry $ACR --image allocat-api:latest ./backend

# 3. Create Container Apps Environment
az containerapp env create --name $ENV --resource-group $RG --location $LOC

# 4. Deploy container app on port 8000 with Neon PostgreSQL secrets
az containerapp create `
  --name $APP `
  --resource-group $RG `
  --environment $ENV `
  --image "$ACR.azurecr.io/allocat-api:latest" `
  --registry-server "$ACR.azurecr.io" `
  --target-port 8000 `
  --ingress external `
  --min-replicas 1 `
  --max-replicas 3 `
  --secrets `
    app-key="base64:YOUR_GENERATED_APP_KEY" `
    db-url="postgresql://YOUR_NEON_POOLED_URL?sslmode=require" `
    direct-db-url="postgresql://YOUR_NEON_DIRECT_URL?sslmode=require" `
  --env-vars `
    APP_NAME=Allocat `
    APP_ENV=production `
    APP_DEBUG=false `
    APP_TIMEZONE=UTC `
    PORT=8000 `
    APP_KEY=secretref:app-key `
    DB_CONNECTION=pgsql `
    DB_SSLMODE=require `
    DB_URL=secretref:db-url `
    DIRECT_DB_URL=secretref:direct-db-url `
    SESSION_DRIVER=database `
    CACHE_STORE=database `
    QUEUE_CONNECTION=database `
    LOG_CHANNEL=stderr `
    FRONTEND_URLS="https://allocat-ph.vercel.app" `
    RECEIPT_DISK=public
```

After creation, copy your Azure HTTPS URL (`https://<app>.<region>.azurecontainerapps.io`), then set `APP_URL` to match it:
```powershell
az containerapp update --name $APP --resource-group $RG --set-env-vars APP_URL="https://YOUR_AZURE_APP_URL"
```

> **Scaling Tip**: Once initial migrations succeed and you scale above 1 replica, set `RUN_MIGRATIONS=false` on the live container app and run migrations once per release (or let the included GitHub Actions workflow handle deployments).

### Option B: Azure App Service for Containers (Linux Web App)

1. Push `./backend` to Azure Container Registry (`az acr build --registry <ACR> --image allocat-api:latest ./backend`).
2. Create a **Linux Web App (Docker Container)** pointing to `<ACR>.azurecr.io/allocat-api:latest`.
3. Under **Settings → Environment variables**, set:
   - `WEBSITES_PORT=8000` *(supported automatically by `backend/docker/start.sh`)*
   - All `APP_*`, `DB_*`, `FRONTEND_URLS`, and `RECEIPT_DISK` variables listed above.
4. Under **Monitoring → Health check**, set Path to **`/api/v1/health`**.

---

## Step 4 — Configure Permanent Receipt Storage (Recommended)

Azure container filesystems reset on every redeploy. Pick **either**:

### Option 1: Microsoft Azure Blob Storage (Azure-Native)
1. Create a Storage Account + public-read Blob Container named `receipts` (Blob anonymous read access for shared links).
2. Add these Azure env vars to your Container App / Web App:
   - `RECEIPT_DISK=azure`
   - `AZURE_STORAGE_CONNECTION_STRING=<your-connection-string>`
   - `AZURE_STORAGE_CONTAINER=receipts`
   - `AZURE_STORAGE_URL=https://<account>.blob.core.windows.net/receipts`

### Option 2: Cloudflare R2 (10 GB Free, Zero Egress Fees)
- `RECEIPT_DISK=s3`
- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION=auto`, `AWS_BUCKET`, `AWS_ENDPOINT`, `AWS_URL`, `AWS_USE_PATH_STYLE_ENDPOINT=true`

---

## Step 5 — Connect Vercel Frontend

1. Open your Vercel project (`allocat-ph.vercel.app`) → **Settings → Environment Variables**.
2. Add:
   - **`VITE_API_URL`** = `https://<your-azure-api-domain>` *(no trailing slash)*
3. Trigger a **Redeploy**.

---

## Step 6 — Final Live Verification Checklist

1. Open `https://<your-azure-api-domain>/` → returns `{"app":"Allocat API","status":"ok","version":"v1","health":"/api/v1/health"}`.
2. Open `https://<your-azure-api-domain>/api/v1/health` → returns `{"status":"ok","app":"Allocat API","laravel":"13..."}`.
3. On `https://allocat-ph.vercel.app/register`, create an account → complete Onboarding → open **Settings** → confirm green **Synced** badge.
4. Log an expense while offline (airplane mode) → reconnect → verify it appears on a second browser/device.
5. Create a Shared Group Pot, upload a receipt, tap **Share Link**, and open `/shared/<token>` in an Incognito window.
