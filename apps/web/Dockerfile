FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10.29.3+sha512.498e1fb4cca5aa06c1dcf2611e6fafc50972ffe7189998c409e90de74566444298ffe43e6cd2acdc775ba1aa7cc5e092a8b7054c811ba8c5770f84693d33d2dc --activate

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY apps/web/ apps/web/
COPY packages/eslint-plugin-gpt-taste/ packages/eslint-plugin-gpt-taste/

ENV CI=true

RUN pnpm install --filter praxis-web...
RUN cd apps/web && pnpm build

EXPOSE 3000

WORKDIR /app/apps/web
CMD ["pnpm", "start"]
