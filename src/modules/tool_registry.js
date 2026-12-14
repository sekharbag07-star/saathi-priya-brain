
'use strict';

/**
 * SAATHI PRIYA — PERSISTENT TOOL REGISTRY
 *
 * Purpose:
 * - Tool metadata ko SQLite mein permanently store karna.
 * - Registered tools ko list aur retrieve karna.
 * - Duplicate tool IDs prevent karna.
 * - Required permissions validate karna.
 * - Enable/disable status permanently save karna.
 *
 * Safety:
 * - This module does NOT execute tools.
 * - This module does NOT run shell commands or arbitrary code.
 * - Only tool metadata is stored.
 * - Execution and authorization will be designed separately.
 */

const { db } = require('../storage/database');
const { validatePermissions } = require('../policy/permission_checker');
const { validateToolSchema } = require('../tools/tool_validator');

function validateToolDefinition(definition) {
  if (!definition || typeof definition !== 'object' || Array.isArray(definition)) {
    throw new Error('Tool definition must be an object.');
  }

  const { toolId, name, description, permissions } = definition;

  if (typeof toolId !== 'string' || !/^[a-zA-Z0-9_-]{2,64}$/.test(toolId)) {
    throw new Error('Invalid toolId. Use 2-64 letters, numbers, underscores or hyphens.');
  }

  if (typeof name !== 'string' || !name.trim() || name.length > 100) {
    throw new Error('Tool name is required and must be at most 100 characters.');
  }

  if (typeof description !== 'string' || !description.trim() || description.length > 500) {
    throw new Error('Tool description is required and must be at most 500 characters.');
  }

  if (!Array.isArray(permissions)) {
    throw new Error('Tool permissions must be an array.');
  }

  const safePermissions = validatePermissions(permissions);

  const inputSchema = definition.inputSchema || { type: 'object', properties: {}, required: [], additionalProperties: false };
  validateToolSchema(inputSchema);

  return {
    toolId,
    name: name.trim(),
    description: description.trim(),
    permissions: safePermissions,
    inputSchema,
    enabled: definition.enabled === true
  };
}

function rowToTool(row) {
  if (!row) {
    return null;
  }

  let permissions;

  try {
    permissions = JSON.parse(row.permissions_json);
  } catch {
    throw new Error(`Stored permissions are invalid for tool: ${row.tool_id}`);
  }

  if (!Array.isArray(permissions)) {
    throw new Error(`Stored permissions are invalid for tool: ${row.tool_id}`);
  }

  return {
    toolId: row.tool_id,
    name: row.name,
    description: row.description,
    permissions: [...permissions],
    inputSchema: JSON.parse(row.input_schema_json || '{"type":"object","properties":{},"required":[],"additionalProperties":false}'),
    enabled: row.enabled === 1,
    registeredAt: row.registered_at
  };
}

function getTool(toolId) {
  const row = db.prepare(`
    SELECT tool_id, name, description, permissions_json, input_schema_json, enabled, registered_at
    FROM registered_tools
    WHERE tool_id = ?
  `).get(toolId);

  return rowToTool(row);
}

function registerTool(definition) {
  const tool = validateToolDefinition(definition);

  const existingTool = getTool(tool.toolId);

  if (existingTool) {
    throw new Error(`Tool already registered: ${tool.toolId}`);
  }

  const registeredAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO registered_tools (
      tool_id,
      name,
      description,
      permissions_json,
      input_schema_json,
      enabled,
      registered_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    tool.toolId,
    tool.name,
    tool.description,
    JSON.stringify(tool.permissions),
    JSON.stringify(tool.inputSchema),
    tool.enabled ? 1 : 0,
    registeredAt
  );

  return getTool(tool.toolId);
}

function listTools(options = {}) {
  const includeDisabled = options.includeDisabled === true;

  const rows = includeDisabled
    ? db.prepare(`
        SELECT tool_id, name, description, permissions_json, input_schema_json, enabled, registered_at
        FROM registered_tools
        ORDER BY registered_at ASC
      `).all()
    : db.prepare(`
        SELECT tool_id, name, description, permissions_json, input_schema_json, enabled, registered_at
        FROM registered_tools
        WHERE enabled = 1
        ORDER BY registered_at ASC
      `).all();

  return rows.map(rowToTool);
}

function setToolEnabled(toolId, enabled) {
  const existingTool = getTool(toolId);

  if (!existingTool) {
    throw new Error(`Tool not found: ${toolId}`);
  }

  db.prepare(`
    UPDATE registered_tools
    SET enabled = ?
    WHERE tool_id = ?
  `).run(enabled ? 1 : 0, toolId);

  return getTool(toolId);
}

function enableTool(toolId) {
  return setToolEnabled(toolId, true);
}

function disableTool(toolId) {
  return setToolEnabled(toolId, false);
}

function unregisterTool(toolId) {
  const result = db.prepare(`
    DELETE FROM registered_tools
    WHERE tool_id = ?
  `).run(toolId);

  return Number(result.changes) > 0;
}

function getToolRegistryInfo() {
  const counts = db.prepare(`
    SELECT
      COUNT(*) AS total_tools,
      COALESCE(SUM(CASE WHEN enabled = 1 THEN 1 ELSE 0 END), 0) AS enabled_tools,
      COALESCE(SUM(CASE WHEN enabled = 0 THEN 1 ELSE 0 END), 0) AS disabled_tools
    FROM registered_tools
  `).get();

  return {
    name: 'Saathi Priya Tool Registry',
    storageType: 'SQLite',
    totalTools: Number(counts.total_tools),
    enabledTools: Number(counts.enabled_tools),
    disabledTools: Number(counts.disabled_tools),
    executionEnabled: false
  };
}

module.exports = {
  registerTool,
  getTool,
  listTools,
  enableTool,
  disableTool,
  unregisterTool,
  getToolRegistryInfo
};
