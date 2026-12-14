'use strict';
const securityAudit = require('../security/security_audit_log');
function record(event, reason) { return securityAudit.recordSecurityEvent(event, { reason }); }
module.exports = { record };
