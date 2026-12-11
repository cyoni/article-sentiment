import { existsSync } from "node:fs";
import { join } from "node:path";
import express from "express";
import { companiesRouter } from "./api/companies.ts";
import { serverDirectory } from "./config.ts";

const distDirectory = join(serverDirectory, "..", "ui", "dist");
const port = Number.parseInt(process.env.PORT ?? "3001", 10);
const app = express();

app.use("/api/companies", companiesRouter);

if (existsSync(distDirectory)) {
    app.use(express.static(distDirectory));
    app.use((_request, response) => response.sendFile(join(distDirectory, "index.html")));
}

app.listen(port, () => {
    console.log(`Press Monitor dashboard server listening on http://localhost:${port}`);
});
