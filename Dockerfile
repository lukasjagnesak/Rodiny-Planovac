# syntax=docker/dockerfile:1

# ── 1) Závislosti ───────────────────────────────────────────────────
FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json* ./
RUN npm ci

# ── 2) Build ────────────────────────────────────────────────────────
FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# NEXT_PUBLIC_* proměnné se zapékají do klientského balíčku,
# proto musí být k dispozici už při buildu.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_GA_ID
ARG NEXT_PUBLIC_META_PIXEL_ID
ARG NEXT_PUBLIC_ADS_ID
ARG NEXT_PUBLIC_ADS_STITEK_REGISTRACE
ARG NEXT_PUBLIC_ADS_STITEK_RODINA
ARG NEXT_PUBLIC_ADS_STITEK_PREDPLATNE
ARG NEXT_PUBLIC_VAPID_PUBLIC_KEY
ARG NEXT_PUBLIC_PRIHLASENI_GOOGLE
ARG NEXT_PUBLIC_PRIHLASENI_APPLE
ARG NEXT_PUBLIC_PRIHLASENI_FACEBOOK
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_GA_ID=$NEXT_PUBLIC_GA_ID \
    NEXT_PUBLIC_META_PIXEL_ID=$NEXT_PUBLIC_META_PIXEL_ID \
    NEXT_PUBLIC_ADS_ID=$NEXT_PUBLIC_ADS_ID \
    NEXT_PUBLIC_ADS_STITEK_REGISTRACE=$NEXT_PUBLIC_ADS_STITEK_REGISTRACE \
    NEXT_PUBLIC_ADS_STITEK_RODINA=$NEXT_PUBLIC_ADS_STITEK_RODINA \
    NEXT_PUBLIC_ADS_STITEK_PREDPLATNE=$NEXT_PUBLIC_ADS_STITEK_PREDPLATNE \
    NEXT_PUBLIC_VAPID_PUBLIC_KEY=$NEXT_PUBLIC_VAPID_PUBLIC_KEY \
    NEXT_PUBLIC_PRIHLASENI_GOOGLE=$NEXT_PUBLIC_PRIHLASENI_GOOGLE \
    NEXT_PUBLIC_PRIHLASENI_APPLE=$NEXT_PUBLIC_PRIHLASENI_APPLE \
    NEXT_PUBLIC_PRIHLASENI_FACEBOOK=$NEXT_PUBLIC_PRIHLASENI_FACEBOOK \
    NEXT_TELEMETRY_DISABLED=1

RUN npm run build

# ── 3) Běh ──────────────────────────────────────────────────────────
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
# Materiály za e-mail (vánoční plánovač) — mimo public, vydává je API.
COPY --from=builder /app/soubory ./soubory
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/prihlaseni').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
