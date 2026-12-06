CREATE TABLE IF NOT EXISTS workspace_secrets (
 workspace_id TEXT PRIMARY KEY, cipher TEXT NOT NULL, nonce TEXT NOT NULL, updated TEXT NOT NULL,
 FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);
