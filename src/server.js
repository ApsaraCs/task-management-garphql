const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const http = require('http');
const express = require('express');
const cors = require('cors');
const { ApolloServer } = require('@apollo/server');
const { expressMiddleware } = require('@as-integrations/express4');
const { ApolloServerPluginDrainHttpServer } = require('@apollo/server/plugin/drainHttpServer');

const { ping } = require('./config/db');
const { typeDefs } = require('./graphql/typeDefs');
const { resolvers, buildContext } = require('./graphql/resolvers');

const PORT = Number(process.env.PORT) || 4000;

async function main() {
  const app = express();
  const httpServer = http.createServer(app);

  app.use(cors());
  app.use(express.json());

  app.get('/health', async (_req, res) => {
    try {
      const dbOk = await ping();
      res.status(dbOk ? 200 : 503).json({ ok: dbOk, service: 'task-management-graphql' });
    } catch {
      res.status(503).json({ ok: false, service: 'task-management-graphql' });
    }
  });

  const server = new ApolloServer({
    typeDefs,
    resolvers,
    plugins: [ApolloServerPluginDrainHttpServer({ httpServer })],
    formatError: (formattedError) => {
      if (process.env.NODE_ENV === 'production' && formattedError.extensions?.code === 'INTERNAL_SERVER_ERROR') {
        return { message: 'Internal server error', extensions: { code: 'INTERNAL_SERVER_ERROR' } };
      }
      return formattedError;
    },
  });

  await server.start();

  app.use(
    '/graphql',
    expressMiddleware(server, {
      context: buildContext,
    })
  );

  await new Promise((resolve) => {
    httpServer.listen({ port: PORT }, resolve);
  });

  console.log(`Server ready at http://localhost:${PORT}/graphql`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
