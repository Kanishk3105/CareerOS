import { buildApp } from "./app";
import { config } from "./config";

const { app } = buildApp(config.dbPath);

app.listen(config.port, () => {
  // eslint-disable-next-line no-console
  console.log(`CareerOS backend listening on port ${config.port}`);
});
