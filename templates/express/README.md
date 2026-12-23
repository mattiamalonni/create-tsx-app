A REST API with [Express](https://expressjs.com).

The server listens on `http://localhost:3000`. Set `PORT` to change it.

| Method | Path         | Description                        |
| ------ | ------------ | ---------------------------------- |
| GET    | `/`          | Welcome message                    |
| GET    | `/health`    | Health check                       |
| GET    | `/api/users` | List the users                     |
| POST   | `/api/users` | Create a user (`name` and `email`) |
