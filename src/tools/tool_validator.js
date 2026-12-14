'use strict';
function validateToolSchema(schema) {
  if (!schema || schema.type !== 'object' || !schema.properties || typeof schema.properties !== 'object' || Array.isArray(schema.properties) || schema.additionalProperties !== false) throw new Error('Only strict object input schemas with additionalProperties=false are supported.');
  const keys = Object.keys(schema.properties);
  if (keys.length > 30) throw new Error('Tool schema has too many properties.');
  const required = schema.required === undefined ? [] : schema.required;
  if (!Array.isArray(required) || !required.every(x => typeof x === 'string' && keys.includes(x))) throw new Error('Tool schema required fields are invalid.');
  for (const [key, spec] of Object.entries(schema.properties)) {
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,50}$/.test(key) || !spec || !['string', 'number', 'integer', 'boolean'].includes(spec.type)) throw new Error(`Unsupported schema property: ${key}`);
    if (spec.type === 'string') {
      if (spec.minLength !== undefined && (!Number.isInteger(spec.minLength) || spec.minLength < 0 || spec.minLength > 2000)) throw new Error(`Invalid minLength for ${key}.`);
      if (spec.maxLength !== undefined && (!Number.isInteger(spec.maxLength) || spec.maxLength < 1 || spec.maxLength > 2000)) throw new Error(`Invalid maxLength for ${key}.`);
    }
  }
  return true;
}
function validateToolArguments(schema, args) {
  validateToolSchema(schema);
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Tool arguments must be an object.');
  const allowed = new Set(Object.keys(schema.properties));
  for (const key of Object.keys(args)) if (!allowed.has(key)) throw new Error(`Unknown tool argument: ${key}`);
  const required = Array.isArray(schema.required) ? schema.required : [];
  for (const key of required) if (!Object.prototype.hasOwnProperty.call(args, key)) throw new Error(`Missing required tool argument: ${key}`);
  const output = {};
  for (const [key, value] of Object.entries(args)) {
    const spec = schema.properties[key];
    if (spec.type === 'string' && (typeof value !== 'string' || value.length > (spec.maxLength || 2000) || (spec.minLength && value.length < spec.minLength))) throw new Error(`Invalid string argument: ${key}`);
    if (spec.type === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) throw new Error(`Invalid number argument: ${key}`);
    if (spec.type === 'integer' && !Number.isSafeInteger(value)) throw new Error(`Invalid integer argument: ${key}`);
    if (spec.type === 'boolean' && typeof value !== 'boolean') throw new Error(`Invalid boolean argument: ${key}`);
    output[key] = value;
  }
  return output;
}
module.exports = { validateToolSchema, validateToolArguments };
