const { GraphQLError } = require('graphql');
const userService = require('../services/userService');
const taskService = require('../services/taskService');
const { verifyToken } = require('../utils/auth');

function requireUser(context) {
  if (!context.user) {
    throw new GraphQLError('Authentication required', {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }
  return Number(context.user.id);
}

function mapAuthError(err) {
  if (err.code === 'EMAIL_TAKEN') {
    throw new GraphQLError(err.message, { extensions: { code: 'BAD_USER_INPUT' } });
  }
  if (err.code === 'AUTH_FAILED') {
    throw new GraphQLError(err.message, { extensions: { code: 'UNAUTHENTICATED' } });
  }
  throw err;
}

const resolvers = {
  Query: {
    me: (_parent, _args, context) => context.user || null,

    task: async (_parent, { id }, context) => {
      const userId = requireUser(context);
      const task = await taskService.getByIdForUser(Number(id), userId);
      if (!task) {
        throw new GraphQLError('Task not found', { extensions: { code: 'NOT_FOUND' } });
      }
      return task;
    },

    tasks: async (_parent, args, context) => {
      const userId = requireUser(context);
      return taskService.listForUser(userId, {
        status: args.status,
        search: args.search,
        limit: args.limit,
        pageNo: args.page_no,
      });
    },
  },

  Mutation: {
    register: async (_parent, { input }) => {
      try {
        if (!input.password || input.password.length < 8) {
          throw new GraphQLError('Password must be at least 8 characters', {
            extensions: { code: 'BAD_USER_INPUT' },
          });
        }
        return await userService.register(input);
      } catch (err) {
        mapAuthError(err);
      }
    },

    login: async (_parent, { email, password }) => {
      try {
        return await userService.login(email, password);
      } catch (err) {
        mapAuthError(err);
      }
    },

    createTask: async (_parent, { input }, context) => {
      const userId = requireUser(context);
      if (!input.title || !String(input.title).trim()) {
        throw new GraphQLError('Title is required', { extensions: { code: 'BAD_USER_INPUT' } });
      }
      return taskService.create(userId, input);
    },

    updateTask: async (_parent, { id, input }, context) => {
      const userId = requireUser(context);
      try {
        const task = await taskService.update(userId, Number(id), input);
        if (!task) {
          throw new GraphQLError('Task not found', { extensions: { code: 'NOT_FOUND' } });
        }
        return task;
      } catch (err) {
        if (err.code === 'INVALID_STATUS') {
          throw new GraphQLError(err.message, { extensions: { code: 'BAD_USER_INPUT' } });
        }
        throw err;
      }
    },

    deleteTask: async (_parent, { id }, context) => {
      const userId = requireUser(context);
      const deleted = await taskService.remove(userId, Number(id));
      if (!deleted) {
        throw new GraphQLError('Task not found', { extensions: { code: 'NOT_FOUND' } });
      }
      return true;
    },
  },
};

async function buildContext({ req }) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : null;
  let user = null;
  if (token) {
    const payload = verifyToken(token);
    if (payload && payload.sub) {
      user = await userService.findById(Number(payload.sub));
    }
  }
  return { user };
}

module.exports = { resolvers, buildContext };
