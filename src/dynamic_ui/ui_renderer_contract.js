'use strict';
const { validateUiSchema } = require('./ui_schema');
function createRendererContract(schema) {
  const safe = validateUiSchema(schema);
  return { version: safe.version, components: safe.components, actionsRequireServerAuthorization: true, arbitraryHtmlAllowed: false, scriptExecutionAllowed: false };
}
module.exports = { createRendererContract };
