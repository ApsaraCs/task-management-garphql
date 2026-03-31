const typeDefs = `#graphql
  enum TaskStatus {
    PENDING
    COMPLETED
  }

  type User {
    id: ID!
    email: String!
    name: String
    createdAt: String!
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type Task {
    id: ID!
    title: String!
    description: String
    status: TaskStatus!
    createdAt: String!
    updatedAt: String!
  }

  type TaskConnection {
    tasks: [Task!]!
    totalCount: Int!
    total_page_count: Int!
    current_page: Int!
  }

  input RegisterInput {
    email: String!
    password: String!
    name: String
  }

  input CreateTaskInput {
    title: String!
    description: String
  }

  input UpdateTaskInput {
    title: String
    description: String
    status: TaskStatus
  }

  type Query {
    me: User
    task(id: ID!): Task
    tasks(
      status: TaskStatus
      search: String
      limit: Int
      page_no: Int
    ): TaskConnection!
  }

  type Mutation {
    register(input: RegisterInput!): AuthPayload!
    login(email: String!, password: String!): AuthPayload!
    createTask(input: CreateTaskInput!): Task!
    updateTask(id: ID!, input: UpdateTaskInput!): Task!
    deleteTask(id: ID!): Boolean!
  }
`;

module.exports = { typeDefs };
