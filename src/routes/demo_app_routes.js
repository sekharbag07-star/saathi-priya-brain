'use strict';
const express = require('express');
const router = express.Router();
const { DemoAppConnector } = require('../connectors/demo_app_connector');
const connectorRegistry = require('../connectors/connector_registry');
const requireAppScope = require('../middleware/require_app_scope');
const malikSessionMiddleware = require('../security/malik_session_middleware');
const { requireAuthorization } = require('../security/authorization_decision');
const { requireJsonObject, validateAllowedKeys } = require('../middleware/request_validation');
const demoApp = new DemoAppConnector();
if (!connectorRegistry.getConnector('demo_app')) connectorRegistry.registerConnector(demoApp);

router.get('/demo/status', requireAppScope('read:status'), malikSessionMiddleware, (_req, res) =>
  res.status(200).json({ success: true, result: { status: 'ready' } })
);
router.get('/demo/tasks', requireAppScope('read:tasks'), malikSessionMiddleware, requireAuthorization('demo.list_tasks', 'demo.tasks'), (_req, res) =>
  res.status(403).json({ success: false, message: 'Authorization denied.' })
);
router.post('/demo/tasks', requireAppScope('write:tasks'), malikSessionMiddleware, requireAuthorization('demo.add_task', 'demo.tasks'), requireJsonObject, validateAllowedKeys(['title', 'confirm']), (_req, res) =>
  res.status(403).json({ success: false, message: 'Authorization denied.' })
);
module.exports = router;
