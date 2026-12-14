'use strict';
const { BaseConnector } = require('./base_connector');

class DemoAppConnector extends BaseConnector {
  constructor() {
    super({ connectorId: 'demo_app', displayName: 'Saathi Priya Demo App', capabilities: ['demo.read_status', 'demo.list_tasks', 'demo.add_task'] });
    this.tasks = [];
  }
  async health() { return { connectorId: this.connectorId, healthy: true, configured: true }; }
  async execute(action, args = {}, context = {}) {
    if (context.authorized !== true) throw new Error('Authorized app context is required.');
    if (action === 'demo.read_status') return { app: 'demo_app', status: 'ready', taskCount: this.tasks.length };
    if (action === 'demo.list_tasks') return { tasks: this.tasks.map(x => ({ ...x })) };
    if (action === 'demo.add_task') {
      if (context.approved !== true) throw new Error('Explicit approval is required to add a task.');
      if (!args || typeof args.title !== 'string' || !args.title.trim() || args.title.length > 160) throw new Error('Task title must be 1..160 characters.');
      const task = { id: require('crypto').randomUUID(), title: args.title.trim(), createdAt: new Date().toISOString() };
      this.tasks.push(task);
      return { task: { ...task }, verified: this.tasks.some(x => x.id === task.id) };
    }
    throw new Error('Unsupported demo app action.');
  }
}
module.exports = { DemoAppConnector };
