A REST API with [Fastify](https://fastify.dev).

The server listens on `http://localhost:3000`. Set `PORT` to change it.

| Method | Path         | Description                        |
| ------ | ------------ | ---------------------------------- |
| GET    | `/`          | Welcome message                    |
| GET    | `/health`    | Health check                       |
| GET    | `/api/users` | List the users                     |
| POST   | `/api/users` | Create a user (`name` and `email`) |

The interactive documentation of the API is at `http://localhost:3000/docs`. It comes from the schemas next to each route.
