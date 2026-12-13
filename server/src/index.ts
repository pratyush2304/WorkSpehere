import 'dotenv/config';
import http from 'node:http';
import app from './app.js';
import { initSocket } from './socket/index.js';

const port = Number(process.env.PORT ?? 4000);
const server = http.createServer(app);
initSocket(server);

server.listen(port, () => {
  console.log(`WorkSphere server listening on port ${port}`);
});
