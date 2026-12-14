const assert = require('node:assert/strict');
const test = require('node:test');
const { NodeApiError, NodeOperationError } = require('n8n-workflow');

const { Streak } = require('../dist/nodes/Streak/Streak.node');

/**
 * Stand-in for IExecuteFunctions with one input item, where `getNodeParameter` and the HTTP
 * request can be made to fail.
 */
function createExecuteContext({ getNodeParameter, httpRequestWithAuthentication }) {
	return {
		getInputData: () => [{ json: {} }],
		getNode: () => ({ name: 'Streak', type: 'n8n-nodes-streak-crm.streak', typeVersion: 1 }),
		getNodeParameter,
		continueOnFail: () => false,
		helpers: { httpRequestWithAuthentication },
	};
}

test('execute rethrows a Streak API failure as the NodeApiError it already is, keeping the HTTP status', async () => {
	const httpError = Object.assign(new Error('Request failed with status code 404'), { httpCode: '404' });
	const context = createExecuteContext({
		getNodeParameter: (name) => ({ resource: 'user', operation: 'getCurrentUser' })[name],
		httpRequestWithAuthentication: async () => {
			throw httpError;
		},
	});

	await assert.rejects(new Streak().execute.call(context), (error) => {
		assert.ok(error instanceof NodeApiError);
		assert.equal(error.httpCode, '404');
		return true;
	});
});

test('execute wraps an unexpected error in a NodeOperationError for the failing item', async () => {
	const context = createExecuteContext({
		getNodeParameter: () => {
			throw new TypeError('boom');
		},
		httpRequestWithAuthentication: async () => {
			throw new Error('Unexpected request');
		},
	});

	await assert.rejects(new Streak().execute.call(context), (error) => {
		assert.ok(error instanceof NodeOperationError);
		assert.equal(error.message, 'boom');
		assert.equal(error.context.itemIndex, 0);
		return true;
	});
});
