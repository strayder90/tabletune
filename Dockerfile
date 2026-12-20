FROM node:24 AS dependencies

WORKDIR /usr/src/app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund

FROM dependencies AS source
COPY . .

FROM source AS build
RUN npm run build

# The default target remains the local Vite development server.
FROM source AS development
ENV NODE_ENV=development
EXPOSE 5173
CMD ["npm", "start"]
