// Local synthetic data only. Editor access is opt-in for each temporary profile.
const hash = process.env.LEGALFLOW_EDITOR_HASH;
if (hash && !/^\$2[aby]\$(?:0[89]|1[0-4])\$[./A-Za-z0-9]{53}$/.test(hash)) {
    throw new Error("Expected a bcrypt hash with cost 8–14");
}
module.exports = {
    uiHost: "127.0.0.1",
    uiPort: 15679,
    flowFile: "flows.json",
    httpAdminRoot: hash ? "/editor" : false,
    adminAuth: hash ? {
        type: "credentials",
        users: [{username: "legalflow", password: hash, permissions: "*"}]
    } : undefined,
    httpNodeMiddleware(req, res, next) {
        if (req.method !== "POST" || !req.is("application/json") || req.headers.origin) {
            return res.sendStatus(403);
        }
        next();
    },
    logging: {console: {level: "warn", metrics: false, audit: false}},
    externalModules: {
        autoInstall: false,
        palette: {allowInstall: false},
        modules: {allowInstall: false}
    },
    functionExternalModules: false,
    editorTheme: {projects: {enabled: false}},
    diagnostics: {enabled: false},
    telemetry: {enabled: false}
};
