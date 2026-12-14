'use strict';
const TYPES = new Set(['text', 'button', 'input', 'list', 'status']);
function validateUiSchema(schema) {
  if (!schema || typeof schema !== 'object' || !Array.isArray(schema.components) || schema.components.length > 50) throw new Error('Invalid UI schema.');
  const components = schema.components.map((item, index) => {
    if (!item || !TYPES.has(item.type)) throw new Error(`Unsupported UI component at index ${index}.`);
    if (typeof item.id !== 'string' || !/^[a-zA-Z0-9_-]{1,60}$/.test(item.id)) throw new Error('Invalid component id.');
    if (item.text !== undefined && (typeof item.text !== 'string' || item.text.length > 500)) throw new Error('Invalid component text.');
    if (item.action !== undefined && (typeof item.action !== 'string' || !/^[a-z0-9._-]{2,80}$/.test(item.action))) throw new Error('Invalid action identifier.');
    return { type: item.type, id: item.id, ...(item.text ? { text: item.text } : {}), ...(item.action ? { action: item.action } : {}) };
  });
  if (new Set(components.map(x => x.id)).size !== components.length) throw new Error('Duplicate component ids are not allowed.');
  return { version: 1, components };
}
module.exports = { validateUiSchema };
