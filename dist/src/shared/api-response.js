export function sendSuccess(response, data, status = 200, meta) {
    const requestId = response.get('x-request-id');
    return response.status(status).json({ success: true, data, requestId, ...(meta ? { meta } : {}) });
}
//# sourceMappingURL=api-response.js.map