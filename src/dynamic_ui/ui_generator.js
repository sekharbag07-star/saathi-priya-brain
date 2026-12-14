'use strict';
const { validateUiSchema } = require('./ui_schema');
function createReadOnlyStatusUi(title, status) {
  return validateUiSchema({ components: [{ type: 'text', id: 'title', text: String(title).slice(0, 120) }, { type: 'status', id: 'status', text: String(status).slice(0, 300) }] });
}
module.exports = { createReadOnlyStatusUi };
