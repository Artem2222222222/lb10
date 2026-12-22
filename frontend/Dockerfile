# Контекст сборки — корень репозитория: образу нужны и frontend/, и nginx/default.conf.
# Этап 1: сборка React в node — в итоговый образ node не попадает.
FROM node:24-slim AS build
WORKDIR /app
# Сначала только манифесты: слой с зависимостями пересобирается, лишь когда меняются они,
# а не при каждой правке кода (лабораторная №4).
COPY frontend/package.json frontend/package-lock.json ./
# npm ci ставит ровно то, что записано в package-lock.json.
RUN npm ci
COPY frontend/ ./
# Vite видит только переменные с приставкой VITE_: версия «вшивается» в сборку.
ARG APP_VERSION=dev
ENV VITE_APP_VERSION=$APP_VERSION
RUN npm run build

# Этап 2: nginx раздаёт собранные файлы и проксирует /api в Django.
# Ни Node.js, ни node_modules, ни исходников здесь нет — только dist и конфигурация.
FROM nginx:1.29-alpine AS prod
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
