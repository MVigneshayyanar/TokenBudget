import { boot } from './boot.js';

/** Runs the API as an ordinary server: npm run dev, or npm start on a normal host. */
try {
  const { app, db, port, label } = await boot();
  const server = app.listen(port, (err?: Error) => {
    if (err) {
      const taken = (err as NodeJS.ErrnoException).code === 'EADDRINUSE';
      console.error(taken ? `Port ${port} is already in use. Stop the other backend, or change PORT in .env.` : err);
      process.exit(1);
    }
    console.log(`Token Budget API on port ${port} using ${label}`);
  });
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      server.close();
      server.closeAllConnections();
      void db.close().finally(() => process.exit(0));
    });
  }
} catch (err) {
  console.error((err as Error).message);
  process.exit(1);
}
