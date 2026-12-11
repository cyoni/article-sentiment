import { Router, type Response } from "express";
import { readDatabase } from "../db/connection.ts";
import { coverageDays, getCompanyCoverage, listCoverage } from "../db/coverage.ts";

export const companiesRouter = Router();

function sendInternalError(response: Response, error: unknown) {
    console.error("Dashboard API request failed:", error);
    response.status(500).json({ error: "Internal server error" });
}

companiesRouter.get("/", (_request, response) => {
    try {
        response.json({ period_days: coverageDays, companies: readDatabase(listCoverage) });
    } catch (error) {
        sendInternalError(response, error);
    }
});

companiesRouter.get("/:companyId/articles", (request, response) => {
    const identifier = request.params.companyId;
    if (!identifier) {
        response.status(400).json({ error: "Invalid company identifier" });
        return;
    }

    try {
        const result = readDatabase((database) => getCompanyCoverage(database, identifier));
        switch (result.status) {
            case "found":
                response.json(result.data);
                break;
            case "ambiguous":
                response.status(409).json({ error: "Company identifier is ambiguous" });
                break;
            case "missing":
                response.status(404).json({ error: "Company not found" });
                break;
        }
    } catch (error) {
        sendInternalError(response, error);
    }
});
